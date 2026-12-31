-- 0015 A group's lists and a person's own.
--
-- They are two lists. A tick on a group's list means "we did it", so it also ticks the
-- list of each member's own that it is linked to; a tick on a person's own never ticks
-- the group's, which only shows that they have done it themselves. The rules are those
-- of src/core/social/groupLists.ts. Two of them need nothing here: whether a tick by
-- somebody else counts for a member on a list of errands, and counting a thing on two
-- lists once. The app works both out from `via_group` and from who did it.

-- What there is to hold ---------------------------------------------------------------

-- On a person's own list: the group's list that ticked it. On one still to do: the
-- group did it and the person took it off, so nothing puts it back. The app may read
-- this and not write it.
alter table public.entries
  add column via_group uuid references public.trackers (id) on delete set null;
create index entries_via_group_idx on public.entries (via_group);

-- Which of a person's own lists a group's list is linked to. With no row it is the one
-- made from the same list, if they have one; so nothing has to be written when somebody
-- joins, or saves a list the group already has. A null says they keep the two apart.
create table public.group_list_links (
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_tracker_id uuid not null references public.trackers (id) on delete cascade,
  personal_tracker_id uuid references public.trackers (id) on delete cascade,
  primary key (user_id, group_tracker_id)
);
create index group_list_links_group_idx on public.group_list_links (group_tracker_id);
create index group_list_links_personal_idx on public.group_list_links (personal_tracker_id);
alter table public.group_list_links enable row level security;
revoke all on public.group_list_links from public, anon, authenticated;
grant select on public.group_list_links to authenticated;
create policy group_list_links_select on public.group_list_links for select to authenticated
  using (user_id = (select auth.uid()));

-- How each member rates what is on a group's list. Theirs to read and nobody else's,
-- like a note; entries, which the whole group reads, has no ratings for a group.
create table public.group_ratings (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tracker_id uuid not null,
  item_id text not null,
  sentiment text not null check (sentiment in ('loved', 'liked', 'meh')),
  rating_position integer check (rating_position >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, tracker_id, item_id),
  foreign key (tracker_id, item_id) references public.entries (tracker_id, item_id) on delete cascade
);
create index group_ratings_entry_idx on public.group_ratings (tracker_id, item_id);
create trigger group_ratings_touch before update on public.group_ratings
  for each row execute function private.touch_updated_at();
alter table public.group_ratings enable row level security;
revoke all on public.group_ratings from public, anon, authenticated;
grant select, delete on public.group_ratings to authenticated;
grant insert (tracker_id, item_id, sentiment, rating_position),
  update (sentiment, rating_position) on public.group_ratings to authenticated;
create policy group_ratings_select on public.group_ratings for select to authenticated
  using (user_id = (select auth.uid()));
create policy group_ratings_insert on public.group_ratings for insert to authenticated with check (
  user_id = (select auth.uid()) and tracker_id in (
    select t.id from public.trackers t where t.group_id in (select private.my_group_ids()))
);
create policy group_ratings_update on public.group_ratings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and tracker_id in (
    select t.id from public.trackers t where t.group_id in (select private.my_group_ids())));
create policy group_ratings_delete on public.group_ratings for delete to authenticated
  using (user_id = (select auth.uid()));

-- Cleared rather than refused, so that a tick sent with a rating is still a tick.
create function private.entries_no_group_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.trackers t where t.id = new.tracker_id and t.group_id is not null) then
    new.sentiment := null;
    new.rating_position := null;
  end if;
  return new;
end;
$$;
create trigger entries_no_group_rating before insert or update on public.entries
  for each row when (new.sentiment is not null or new.rating_position is not null)
  execute function private.entries_no_group_rating();
update public.entries e set sentiment = null, rating_position = null
from public.trackers t where t.id = e.tracker_id and t.group_id is not null
  and (e.sentiment is not null or e.rating_position is not null);

-- Whoever put a list into a group may take it out, as the group's owner may.
alter policy trackers_delete on public.trackers using (
  owner_id = (select auth.uid())
  or group_id in (select private.my_owned_group_ids())
  or (added_by = (select auth.uid()) and group_id in (select private.my_group_ids()))
);

-- Ticks ---------------------------------------------------------------------------------

-- As 0003, but a tick that came from a group's list has nobody's name on it, because the
-- person whose list it is did not press it; and it is theirs once they change its date.
create or replace function private.entries_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    new.collection_id := (select t.collection_id from public.trackers t where t.id = new.tracker_id);
  else
    if new.tracker_id <> old.tracker_id or new.item_id <> old.item_id then
      raise exception 'entry_cannot_move';
    end if;
    new.collection_id := old.collection_id;
  end if;

  if new.status = 'done' then
    if new.done_at > now() + interval '1 day' then
      raise exception 'done_at_in_future';
    end if;
    if tg_op = 'INSERT' or old.status = 'todo' then
      -- A mark left from before is not where this tick came from.
      if tg_op = 'UPDATE' and new.via_group is not distinct from old.via_group then
        new.via_group := null;
      end if;
      -- Newly ticked: it was done by whoever is signed in, whatever was sent.
      new.done_by := case when new.via_group is null then coalesce(me, new.done_by) end;
      new.done_at := coalesce(new.done_at, now());
    elsif old.via_group is not null and new.via_group = old.via_group
      and new.done_at is distinct from old.done_at and pg_trigger_depth() = 1 then
      -- Only the person whose list it is comes this way. The group's own date is
      -- passed on by a trigger, which is one deeper.
      new.via_group := null;
      new.done_by := me;
    elsif new.done_by is distinct from old.done_by and new.done_by is not null
      and (old.via_group is null or new.via_group is not null) then
      -- Already ticked: the name on it cannot be swapped. (It may become
      -- null, which is what deleting that person's account does; and one that stops
      -- being the group's becomes the person's own.)
      new.done_by := old.done_by;
    end if;
  else
    new.done_by := null;
    new.done_at := null;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- Which of somebody's own lists a group's list is linked to. Null: none.
create function private.linked_list(p_user uuid, p_group_tracker uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case
    when exists (
      select 1 from public.group_list_links l
      where l.user_id = p_user and l.group_tracker_id = p_group_tracker
    ) then (
      select l.personal_tracker_id from public.group_list_links l
      where l.user_id = p_user and l.group_tracker_id = p_group_tracker
    )
    else (
      select t.id from public.trackers t join public.collections c on c.id = t.collection_id
      where t.owner_id = p_user and c.origin_id = (
        select g.origin_id from public.collections g join public.trackers x on x.collection_id = g.id
        where x.id = p_group_tracker)
      order by t.created_at, t.id limit 1
    )
  end;
$$;

-- What the group did reaches each linked list as it happens, and once. So one taken off
-- there stays off, and somebody who joins later is not told of what was done before.
create function private.pass_on_tick() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  entry public.entries%rowtype := coalesce(new, old);
  whose_group uuid;
  is_done boolean := tg_op <> 'DELETE' and new.status = 'done';
  was_done boolean := tg_op <> 'INSERT' and old.status = 'done';
  theirs record;
  other record;
begin
  -- No row when the list itself is going: what it ticked stays.
  select t.group_id into whose_group from public.trackers t where t.id = entry.tracker_id;
  if whose_group is null then return null; end if;
  if not exists (
    select 1 from public.items i where i.collection_id = entry.collection_id and i.id = entry.item_id
  ) then
    -- Nor when the thing is taken off the group's list. It was still done.
    update public.entries e set via_group = null
    where e.via_group = entry.tracker_id and e.item_id = entry.item_id;
    return null;
  end if;

  if is_done and not was_done then
    insert into public.entries (tracker_id, item_id, status, done_at, via_group)
    select t.id, entry.item_id, 'done', entry.done_at, entry.tracker_id
    from public.group_members m
    join public.trackers t on t.id = private.linked_list(m.user_id, entry.tracker_id)
    join public.items i on i.collection_id = t.collection_id and i.id = entry.item_id
    where m.group_id = whose_group
    order by t.id
    -- Something they had done already keeps its own date.
    on conflict (tracker_id, item_id) do update
      set status = 'done', done_at = excluded.done_at, via_group = excluded.via_group
      where entries.status = 'todo';
    return null;
  end if;

  for theirs in
    select e.tracker_id, e.status, e.done_at, e.sentiment, m.user_id
    from public.group_members m
    join public.entries e on e.tracker_id = private.linked_list(m.user_id, entry.tracker_id)
      and e.item_id = entry.item_id and e.via_group = entry.tracker_id
    where m.group_id = whose_group
    order by e.tracker_id
  loop
    if is_done then
      -- Another day: theirs goes with it, unless it says something else.
      if theirs.status = 'done' and theirs.done_at = old.done_at then
        update public.entries e set done_at = new.done_at
        where e.tracker_id = theirs.tracker_id and e.item_id = entry.item_id;
      end if;
      continue;
    end if;
    -- Another of their groups did it too.
    select e.tracker_id, e.done_at into other
    from public.trackers t
    join public.group_members m on m.group_id = t.group_id and m.user_id = theirs.user_id
    join public.entries e on e.tracker_id = t.id and e.item_id = entry.item_id and e.status = 'done'
    where t.id <> entry.tracker_id and private.linked_list(theirs.user_id, t.id) = theirs.tracker_id
    order by t.id limit 1;
    if theirs.status = 'done' and other.tracker_id is not null then
      update public.entries e set via_group = other.tracker_id, done_at = other.done_at
      where e.tracker_id = theirs.tracker_id and e.item_id = entry.item_id;
    elsif theirs.status = 'done' and theirs.sentiment is not null and theirs.user_id is distinct from auth.uid() then
      -- Nobody else can take a rating away. It is their own tick from now on.
      update public.entries e set via_group = null, done_by = theirs.user_id
      where e.tracker_id = theirs.tracker_id and e.item_id = entry.item_id;
    else
      update public.entries e set status = 'todo', via_group = null
      where e.tracker_id = theirs.tracker_id and e.item_id = entry.item_id;
    end if;
  end loop;
  return null;
end;
$$;
create trigger entries_pass_on after insert or delete or update of status, done_at on public.entries
  for each row execute function private.pass_on_tick();

-- A list has just been linked: what the group did that counts for the person is ticked
-- there. Not what was done before they joined, nor what they had taken off.
create function private.catch_up(p_user uuid, p_group_tracker uuid, p_personal uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.entries (tracker_id, item_id, status, done_at, via_group)
  select mine.id, e.item_id, 'done', e.done_at, e.tracker_id
  from public.trackers t
  join public.group_members m on m.group_id = t.group_id and m.user_id = p_user
  join public.entries e on e.tracker_id = t.id and e.status = 'done'
    and (e.done_by = p_user or e.done_at > m.joined_at)
  join public.trackers mine on mine.id = p_personal
  join public.items i on i.collection_id = mine.collection_id and i.id = e.item_id
  where t.id = p_group_tracker
  on conflict (tracker_id, item_id) do update
    set status = 'done', done_at = excluded.done_at, via_group = excluded.via_group
    where entries.status = 'todo' and entries.via_group is distinct from excluded.via_group;
$$;

-- Somebody saves a ready-made list that a group of theirs has already.
create function private.link_new_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.catch_up(new.owner_id, t.id, new.id)
  from public.collections c
  join public.collections g on g.origin_id = c.origin_id
  join public.trackers t on t.collection_id = g.id
  join public.group_members m on m.group_id = t.group_id and m.user_id = new.owner_id
  where c.id = new.collection_id and private.linked_list(new.owner_id, t.id) = new.id;
  return null;
end;
$$;
create trigger trackers_link_new after insert on public.trackers
  for each row when (new.owner_id is not null) execute function private.link_new_list();

-- Keeping what is yours -------------------------------------------------------------------

-- Everything one person has written about a group's list, onto one of their own. The
-- things it is about must be there, and done where a visit or a rating needs it.
create function private.copy_words(p_user uuid, p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.entry_notes (tracker_id, item_id, author_id, body)
  select p_to, n.item_id, p_user, n.body
  from public.entry_notes n
  join public.trackers t on t.id = p_to
  join public.items i on i.collection_id = t.collection_id and i.id = n.item_id
  where n.tracker_id = p_from and n.author_id = p_user
  -- Written on both before they were linked.
  on conflict (tracker_id, item_id, author_id) do update
    set body = entry_notes.body || E'\n\n' || excluded.body
    where strpos(entry_notes.body, excluded.body) = 0
      and char_length(entry_notes.body) + char_length(excluded.body) <= 1998;

  insert into public.entry_visits (tracker_id, item_id, author_id, id, visited_at, body)
  select p_to, v.item_id, p_user, v.id, v.visited_at, v.body
  from public.entry_visits v
  join public.entries e on e.tracker_id = p_to and e.item_id = v.item_id and e.status = 'done'
  where v.tracker_id = p_from and v.author_id = p_user
  on conflict do nothing;

  update public.entries e set sentiment = r.sentiment, rating_position = r.rating_position
  from public.group_ratings r
  where r.tracker_id = p_from and r.user_id = p_user
    and e.tracker_id = p_to and e.item_id = r.item_id and e.status = 'done' and e.sentiment is null;
end;
$$;

-- A private list of somebody's own, just like the group's as it stands. Its ticks came
-- from the group. Whether there is room for it is for the caller.
create function private.copy_group_list(p_user uuid, p_group_tracker uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  source public.trackers%rowtype;
  made uuid;
begin
  select t.* into source from public.trackers t where t.id = p_group_tracker;
  insert into public.trackers (collection_id, owner_id, target_on, target_set_on, rounds)
  values (private.copy_as_personal(source.collection_id), p_user, source.target_on, source.target_set_on, source.rounds)
  returning id into made;
  insert into public.entries
    (tracker_id, item_id, status, done_at, due_on, due_at, queue_position, shortlisted, via_group)
  select made, e.item_id, e.status, e.done_at, e.due_on, e.due_at, e.queue_position, e.shortlisted,
    case when e.status = 'done' then p_group_tracker end
  from public.entries e where e.tracker_id = p_group_tracker
  -- Some may be there already: see link_new_list.
  on conflict do nothing;
  perform private.copy_words(p_user, p_group_tracker, made);
  insert into public.look_back_choices (user_id, tracker_id, look_back)
  select p_user, made, b.look_back from public.look_back_choices b
  where b.user_id = p_user and b.tracker_id = p_group_tracker;
  return made;
end;
$$;

-- Somebody and a group's list part: they left, or it is being taken out. Their own list,
-- if it is linked, gets whatever of theirs was only on the group's. Without one they keep
-- a private copy: always when they leave, and when it is taken out only if there is
-- something of theirs on it.
create function private.keep_from_group(p_user uuid, p_group_tracker uuid, p_always boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  own uuid := private.linked_list(p_user, p_group_tracker);
  copied boolean := false;
begin
  if own is not null then
    begin
      insert into public.items
        (collection_id, id, title, subtitle, section, tags, facts, details, lat, lng, sort_order, is_custom, added_by)
      select mine.collection_id, i.id, i.title, i.subtitle, i.section, i.tags, i.facts, i.details,
        i.lat, i.lng, i.sort_order, true, p_user
      from public.trackers t
      join public.trackers mine on mine.id = own
      join public.items i on i.collection_id = t.collection_id
      left join public.entries e on e.tracker_id = t.id and e.item_id = i.id
      where t.id = p_group_tracker
        and not exists (select 1 from public.items x where x.collection_id = mine.collection_id and x.id = i.id)
        and (e.done_by = p_user
          or exists (select 1 from public.entry_notes n
            where n.tracker_id = t.id and n.item_id = i.id and n.author_id = p_user)
          or exists (select 1 from public.entry_visits v
            where v.tracker_id = t.id and v.item_id = i.id and v.author_id = p_user)
          or exists (select 1 from public.group_ratings r
            where r.tracker_id = t.id and r.item_id = i.id and r.user_id = p_user));
      insert into public.entries (tracker_id, item_id, status, done_at, via_group)
      select own, e.item_id, 'done', e.done_at, e.tracker_id
      from public.entries e
      join public.trackers mine on mine.id = own
      join public.items i on i.collection_id = mine.collection_id and i.id = e.item_id
        and i.is_custom and i.created_at = now()
      where e.tracker_id = p_group_tracker and e.status = 'done'
      on conflict do nothing;
      perform private.copy_words(p_user, p_group_tracker, own);
      copied := true;
    exception when raise_exception or check_violation then
      -- No room for it all on that list. They keep the group's as another.
      copied := false;
    end;
  end if;

  if not copied and (own is not null or p_always or exists (
    select 1 from public.entries e
    left join public.trackers t on t.id = e.tracker_id
    left join public.group_members m on m.group_id = t.group_id and m.user_id = p_user
    where e.tracker_id = p_group_tracker and e.status = 'done' and (e.done_by = p_user or e.done_at > m.joined_at)
  ) or exists (
    select 1 from public.entry_notes n where n.tracker_id = p_group_tracker and n.author_id = p_user
  ))
  -- More than anybody can have made by themselves and put into groups. Past that they
  -- are gathering lists, and going is still never refused.
  and (select count(*) from public.trackers t where t.owner_id = p_user)
    < private.cap('lists_each') + private.cap('group_lists_each') then
    perform private.copy_group_list(p_user, p_group_tracker);
  end if;

  delete from public.entry_notes n where n.tracker_id = p_group_tracker and n.author_id = p_user;
  delete from public.entry_visits v where v.tracker_id = p_group_tracker and v.author_id = p_user;
  delete from public.group_ratings r where r.tracker_id = p_group_tracker and r.user_id = p_user;
  delete from public.look_back_choices b where b.tracker_id = p_group_tracker and b.user_id = p_user;
  delete from public.group_list_links l where l.group_tracker_id = p_group_tracker and l.user_id = p_user;
end;
$$;

-- As 0012, but what is kept on leaving a group is never refused for want of room: that
-- is the only way a list of somebody's own is made inside another trigger.
create or replace function private.limit_lists() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  whose uuid;
  for_group boolean := false;
begin
  if tg_table_name = 'trackers' then
    for_group := new.group_id is not null;
    if for_group then new.added_by := auth.uid(); end if;
    if not for_group and pg_trigger_depth() > 1 then return new; end if;
    whose := coalesce(new.owner_id, new.added_by);
  else
    whose := new.author_id;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(whose::text || 'lists', 0));
  if for_group then
    if (select count(*) from public.trackers t where t.added_by = whose) >= private.cap('group_lists_each') then
      raise exception 'too_many_lists';
    end if;
  elsif (select count(*) from public.trackers t where t.owner_id = whose)
    + (select count(*) from public.collections c where c.author_id = whose) >= private.cap('lists_each') then
    raise exception 'too_many_lists';
  end if;
  return new;
end;
$$;

-- However they came to go: by leaving, or by being taken out of it.
create function private.keep_on_leaving() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Not when their account is going, or when the whole group is (below).
  if exists (select 1 from public.profiles p where p.id = old.user_id) then
    perform private.keep_from_group(old.user_id, t.id, true) from public.trackers t where t.group_id = old.group_id;
  end if;
  return null;
end;
$$;
create trigger group_members_keep_lists after delete on public.group_members
  for each row execute function private.keep_on_leaving();

create function private.keep_when_group_goes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.keep_from_group(m.user_id, t.id, true)
  from public.group_members m join public.trackers t on t.group_id = m.group_id where m.group_id = old.id;
  return old;
end;
$$;
create trigger groups_keep_lists before delete on public.groups
  for each row execute function private.keep_when_group_goes();

-- Taking a list out of a group is deleting it: it goes for everybody, comments and all.
create function private.keep_when_taken_out() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- When the group itself has gone, the trigger above has seen to it.
  perform private.keep_from_group(m.user_id, old.id, false)
  from public.groups g join public.group_members m on m.group_id = g.id where g.id = old.group_id;
  return old;
end;
$$;
create trigger trackers_keep_lists before delete on public.trackers
  for each row when (old.group_id is not null) execute function private.keep_when_taken_out();

-- Functions the app calls --------------------------------------------------------------------

-- The list in a group made from this one, made now if there is none. Locked, so that two
-- members at once make one and not two.
create function private.group_list_of(p_group uuid, p_collection uuid, p_form_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  origin uuid := (select c.origin_id from public.collections c where c.id = p_collection);
  target uuid;
  made uuid;
begin
  perform 1 from public.groups g where g.id = p_group for update;
  select t.id into target from public.trackers t join public.collections c on c.id = t.collection_id
  where t.group_id = p_group and c.origin_id = origin order by t.created_at limit 1;
  if target is not null then return target; end if;
  made := private.copy_as_personal(p_collection);
  if p_form_id is not null then update public.collections set form_id = p_form_id where id = made; end if;
  insert into public.trackers (collection_id, group_id, visibility)
  values (made, p_group, 'group') returning id into target;
  return target;
end;
$$;

-- As 0010, but the group's starts with nothing ticked, whatever is ticked on mine, and
-- mine is linked to it. If the group has this list already, that one is linked as it is.
create or replace function private.share_list_with_group(p_tracker uuid, p_group uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  mine uuid;
  target uuid;
begin
  if p_group is null or p_group not in (select private.my_group_ids()) then
    raise exception 'group_not_found';
  end if;
  select t.collection_id into mine from public.trackers t where t.id = p_tracker and t.owner_id = me;
  if not found then raise exception 'list_not_found'; end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  target := private.group_list_of(p_group, mine, null);
  if private.linked_list(me, target) is null then
    insert into public.group_list_links (user_id, group_tracker_id, personal_tracker_id)
    values (me, target, p_tracker)
    on conflict (user_id, group_tracker_id) do update set personal_tracker_id = excluded.personal_tracker_id;
    perform private.catch_up(me, target, p_tracker);
  end if;
  return target;
end;
$$;

-- A ready-made or community list straight into a group, with none of my own.
create function private.add_ready_made_to_group(p_collection uuid, p_group uuid, p_form_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if p_group is null or p_group not in (select private.my_group_ids()) then
    raise exception 'group_not_found';
  end if;
  if not exists (
    select 1 from public.collections c
    where c.id = p_collection and c.scope = 'community'
      and c.published_at is not null and c.hidden_at is null
      and (c.author_id is null or c.author_id not in (select private.blocked_ids()))
  ) then
    raise exception 'list_not_found';
  end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  return private.group_list_of(p_group, p_collection, p_form_id);
end;
$$;

-- A list of my own of what is on a group's, linked, with what the group has done ticked.
-- The one I have already, if I have one.
create function private.keep_personal_copy(p_tracker uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  kept uuid;
begin
  if not exists (
    select 1 from public.trackers t where t.id = p_tracker and t.group_id in (select private.my_group_ids())
  ) then
    raise exception 'list_not_found';
  end if;
  kept := private.linked_list(me, p_tracker);
  if kept is not null then return kept; end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  kept := private.copy_group_list(me, p_tracker);
  insert into public.group_list_links (user_id, group_tracker_id, personal_tracker_id)
  values (me, p_tracker, kept)
  on conflict (user_id, group_tracker_id) do update set personal_tracker_id = excluded.personal_tracker_id;
  -- So that saving the ready-made list itself finds this one.
  insert into public.community_saves (user_id, collection_id, tracker_id)
  select me, o.id, kept
  from public.trackers t
  join public.collections c on c.id = t.collection_id
  join public.collections o on o.id = c.origin_id and o.scope = 'community'
  where t.id = p_tracker
  on conflict do nothing;
  return kept;
end;
$$;

-- Link a group's list to one of mine with something in common, or to none.
create function private.link_group_list(p_tracker uuid, p_personal uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if not exists (
    select 1 from public.trackers t where t.id = p_tracker and t.group_id in (select private.my_group_ids())
  ) or (p_personal is not null and not exists (
    select 1 from public.trackers t where t.id = p_personal and t.owner_id = me
  )) then
    raise exception 'list_not_found';
  end if;
  if p_personal is not null and not exists (
    select 1 from public.trackers g
    join public.trackers t on t.id = p_personal
    join public.items a on a.collection_id = g.collection_id
    join public.items b on b.collection_id = t.collection_id and b.id = a.id
    where g.id = p_tracker
  ) then
    raise exception 'nothing_in_common';
  end if;
  insert into public.group_list_links (user_id, group_tracker_id, personal_tracker_id)
  values (me, p_tracker, p_personal)
  on conflict (user_id, group_tracker_id) do update set personal_tracker_id = excluded.personal_tracker_id;
  if p_personal is not null then perform private.catch_up(me, p_tracker, p_personal); end if;
end;
$$;

-- What members have done themselves, on the lists they have linked: who and when, and
-- never a rating, a note, or anything from a list that is not linked.
create function private.group_done_themselves(p_tracker uuid)
returns table (item_id text, user_id uuid, done_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.item_id, m.user_id, e.done_at
  from public.trackers t
  join public.group_members m on m.group_id = t.group_id
  join public.entries e on e.tracker_id = private.linked_list(m.user_id, t.id)
    and e.status = 'done' and e.via_group is null and e.done_by = m.user_id
  join public.items i on i.collection_id = t.collection_id and i.id = e.item_id
  where t.id = p_tracker and t.group_id in (select private.my_group_ids())
    and m.user_id not in (select private.blocked_ids())
  order by e.item_id, e.done_at, m.user_id;
$$;

create function public.add_ready_made_to_group(p_collection uuid, p_group uuid, p_form_id text default null) returns uuid
language sql set search_path = '' as $$ select private.add_ready_made_to_group(p_collection, p_group, p_form_id) $$;

create function public.keep_personal_copy(p_tracker uuid) returns uuid
language sql set search_path = '' as $$ select private.keep_personal_copy(p_tracker) $$;

create function public.link_group_list(p_tracker uuid, p_personal uuid) returns void
language sql set search_path = '' as $$ select private.link_group_list(p_tracker, p_personal) $$;

create function public.group_done_themselves(p_tracker uuid)
returns table (item_id text, user_id uuid, done_at timestamptz)
language sql stable set search_path = '' as $$ select * from private.group_done_themselves(p_tracker) $$;

-- How many comments there are on each thing on a group's list, done or not. Has no
-- special powers: it counts what the caller could read.
create function public.group_list_comments(p_tracker uuid)
returns table (item_id text, comments integer)
language sql stable set search_path = '' as $$
  select c.item_id, count(*)::integer from public.comments c
  join public.trackers t on t.id = c.tracker_id and t.group_id is not null
  where c.tracker_id = p_tracker group by c.item_id;
$$;

-- Permissions and the export ---------------------------------------------------------------

-- As 0014, with which lists are linked and how things on group lists are rated.
create or replace function private.export_my_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  perform private.rate_limit(me, 'export', 10, interval '1 hour');
  return jsonb_build_object(
    'format', 'bucket-list-export-1',
    'exported_at', now(),
    'account', (
      select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at)
      from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = me),
    'private_settings', (select to_jsonb(a) - 'user_id' from public.account_private a where a.user_id = me),
    'interests', coalesce((
      select jsonb_agg(i.interest_id order by i.interest_id)
      from public.profile_interests i where i.user_id = me), '[]'),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object('username', p.username, 'status', f.status,
        'sent_by_me', f.requester_id = me, 'created_at', f.created_at, 'accepted_at', f.accepted_at))
      from public.friendships f
      join public.profiles p on p.id = case when f.requester_id = me then f.addressee_id else f.requester_id end
      where me in (f.requester_id, f.addressee_id)), '[]'),
    'blocked_by_me', coalesce((
      select jsonb_agg(jsonb_build_object('username', p.username, 'created_at', b.created_at))
      from public.blocks b join public.profiles p on p.id = b.blocked_id
      where b.blocker_id = me), '[]'),
    'friend_requests_i_turned_down_lately', coalesce((
      select jsonb_agg(jsonb_build_object('username', p.username, 'turned_down_at', d.declined_at))
      from private.declined_requests d join public.profiles p on p.id = d.requester_id
      where d.addressee_id = me), '[]'),
    'friend_requests_i_took_back_lately', coalesce((
      select jsonb_agg(jsonb_build_object('username', p.username, 'taken_back_at', t.withdrawn_at))
      from private.withdrawn_requests t join public.profiles p on p.id = t.addressee_id
      where t.requester_id = me), '[]'),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('name', g.name, 'joined_at', m.joined_at,
        'owned_by_me', g.owner_id = me))
      from public.group_members m join public.groups g on g.id = m.group_id
      where m.user_id = me), '[]'),
    'group_invitations', coalesce((
      select jsonb_agg(jsonb_build_object('group', g.name, 'sent_by_me', i.invited_by = me,
        'created_at', i.created_at))
      from public.group_invites i join public.groups g on g.id = i.group_id
      where me in (i.invitee_id, i.invited_by)), '[]'),
    'lists', coalesce((
      select jsonb_agg(jsonb_build_object(
        'list', to_jsonb(t) - 'collection_id' - 'group_id' - 'owner_id',
        'details', to_jsonb(c) - 'search',
        'items', coalesce((
          select jsonb_agg(to_jsonb(i) - 'collection_id' - 'added_by' order by i.sort_order, i.id)
          from public.items i where i.collection_id = c.id), '[]'),
        'progress', coalesce((
          select jsonb_agg(to_jsonb(e) - 'collection_id' - 'tracker_id' - 'done_by')
          from public.entries e where e.tracker_id = t.id), '[]')))
      from public.trackers t join public.collections c on c.id = t.collection_id
      where t.owner_id = me), '[]'),
    'lists_i_chose_to_look_back_on_or_not', coalesce((
      select jsonb_agg(jsonb_build_object('tracker_id', b.tracker_id, 'look_back', b.look_back,
        'updated_at', b.updated_at) order by b.updated_at, b.tracker_id)
      from public.look_back_choices b where b.user_id = me), '[]'),
    'published_lists', coalesce((
      select jsonb_agg(jsonb_build_object(
        'details', to_jsonb(c) - 'search',
        'items', coalesce((
          select jsonb_agg(to_jsonb(i) - 'collection_id' - 'added_by' order by i.sort_order, i.id)
          from public.items i where i.collection_id = c.id), '[]')))
      from public.collections c where c.author_id = me), '[]'),
    'ticks_on_group_lists', coalesce((
      select jsonb_agg(jsonb_build_object('list', c.title, 'item', i.title, 'done_at', e.done_at))
      from public.entries e
      join public.trackers t on t.id = e.tracker_id and t.group_id is not null
      join public.collections c on c.id = t.collection_id
      join public.items i on i.collection_id = e.collection_id and i.id = e.item_id
      where e.done_by = me), '[]'),
    'lists_added_to_groups', coalesce((
      select jsonb_agg(jsonb_build_object('list', c.title, 'created_at', t.created_at))
      from public.trackers t join public.collections c on c.id = t.collection_id
      where t.added_by = me), '[]'),
    'items_added_to_group_lists', coalesce((
      select jsonb_agg(jsonb_build_object('list', c.title, 'item', i.title, 'created_at', i.created_at))
      from public.items i
      join public.trackers t on t.collection_id = i.collection_id and t.group_id is not null
      join public.collections c on c.id = t.collection_id
      where i.added_by = me), '[]'),
    'my_lists_linked_to_group_lists', coalesce((
      select jsonb_agg(jsonb_build_object('list', c.title, 'group_tracker_id', l.group_tracker_id,
        'my_tracker_id', l.personal_tracker_id))
      from public.group_list_links l
      join public.trackers t on t.id = l.group_tracker_id
      join public.collections c on c.id = t.collection_id
      where l.user_id = me), '[]'),
    'my_ratings_on_group_lists', coalesce((
      select jsonb_agg(jsonb_build_object('tracker_id', r.tracker_id, 'item_id', r.item_id,
        'sentiment', r.sentiment, 'rating_position', r.rating_position, 'updated_at', r.updated_at))
      from public.group_ratings r where r.user_id = me), '[]'),
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object('tracker_id', n.tracker_id, 'item_id', n.item_id,
        'body', n.body, 'updated_at', n.updated_at))
      from public.entry_notes n where n.author_id = me), '[]'),
    'visits', coalesce((
      select jsonb_agg(jsonb_build_object('tracker_id', v.tracker_id, 'item_id', v.item_id,
        'visited_at', v.visited_at, 'body', v.body, 'updated_at', v.updated_at) order by v.visited_at, v.id)
      from public.entry_visits v where v.author_id = me), '[]'),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object('body', c.body, 'created_at', c.created_at,
        'tracker_id', c.tracker_id, 'item_id', c.item_id, 'community_list_id', c.community_list_id,
        'hidden_at', c.hidden_at) order by c.created_at)
      from public.comments c where c.author_id = me), '[]'),
    'saved_community_lists', coalesce((
      select jsonb_agg(to_jsonb(s) - 'user_id') from public.community_saves s where s.user_id = me), '[]'),
    'activity', coalesce((
      select jsonb_agg(to_jsonb(a) - 'actor_id' order by a.created_at)
      from public.activity a where a.actor_id = me), '[]'),
    'rewards', coalesce((
      select jsonb_agg(to_jsonb(r) - 'user_id' order by r.created_at)
      from public.reward_events r where r.user_id = me), '[]'),
    'reports_i_made', coalesce((
      select jsonb_agg(jsonb_build_object('kind', r.target_kind, 'reason', r.reason,
        'details', r.details, 'status', r.status, 'created_at', r.created_at))
      from public.reports r where r.reporter_id = me), '[]'),
    'recent_actions_counted_for_rate_limits', coalesce((
      select jsonb_agg(jsonb_build_object('action', r.action, 'created_at', r.created_at))
      from private.rate_events r where r.user_id = me), '[]')
  );
end;
$$;

revoke execute on function
  private.entries_no_group_rating(), private.linked_list(uuid, uuid), private.pass_on_tick(),
  private.catch_up(uuid, uuid, uuid), private.link_new_list(), private.copy_words(uuid, uuid, uuid),
  private.copy_group_list(uuid, uuid), private.keep_from_group(uuid, uuid, boolean),
  private.keep_on_leaving(), private.keep_when_group_goes(), private.keep_when_taken_out(),
  private.group_list_of(uuid, uuid, text),
  private.add_ready_made_to_group(uuid, uuid, text), private.keep_personal_copy(uuid),
  private.link_group_list(uuid, uuid), private.group_done_themselves(uuid),
  public.add_ready_made_to_group(uuid, uuid, text), public.keep_personal_copy(uuid),
  public.link_group_list(uuid, uuid), public.group_done_themselves(uuid), public.group_list_comments(uuid)
from public, anon, authenticated;
grant execute on function
  private.add_ready_made_to_group(uuid, uuid, text), private.keep_personal_copy(uuid),
  private.link_group_list(uuid, uuid), private.group_done_themselves(uuid),
  public.add_ready_made_to_group(uuid, uuid, text), public.keep_personal_copy(uuid),
  public.link_group_list(uuid, uuid), public.group_done_themselves(uuid), public.group_list_comments(uuid)
to authenticated;
