-- 0019 The same lists on every device.
--
-- What is on a list stays in the tables it has always been in. This adds what a device
-- needs to keep in step with them (src/services/sync, docs/syncing.md): what has changed
-- since it last asked, and which of two changes to the same thing was the later. Marks are
-- left by triggers, so a change that some other function here makes is noticed as well.
--
-- Nothing in these tables can be read or written by the app. It has five functions, at the
-- end, and each begins by asking whose list it is.

-- Places in an order -----------------------------------------------------------------------
--
-- So that one thing can be put between two others without writing the rest again.

drop trigger entries_no_group_rating on public.entries;
alter table public.entries
  drop constraint entries_queue_position_check,
  drop constraint entries_rating_position_check,
  alter column queue_position type double precision,
  alter column rating_position type double precision;
create trigger entries_no_group_rating before insert or update on public.entries
  for each row when (new.sentiment is not null or new.rating_position is not null)
  execute function private.entries_no_group_rating();
alter table public.group_ratings
  drop constraint group_ratings_rating_position_check,
  alter column rating_position type double precision;

-- What is kept ------------------------------------------------------------------------------

-- As 0012, and how much of what is below there can be. Nobody comes near these by using the
-- app; what they come to for one account is worked out in supabase/README.md.
create or replace function private.cap(p_what text) returns integer
language sql immutable set search_path = '' as $$
  select case p_what
    -- What is written under one item (a recipe), and its facts, in bytes.
    when 'details_bytes' then 32000
    when 'facts_bytes' then 4000
    when 'items_on_a_list' then 2000
    -- All the text on one list, in bytes: its items, and one person's notes and visits.
    when 'list_bytes' then 1000000
    -- Lists of one's own, with those published; and lists one has put into groups.
    when 'lists_each' then 200
    when 'group_lists_each' then 100
    -- What one person's devices keep about one list (sync_own), and about all of them, in bytes.
    when 'own_bytes' then 1000000
    when 'own_bytes_each' then 20000000
    -- In how many rows of sync_things, on one list and on all of them. A visit has up to two.
    when 'own_rows' then 40000
    when 'own_rows_each' then 100000
    -- Things on a list with those taken off it, and those taken off all of one person's lists.
    when 'things_remembered' then 20000
    when 'removed_each' then 100000
  end;
$$;

-- How many times a list has changed. Whoever changes it holds this row until they are done,
-- so the changes to one list are seen in the order they are numbered.
create table private.sync_heads (
  tracker_id uuid primary key references public.trackers (id) on delete cascade,
  version bigint not null default 0
);

-- One row for each thing that can change by itself. `person` is whose it is, where only one
-- of them can see it (a note), or all noughts where it belongs to the list. `stamps` says
-- when each part of it was last changed, in milliseconds by this server's clock; '*' is
-- for all of them. `gone` is when it was taken off, so that an old device cannot bring it back.
create table private.sync_things (
  tracker_id uuid not null references public.trackers (id) on delete cascade,
  person uuid not null,
  kind text not null check (kind in ('list', 'me', 'item', 'entry', 'own', 'note', 'rated', 'visit', 'order', 'bands', 'set')),
  id text not null check (id ~ '^[A-Za-z0-9._:/-]{0,201}$'),
  version bigint not null,
  -- Only the names in sync_fields get here. All of those of one kind are under 400 bytes.
  stamps jsonb not null default '{}' check (octet_length(stamps::text) <= 1000),
  gone double precision,
  primary key (tracker_id, person, kind, id)
);
create index sync_things_version_idx on private.sync_things (tracker_id, version);
create index sync_things_person_idx on private.sync_things (person);
create index sync_things_gone_idx on private.sync_things (tracker_id) where gone is not null;

-- What only a person's own devices need: which of the examples they have not touched, which
-- photographs belong where (never the photographs), when a thing went on the shortlist. The
-- list itself has the id ''; a visit has that of its thing, a stroke and its own.
create table private.sync_own (
  user_id uuid not null references public.profiles (id) on delete cascade,
  tracker_id uuid not null references public.trackers (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9._:/-]{0,201}$'),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 6000),
  primary key (user_id, tracker_id, id)
);
create index sync_own_tracker_idx on private.sync_own (tracker_id);

-- What a person's lists are called on their devices. One with no list is a list they deleted.
create table private.sync_shelf (
  user_id uuid not null references public.profiles (id) on delete cascade,
  app_id text not null check (app_id ~ '^[A-Za-z0-9._:-]{1,100}$'),
  tracker_id uuid references public.trackers (id) on delete set null,
  of_group boolean not null default false,
  gone double precision,
  -- The group's list that this was kept from, when they left it or it was taken away.
  kept_from uuid,
  primary key (user_id, app_id)
);
create unique index sync_shelf_tracker_idx on private.sync_shelf (tracker_id, user_id);

-- The order they are in on the home page.
create table private.sync_homes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  app_ids jsonb not null check (jsonb_typeof(app_ids) = 'array' and octet_length(app_ids::text) <= 60000),
  stamp double precision not null
);

alter table private.sync_heads enable row level security;
alter table private.sync_things enable row level security;
alter table private.sync_own enable row level security;
alter table private.sync_shelf enable row level security;
alter table private.sync_homes enable row level security;
revoke all on private.sync_heads, private.sync_things, private.sync_own, private.sync_shelf, private.sync_homes
  from public, anon, authenticated;
create policy sync_heads_nobody on private.sync_heads for select to authenticated using (false);
create policy sync_things_nobody on private.sync_things for select to authenticated using (false);
create policy sync_own_nobody on private.sync_own for select to authenticated using (false);
create policy sync_shelf_nobody on private.sync_shelf for select to authenticated using (false);
create policy sync_homes_nobody on private.sync_homes for select to authenticated using (false);

-- Noticing ----------------------------------------------------------------------------------

create function private.sync_all() returns uuid
language sql immutable set search_path = '' as $$ select '00000000-0000-0000-0000-000000000000'::uuid $$;

create function private.sync_now() returns double precision
language sql volatile set search_path = '' as $$ select floor(extract(epoch from clock_timestamp()) * 1000)::double precision $$;

-- When the change being made was made on the device that sent it; otherwise now.
create function private.sync_stamp() returns double precision
language sql volatile set search_path = '' as $$
  select coalesce(nullif(current_setting('sync.stamp', true), '')::double precision, private.sync_now());
$$;

-- The next number for a list, the same one all through one transaction. Null if the list is going.
create function private.sync_bump(p_tracker uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  reached bigint;
begin
  if not exists (select 1 from public.trackers t where t.id = p_tracker) then return null; end if;
  if current_setting('sync.list', true) = p_tracker::text then
    return current_setting('sync.version', true)::bigint;
  end if;
  insert into private.sync_heads as h (tracker_id, version) values (p_tracker, 1)
  on conflict (tracker_id) do update set version = h.version + 1
  returning version into reached;
  perform set_config('sync.list', p_tracker::text, true), set_config('sync.version', reached::text, true);
  return reached;
end;
$$;

-- Something has changed. `p_fields` are the parts of it that `p_stamp` is for.
create function private.sync_mark(p_tracker uuid, p_person uuid, p_kind text, p_id text,
  p_fields text[] default '{}', p_stamp double precision default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v bigint := private.sync_bump(p_tracker);
begin
  if v is null then return; end if;
  -- Nor is anything kept of somebody whose account is just going.
  if p_person <> private.sync_all() and not exists (select 1 from public.profiles p where p.id = p_person) then return; end if;
  insert into private.sync_things as t (tracker_id, person, kind, id, version, stamps)
  values (p_tracker, p_person, p_kind, p_id, v,
    coalesce((select jsonb_object_agg(f, p_stamp) from unnest(p_fields) f), '{}'))
  on conflict (tracker_id, person, kind, id) do update
    -- Never earlier than it was: see the notes in sync_later.
    set version = excluded.version, stamps = t.stamps || coalesce((
      select jsonb_object_agg(x.key, greatest(x.value::double precision, coalesce((t.stamps ->> x.key)::double precision, 0)))
      from jsonb_each_text(excluded.stamps) x), '{}');
end;
$$;

-- A device's own changes are stamped by the function that takes them, part by part. What
-- follows from them (a group's tick on somebody's own list) is one trigger deeper.
create function private.sync_taking() returns boolean
language sql stable set search_path = '' as $$
  select current_setting('sync.taking', true) = 'on' and pg_trigger_depth() = 1;
$$;

-- A group's tick, or its taking back, that reaches the server late does not undo what the
-- person has said on their own list since. And a rating goes with its tick, as in the app.
create function private.entries_a_late_tick() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 and coalesce(current_setting('sync.stamp', true), '') <> ''
    and (tg_op = 'INSERT' or new.status <> old.status or new.done_at is distinct from old.done_at)
    and exists (
      select 1 from private.sync_things t
      where t.tracker_id = new.tracker_id and t.person = private.sync_all() and t.kind = 'entry' and t.id = new.item_id
        and coalesce((t.stamps ->> 'done')::double precision, 0) > private.sync_stamp()
    ) then
    return null;
  end if;
  if new.status = 'todo' then
    new.sentiment := null;
    new.rating_position := null;
  end if;
  return new;
end;
$$;
create trigger entries_a_late_tick before insert or update on public.entries
  for each row execute function private.entries_a_late_tick();

create function private.sync_saw_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  whole uuid := private.sync_all();
  undone boolean := tg_op = 'UPDATE' and old.status = 'done' and new.status = 'todo';
  owner uuid;
begin
  if tg_op = 'INSERT' or (old.status, old.done_at, old.via_group, old.due_on, old.due_at, old.shortlisted)
    is distinct from (new.status, new.done_at, new.via_group, new.due_on, new.due_at, new.shortlisted) then
    if (case when tg_op = 'INSERT' then new.status = 'done' else (old.status, old.done_at) is distinct from (new.status, new.done_at) end)
      and not private.sync_taking() then
      perform private.sync_mark(new.tracker_id, whole, 'entry', new.item_id, '{done}', private.sync_stamp());
    else
      perform private.sync_mark(new.tracker_id, whole, 'entry', new.item_id);
    end if;
  end if;
  if undone or (tg_op = 'INSERT' and new.queue_position is not null)
    or (tg_op = 'UPDATE' and new.queue_position is distinct from old.queue_position) then
    perform private.sync_mark(new.tracker_id, whole, 'order', '');
  end if;
  if (tg_op = 'INSERT' and new.sentiment is not null) or (tg_op = 'UPDATE'
    and (old.sentiment, old.rating_position, old.rating_held, old.rating_copied)
      is distinct from (new.sentiment, new.rating_position, new.rating_held, new.rating_copied)) then
    select t.owner_id into owner from public.trackers t where t.id = new.tracker_id;
    if owner is not null then perform private.sync_mark(new.tracker_id, owner, 'bands', ''); end if;
  end if;
  -- One that is really done is not an example any more, on whichever device it was done.
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    for owner in
      update private.sync_own o set data = o.data - 'ex' - 'exr'
      where o.tracker_id = new.tracker_id and o.id = new.item_id and o.data ? 'ex' returning o.user_id
    loop
      perform private.sync_mark(new.tracker_id, owner, 'own', new.item_id), private.sync_mark(new.tracker_id, owner, 'bands', '');
    end loop;
  end if;
  if undone then
    delete from public.group_ratings r where r.tracker_id = new.tracker_id and r.item_id = new.item_id;
    -- Whoever had taken it for their own doing had that tick, and not the next.
    update private.sync_own o set data = o.data - 'mine'
    where o.tracker_id = new.tracker_id and o.id = new.item_id and o.data ? 'mine';
  end if;
  if undone or (new.status = 'done' and new.via_group is null and new.done_by is not null) then
    for owner in
      update private.sync_own o set data = o.data - 'theirs'
      where o.tracker_id = new.tracker_id and o.id = new.item_id and o.data ? 'theirs' returning o.user_id
    loop
      perform private.sync_mark(new.tracker_id, owner, 'own', new.item_id);
    end loop;
  end if;
  return null;
end;
$$;
create trigger entries_sync after insert or update on public.entries
  for each row execute function private.sync_saw_entry();

create function private.sync_saw_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  whole uuid := private.sync_all();
  item public.items%rowtype := coalesce(new, old);
  list uuid;
begin
  -- A published copy is on nobody's shelf, and a list that is going has none left.
  select t.id into list from public.trackers t where t.collection_id = item.collection_id;
  if list is null then return null; end if;
  perform private.sync_mark(list, whole, 'item', item.id);
  if tg_op = 'UPDATE' then return null; end if;
  perform private.sync_mark(list, whole, 'set', '');
  if tg_op = 'INSERT' then
    update private.sync_things t set gone = null
    where t.tracker_id = list and t.person = whole and t.kind = 'item' and t.id = item.id and t.gone is not null;
  else
    update private.sync_things t set gone = private.sync_stamp()
    where t.tracker_id = list and t.person = whole and t.kind = 'item' and t.id = item.id;
    delete from private.sync_own o where o.tracker_id = list and (o.id = item.id or starts_with(o.id, item.id || '/'));
  end if;
  return null;
end;
$$;
create trigger items_sync after insert or update or delete on public.items
  for each row execute function private.sync_saw_item();

-- What was taken off a list is remembered, so adding things and taking them off again cannot
-- go on for ever. Taking off is never refused. The name puts this after items_sync.
create function private.sync_things_room(p_tracker uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  whose uuid := (select coalesce(t.owner_id, t.added_by) from public.trackers t where t.id = p_tracker);
begin
  if (select count(*) from private.sync_things s
      where s.tracker_id = p_tracker and s.person = private.sync_all() and s.kind = 'item') > private.cap('things_remembered')
    or (select count(*) from public.trackers t join private.sync_things s on s.tracker_id = t.id and s.gone is not null and s.kind = 'item'
      where t.owner_id = whose or t.added_by = whose) > private.cap('removed_each') then
    raise exception 'too_many_removed';
  end if;
end;
$$;
create function private.sync_items_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return null; end if;
  perform private.sync_things_room(t.id) from public.trackers t where t.collection_id in (select a.collection_id from added a);
  return null;
end;
$$;
create trigger items_sync_room after insert on public.items
  referencing new table as added for each statement execute function private.sync_items_added();

-- Something a person wrote is on it, so it is no example any more, on whichever device it was
-- written: one that had not heard that it was an example sends only what they wrote.
create function private.sync_no_example(p_tracker uuid, p_person uuid, p_item text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.sync_own o set data = o.data - 'ex' - 'exr'
  where o.tracker_id = p_tracker and o.user_id = p_person and o.id = p_item and o.data ? 'ex';
  if not found then return; end if;
  perform private.sync_mark(p_tracker, p_person, 'own', p_item), private.sync_mark(p_tracker, p_person, 'note', p_item),
    private.sync_mark(p_tracker, p_person, 'bands', ''), private.sync_mark(p_tracker, private.sync_all(), 'entry', p_item),
    private.sync_mark(p_tracker, private.sync_all(), 'order', '');
end;
$$;

create function private.sync_saw_note() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  note public.entry_notes%rowtype := coalesce(new, old);
begin
  perform private.sync_mark(note.tracker_id, note.author_id, 'note', note.item_id);
  if tg_op <> 'DELETE' then perform private.sync_no_example(note.tracker_id, note.author_id, note.item_id); end if;
  return null;
end;
$$;
create trigger entry_notes_sync after insert or update or delete on public.entry_notes
  for each row execute function private.sync_saw_note();

-- What is kept for one person: rows for this list, rows for all, bytes for this list, bytes for all.
create function private.sync_tally(p_tracker uuid, p_person uuid) returns bigint[]
language sql stable security definer set search_path = '' as $$
  select array[s.here, s.everywhere, o.here, o.everywhere]
  from (select count(*) filter (where t.tracker_id = p_tracker) as here, count(*) as everywhere
      from private.sync_things t where t.person = p_person) s,
    (select coalesce(sum(octet_length(x.data::text)) filter (where x.tracker_id = p_tracker), 0) as here,
        coalesce(sum(octet_length(x.data::text)), 0) as everywhere
      from private.sync_own x where x.user_id = p_person) o;
$$;

create function private.sync_saw_visit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  visit public.entry_visits%rowtype := coalesce(new, old);
begin
  perform private.sync_mark(visit.tracker_id, visit.author_id, 'visit', visit.item_id || '/' || visit.id);
  -- Those that are gone count as well. What a device sends is counted in sync_take, and what is kept on leaving a group is not.
  if tg_op = 'INSERT' and pg_trigger_depth() = 1 and coalesce(current_setting('sync.taking', true), '') <> 'on'
    and (private.sync_tally(visit.tracker_id, visit.author_id))[1] > private.cap('own_rows') then
    raise exception 'too_many_visits';
  end if;
  if tg_op <> 'DELETE' then perform private.sync_no_example(visit.tracker_id, visit.author_id, visit.item_id); end if;
  if tg_op <> 'UPDATE' then
    update private.sync_things t set gone = case when tg_op = 'DELETE' then private.sync_stamp() end
    where t.tracker_id = visit.tracker_id and t.person = visit.author_id and t.kind = 'visit'
      and t.id = visit.item_id || '/' || visit.id;
  end if;
  return null;
end;
$$;
create trigger entry_visits_sync after insert or update or delete on public.entry_visits
  for each row execute function private.sync_saw_visit();

create function private.sync_saw_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rating public.group_ratings%rowtype := coalesce(new, old);
begin
  perform private.sync_mark(rating.tracker_id, rating.user_id, 'bands', '');
  return null;
end;
$$;
create trigger group_ratings_sync after insert or update or delete on public.group_ratings
  for each row execute function private.sync_saw_rating();

create function private.sync_saw_look_back() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  choice public.look_back_choices%rowtype := coalesce(new, old);
begin
  perform private.sync_mark(choice.tracker_id, choice.user_id, 'me', '');
  return null;
end;
$$;
create trigger look_back_choices_sync after insert or update or delete on public.look_back_choices
  for each row execute function private.sync_saw_look_back();

create function private.sync_saw_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'trackers' then
    perform private.sync_mark(new.id, private.sync_all(), 'list', '');
    -- A copy of another list has its things before it has a tracker.
    if tg_op = 'INSERT' and exists (select 1 from public.items i where i.collection_id = new.collection_id) then
      perform private.sync_mark(new.id, private.sync_all(), 'set', '');
      insert into private.sync_things (tracker_id, person, kind, id, version)
      select new.id, private.sync_all(), 'item', i.id, private.sync_bump(new.id) from public.items i where i.collection_id = new.collection_id
      on conflict do nothing;
    end if;
  else
    perform private.sync_mark(t.id, private.sync_all(), 'list', '') from public.trackers t where t.collection_id = new.id;
  end if;
  return null;
end;
$$;
create trigger trackers_sync_made after insert on public.trackers
  for each row execute function private.sync_saw_list();
create trigger trackers_sync after update of visibility, target_on, target_set_on, rounds on public.trackers
  for each row execute function private.sync_saw_list();
create trigger collections_sync after update of title, kind, form_id, ranked, wording_done, wording_todo, wording_noun
  on public.collections for each row when (new.scope = 'personal') execute function private.sync_saw_list();

-- Their devices' own notes about a group's list go when they do. The name puts this after
-- group_members_keep_lists, which has copied them by then.
create function private.sync_left() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.sync_own o using public.trackers t
  where o.user_id = old.user_id and o.tracker_id = t.id and t.group_id = old.group_id;
  delete from private.sync_things s using public.trackers t
  where s.person = old.user_id and s.tracker_id = t.id and t.group_id = old.group_id;
  return null;
end;
$$;
create trigger group_members_sync_left after delete on public.group_members
  for each row execute function private.sync_left();
create function private.sync_account_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.sync_things s where s.person = old.id;
  return null;
end;
$$;
create trigger profiles_sync_gone after delete on public.profiles
  for each row execute function private.sync_account_gone();

-- As 0011, but a visit from a device that had not heard that the tick was taken off is
-- kept, as the app keeps those that are there already.
create or replace function private.entry_visits_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (
    new.tracker_id <> old.tracker_id or new.item_id <> old.item_id
    or new.author_id <> old.author_id or new.id <> old.id
  ) then
    raise exception 'visit_cannot_move';
  end if;
  if new.visited_at > now() + interval '1 day' then
    raise exception 'visited_at_in_future';
  end if;
  if tg_op = 'INSERT' then
    -- Locked, so that two arriving at once cannot both be the fiftieth.
    perform 1 from public.entries e
    where e.tracker_id = new.tracker_id and e.item_id = new.item_id and e.status = 'done' for update;
    if not found and coalesce(current_setting('sync.taking', true), '') <> 'on' then raise exception 'not_done_yet'; end if;
    -- Its own row is left out, because an "upsert" of one already here comes this way too.
    if (
      select count(*) from public.entry_visits v
      where v.tracker_id = new.tracker_id and v.item_id = new.item_id
        and v.author_id = new.author_id and v.id <> new.id
    ) >= 50 then
      raise exception 'too_many_visits';
    end if;
  end if;
  new.collection_id := (select t.collection_id from public.trackers t where t.id = new.tracker_id);
  new.updated_at := now();
  return new;
end;
$$;

-- Somebody who is leaving is not a member any more by the time their copy is made, so when they
-- joined is kept until the end of the transaction.
create function private.sync_leaving() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('sync.joined', (coalesce(nullif(current_setting('sync.joined', true), ''), '{}')::jsonb
    || jsonb_build_object(old.user_id || '/' || old.group_id, old.joined_at))::text, true);
  return old;
end;
$$;
create trigger group_members_sync_leaving before delete on public.group_members
  for each row execute function private.sync_leaving();

-- Whose doing the group's ticks on somebody's own list were can be told from the group's only
-- as long as it is there. So it is written down with their own when they part from the group's,
-- or a thing goes from it: as `settle` in src/core/social/groupLists.ts has it. 'since' is one
-- done after they joined, which is theirs if a list like that looks back.
create function private.sync_whose(p_user uuid, p_from uuid, p_to uuid, p_item text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  joined timestamptz := (
    select coalesce(m.joined_at, (nullif(current_setting('sync.joined', true), '')::jsonb ->> (p_user || '/' || t.group_id))::timestamptz, 'infinity')
    from public.trackers t left join public.group_members m on m.group_id = t.group_id and m.user_id = p_user
    where t.id = p_from);
begin
  perform private.sync_mark(p_to, p_user, 'own', e.item_id)
  from public.entries e where e.tracker_id = p_to and e.via_group = p_from and (p_item is null or e.item_id = p_item);
  update private.sync_own o set data = o.data - 'theirs'
  where o.user_id = p_user and o.tracker_id = p_to and o.data ? 'theirs' and (p_item is null or o.id = p_item)
    and exists (select 1 from public.entries e where e.tracker_id = p_to and e.item_id = o.id and e.via_group = p_from);
  insert into private.sync_own as o (user_id, tracker_id, id, data)
  select p_user, p_to, e.item_id, jsonb_build_object('theirs',
    case when b.look_back is null and g.done_at > joined then 'since' else 'yes' end)
  from public.entries e
  join public.entries g on g.tracker_id = p_from and g.item_id = e.item_id and g.status = 'done'
  left join public.look_back_choices b on b.tracker_id = p_from and b.user_id = p_user
  where e.tracker_id = p_to and e.via_group = p_from and (p_item is null or e.item_id = p_item) and e.status = 'done' and e.sentiment is null
    and g.done_by is distinct from p_user
    and not (coalesce(b.look_back, false) and g.done_at > joined)
    and not exists (select 1 from private.sync_own x where x.user_id = p_user and x.tracker_id = p_from and x.id = e.item_id and x.data -> 'mine' = 'true')
    and not exists (select 1 from private.sync_own x where x.user_id = p_user and x.tracker_id = p_to and x.id = e.item_id
      and jsonb_typeof(x.data -> 'pics') = 'array')
    and not exists (select 1 from public.entry_notes n where n.tracker_id = p_to and n.item_id = e.item_id and n.author_id = p_user)
    and not exists (select 1 from public.entry_visits v where v.tracker_id = p_to and v.item_id = e.item_id and v.author_id = p_user)
  on conflict (user_id, tracker_id, id) do update set data = o.data || excluded.data;
end;
$$;

-- When somebody last said this, in milliseconds. 0: nobody did, or it is a copy that the app made.
create function private.sync_said(p_tracker uuid, p_person uuid, p_kind text, p_id text, p_field text) returns double precision
language sql stable security definer set search_path = '' as $$
  select coalesce(max(greatest((t.stamps ->> p_field)::double precision, (t.stamps ->> '*')::double precision)), 0)
  from private.sync_things t where t.tracker_id = p_tracker and t.person = p_person and t.kind = p_kind and t.id = p_id;
$$;

-- A thing is about to go from a group's list, for everybody in it. What one of them wrote about it
-- there, and how they rated it, goes onto their own list that is linked to the group's (`p_to`), as
-- `keepWritten` in src/core/social/groupLists.ts has it. Whoever takes the thing off has no rights to
-- that list and learns nothing of it: this copies one person's own words to that same person's own
-- list and to nowhere else, gives nothing back, and where there is no room it does nothing and says nothing.
create function private.keep_from_thing(p_user uuid, p_from uuid, p_to uuid, p_item text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  whole uuid := private.sync_all();
  stamp text := coalesce(current_setting('sync.stamp', true), '');
  own_things uuid := (select t.collection_id from public.trackers t where t.id = p_to and t.owner_id = p_user);
  note public.entry_notes%rowtype;
  rating public.group_ratings%rowtype;
  there public.entry_notes%rowtype;
  device jsonb := coalesce((select o.data from private.sync_own o where o.user_id = p_user and o.tracker_id = p_from and o.id = p_item), '{}');
  has_visits boolean;
  is_new boolean;
  tick record;
  wrote double precision;
  said double precision;
  tally bigint[];
begin
  -- Only what was written on the group's. What came to it from their own list is there.
  select n.* into note from public.entry_notes n
  where n.tracker_id = p_from and n.item_id = p_item and n.author_id = p_user and not n.copied;
  select r.* into rating from public.group_ratings r
  where r.tracker_id = p_from and r.item_id = p_item and r.user_id = p_user and not r.copied;
  has_visits := not coalesce(device -> 'cp' ? 'visits', false) and exists (
    select 1 from public.entry_visits v where v.tracker_id = p_from and v.item_id = p_item and v.author_id = p_user);
  if coalesce(device -> 'cp' ? 'pictures', false) or jsonb_typeof(device -> 'pics') is distinct from 'array' then device := device - 'pics'; end if;
  if own_things is null or (note.item_id is null and rating.item_id is null and not has_visits and not device ? 'pics') then return; end if;
  is_new := not exists (select 1 from public.items i where i.collection_id = own_things and i.id = p_item);
  -- They took it off their own list. That is final.
  if is_new and exists (
    select 1 from private.sync_things t
    where t.tracker_id = p_to and t.person = whole and t.kind = 'item' and t.id = p_item and t.gone is not null
  ) then return; end if;

  begin
    if is_new then
      insert into public.items
        (collection_id, id, title, subtitle, section, tags, facts, details, lat, lng, sort_order, is_custom, added_by)
      select own_things, i.id, i.title, i.subtitle, i.section, i.tags, i.facts, i.details, i.lat, i.lng,
        coalesce((select max(x.sort_order) from public.items x where x.collection_id = own_things), 0) + 1, true, p_user
      from public.items i join public.trackers t on t.collection_id = i.collection_id
      where t.id = p_from and i.id = p_item;
      perform private.sync_things_room(p_to);
    end if;

    -- With its tick, if that counts for them: this group's, or that of another of theirs whose list goes with it. On one
    -- that was there already it is ticked by now, unless they took that back or their device has only sent the rating.
    if is_new or (rating.item_id is not null and private.sync_said(p_to, whole, 'entry', p_item, 'done') = 0) then
      select g.id, e.done_at, greatest(private.sync_said(g.id, whole, 'entry', p_item, 'done'), 1) as since into tick
      from public.group_members m
      join public.trackers g on g.group_id = m.group_id
      join public.entries e on e.tracker_id = g.id and e.item_id = p_item and e.status = 'done'
      where m.user_id = p_user and private.linked_list(p_user, g.id) = p_to
        and (e.done_by = p_user or e.done_at > m.joined_at or (g.id = p_from and rating.item_id is not null)
          or exists (select 1 from private.sync_own o where o.user_id = p_user and o.tracker_id = g.id and o.id = p_item and o.data -> 'mine' = 'true'))
      order by g.id = p_from desc, e.done_at, g.id limit 1;
      if found then
        -- It was done when the group says, and not now.
        perform set_config('sync.stamp', tick.since::text, true);
        insert into public.entries (tracker_id, item_id, status, done_at, via_group) values (p_to, p_item, 'done', tick.done_at, tick.id)
        on conflict (tracker_id, item_id) do update
          set status = 'done', done_at = excluded.done_at, via_group = excluded.via_group where entries.status = 'todo';
        perform set_config('sync.stamp', stamp, true);
      end if;
    end if;

    if note.item_id is not null then
      wrote := coalesce(nullif(private.sync_said(p_from, p_user, 'note', p_item, 'note'), 0), extract(epoch from note.updated_at) * 1000);
      said := private.sync_said(p_to, p_user, 'note', p_item, 'note');
      select n.* into there from public.entry_notes n where n.tracker_id = p_to and n.item_id = p_item and n.author_id = p_user;
      if there.item_id is null then
        -- Unless they took it off their own since.
        if said <= wrote then
          insert into public.entry_notes (tracker_id, item_id, author_id, body, held, copied)
          values (p_to, p_item, p_user, note.body, note.held, true);
        end if;
      elsif strpos(there.body, note.body) = 0 then
        -- Two that are different. What their own says stays, whichever was first, and a later one is put to it.
        if said = 0 and not there.copied then said := extract(epoch from there.updated_at) * 1000; end if;
        if wrote > said and char_length(there.body) + char_length(note.body) <= 1998 then
          update public.entry_notes n set body = n.body || E'\n\n' || note.body, copied = true, held = coalesce(n.held, note.held)
          where n.tracker_id = p_to and n.item_id = p_item and n.author_id = p_user;
        end if;
      end if;
      -- It was said then, and nothing older is to take its place.
      if exists (select 1 from public.entry_notes n
        where n.tracker_id = p_to and n.item_id = p_item and n.author_id = p_user and strpos(n.body, note.body) > 0) then
        perform private.sync_mark(p_to, p_user, 'note', p_item, '{note}', wrote);
      end if;
    end if;

    if rating.item_id is not null then
      wrote := coalesce(nullif(private.sync_said(p_from, p_user, 'rated', p_item, 'rated'), 0), extract(epoch from rating.updated_at) * 1000);
      -- What they gave it on their own stays. A copy there, of what they gave it here at first or in another group, gives way to what is later.
      update public.entries e set sentiment = rating.sentiment, rating_position = rating.rating_position, rating_held = rating.held, rating_copied = true
      where e.tracker_id = p_to and e.item_id = p_item and e.status = 'done' and (e.sentiment is null or e.rating_copied)
        and private.sync_said(p_to, p_user, 'rated', p_item, 'rated') <= wrote
        and (e.sentiment is null or not exists (
          select 1 from public.group_members m join public.trackers g on g.group_id = m.group_id
          where m.user_id = p_user and g.id <> p_from and private.linked_list(p_user, g.id) = p_to
            and private.sync_said(g.id, p_user, 'rated', p_item, 'rated') > wrote));
      if exists (select 1 from public.entries e where e.tracker_id = p_to and e.item_id = p_item and e.sentiment = rating.sentiment and e.rating_copied) then
        perform private.sync_mark(p_to, p_user, 'rated', p_item, '{rated}', wrote);
      end if;
    end if;

    if private.list_text_bytes(own_things, p_user) > private.cap('list_bytes') then raise exception 'list_too_big'; end if;
  exception when raise_exception or check_violation or foreign_key_violation then
    return;
  end;

  -- Pictures and later visits, which the group never saw. What is written is kept without them if there is no room.
  if not has_visits and not device ? 'pics' then return; end if;
  begin
    if has_visits then
      insert into public.entry_visits (tracker_id, item_id, author_id, id, visited_at, body)
      select p_to, v.item_id, p_user, v.id, v.visited_at, v.body
      from public.entry_visits v
      join public.entries e on e.tracker_id = p_to and e.item_id = v.item_id and e.status = 'done'
      where v.tracker_id = p_from and v.item_id = p_item and v.author_id = p_user and not exists (
        select 1 from private.sync_things t
        where t.tracker_id = p_to and t.person = p_user and t.kind = 'visit' and t.id = p_item || '/' || v.id and t.gone is not null)
      on conflict do nothing;
      insert into private.sync_own as o (user_id, tracker_id, id, data)
      select p_user, p_to, f.id, f.data from private.sync_own f
      join public.entry_visits v on v.tracker_id = p_to and v.item_id = p_item and v.author_id = p_user and f.id = p_item || '/' || v.id
      where f.user_id = p_user and f.tracker_id = p_from
      on conflict (user_id, tracker_id, id) do nothing;
    end if;
    wrote := private.sync_said(p_from, p_user, 'own', p_item, 'pics');
    if device ? 'pics' and private.sync_said(p_to, p_user, 'own', p_item, 'pics') <= wrote and not exists (
      select 1 from private.sync_own o
      where o.user_id = p_user and o.tracker_id = p_to and o.id = p_item and jsonb_typeof(o.data -> 'pics') = 'array'
    ) then
      insert into private.sync_own as o (user_id, tracker_id, id, data)
      values (p_user, p_to, p_item, jsonb_build_object('pics', device -> 'pics', 'cp', '["pictures"]'::jsonb))
      on conflict (user_id, tracker_id, id) do update
        set data = o.data || excluded.data || jsonb_build_object('cp', (coalesce(o.data -> 'cp', '[]') - 'pictures'::text) || (excluded.data -> 'cp'));
      perform private.sync_mark(p_to, p_user, 'own', p_item, '{pics}', wrote);
    end if;
    tally := private.sync_tally(p_to, p_user);
    if tally[1] > private.cap('own_rows') or tally[2] > private.cap('own_rows_each')
      or tally[3] > private.cap('own_bytes') or tally[4] > private.cap('own_bytes_each') then
      raise exception 'too_much_kept';
    end if;
  exception when raise_exception or check_violation or foreign_key_violation then
    null;
  end;
end;
$$;

create function private.sync_item_going() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  theirs record;
begin
  for theirs in
    select m.user_id, t.id as shared, own.id as own
    from public.trackers t
    join public.group_members m on m.group_id = t.group_id
    join public.trackers own on own.id = private.linked_list(m.user_id, t.id)
    where t.collection_id = old.collection_id
    -- Two at once take them in the same order.
    order by own.id
  loop
    perform private.keep_from_thing(theirs.user_id, theirs.shared, theirs.own, old.id);
    perform private.sync_whose(theirs.user_id, theirs.shared, theirs.own, old.id);
  end loop;
  return old;
end;
$$;
create trigger items_sync_going before delete on public.items
  for each row execute function private.sync_item_going();

-- What is kept on leaving a group takes with it what only the person's devices know, and says
-- which list it was. The functions of 0016 do the rest as they did.
alter function private.copy_words(uuid, uuid, uuid) rename to copy_words_itself;
create function private.copy_words(p_user uuid, p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.copy_words_itself(p_user, p_from, p_to);
  insert into private.sync_own as o (user_id, tracker_id, id, data)
  select p_user, p_to, f.id, f.data - 'mine'
  from private.sync_own f
  join public.trackers t on t.id = p_to
  join public.items i on i.collection_id = t.collection_id and i.id = split_part(f.id, '/', 1)
  where f.user_id = p_user and f.tracker_id = p_from and f.id <> ''
  on conflict (user_id, tracker_id, id) do update set data = excluded.data || o.data;
  perform private.sync_mark(p_to, p_user, 'own', f.id) from private.sync_own f
  where f.user_id = p_user and f.tracker_id = p_from and f.id <> '';

  -- What is there of the group's was said when it was said on that one. A copy has no time of its
  -- own, and with the group's list gone it is all there is: nothing older is to take its place.
  perform private.sync_mark(p_to, p_user, s.kind, s.id, array[f.key], f.value::double precision)
  from private.sync_things s, jsonb_each_text(s.stamps) f
  where s.tracker_id = p_from and s.person = p_user and case
    when s.kind = 'note' and f.key = 'note' then exists (
      select 1 from public.entry_notes g join public.entry_notes n on n.item_id = g.item_id and n.author_id = g.author_id
      where g.tracker_id = p_from and n.tracker_id = p_to and g.author_id = p_user and g.item_id = s.id and strpos(n.body, g.body) > 0)
    when s.kind = 'rated' and f.key = 'rated' then exists (
      select 1 from public.group_ratings g join public.entries e on e.item_id = g.item_id
      where g.tracker_id = p_from and g.user_id = p_user and g.item_id = s.id and e.tracker_id = p_to and e.sentiment = g.sentiment)
    when s.kind = 'own' and f.key = 'pics' then exists (
      select 1 from private.sync_own g join private.sync_own o on o.user_id = g.user_id and o.id = g.id
      where g.tracker_id = p_from and o.tracker_id = p_to and g.user_id = p_user and g.id = s.id and g.data -> 'pics' = o.data -> 'pics')
    else false end;

  perform private.sync_whose(p_user, p_from, p_to);
end;
$$;

alter function private.copy_group_list(uuid, uuid, text) rename to copy_group_list_itself;
create function private.copy_group_list(p_user uuid, p_group_tracker uuid, p_visibility text default 'private') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  made uuid := private.copy_group_list_itself(p_user, p_group_tracker, p_visibility);
begin
  perform private.sync_name(p_user, made, p_group_tracker);
  -- Everything on it was said when it was said on the group's, not now: so what a device of
  -- theirs has not sent yet is still the later or the earlier of the two.
  insert into private.sync_things as t (tracker_id, person, kind, id, version, stamps, gone)
  select made, s.person, s.kind, s.id, private.sync_bump(made), s.stamps, s.gone
  from private.sync_things s
  where s.tracker_id = p_group_tracker and s.person in (private.sync_all(), p_user)
    and s.kind in ('item', 'entry', 'own', 'note', 'rated', 'visit')
  on conflict (tracker_id, person, kind, id) do update
    set version = excluded.version, stamps = excluded.stamps, gone = excluded.gone;
  return made;
end;
$$;

-- Give a list its name on the person's devices, if it has none: the app's own for one of its
-- ready-made lists, unless they have that already.
create function private.sync_name(p_user uuid, p_tracker uuid, p_kept_from uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ready text;
  for_group boolean;
begin
  select c.ready_made_id, t.group_id is not null into ready, for_group
  from public.trackers t join public.collections c on c.id = t.collection_id where t.id = p_tracker;
  if ready is not null and not for_group then
    insert into private.sync_shelf as s (user_id, app_id, tracker_id, kept_from) values (p_user, ready, p_tracker, p_kept_from)
    on conflict (user_id, app_id) do update set tracker_id = excluded.tracker_id, gone = null, kept_from = excluded.kept_from, of_group = false
      where s.tracker_id is null;
    if found then return; end if;
  end if;
  insert into private.sync_shelf as s (user_id, app_id, tracker_id, of_group, kept_from)
  values (p_user, p_tracker::text, p_tracker, for_group, p_kept_from)
  on conflict (user_id, app_id) do update set tracker_id = excluded.tracker_id, gone = null, of_group = excluded.of_group
    where s.tracker_id is null;
end;
$$;

-- Taking changes ------------------------------------------------------------------------------

-- The parts that a change of each kind can have: those `changesFor` in src/services/sync/fields.ts
-- sends, and no others. The names are kept, and sent to the rest of a group, so nobody may make
-- one up. A new one has to be here before an app that sends it is let out: a test compares them.
create function private.sync_fields(p_kind text) returns text[]
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'list' then array['title', 'kind', 'form', 'ranked', 'words', 'target', 'rounds', 'see']
    when 'me' then array['about', 'look', 'arch', 'pin']
    when 'item' then array['new', 'gone', 'title', 'sub', 'group', 'tags', 'facts', 'details', 'at', 'custom', 'for', 'looked']
    when 'own' then array['ex', 'mine', 'at', 'pics', 'offered', 'boxd', 'cp', 'pic']
    when 'entry' then array['done', 'due', 'short', 'pos']
    when 'rated' then array['rated']
    when 'note' then array['note']
    when 'visit' then array['new', 'gone', 'at', 'note']
    else '{}'::text[] end;
$$;

-- `p_ids` with `p_moves` made, one after another: each says what a thing now comes after, or
-- null for first. Gives the things whose place is another number than it was.
create function private.sync_placed(p_ids text[], p_ranks double precision[], p_moves jsonb)
returns table (id text, place double precision)
language plpgsql immutable set search_path = '' as $$
declare
  ids text[] := coalesce(p_ids, '{}');
  ranks double precision[] := coalesce(p_ranks, '{}');
  places double precision[];
  move jsonb;
  at integer;
  was integer;
  a integer;
  z integer;
  low double precision;
  high double precision;
begin
  for move in select m from jsonb_array_elements(p_moves) m loop
    was := array_position(ids, move ->> 'i');
    at := case when move ->> 'a' is null then 0 else array_position(ids, move ->> 'a') end;
    if at is null then
      -- It came after something that is not here. It stays where it was, or goes last.
      if was is not null then continue; end if;
      at := cardinality(ids);
    end if;
    if was is not null then
      if was = at then continue; end if;
      ids := ids[:was - 1] || ids[was + 1:];
      ranks := ranks[:was - 1] || ranks[was + 1:];
      if was < at then at := at - 1; end if;
    end if;
    ids := ids[:at] || (move ->> 'i') || ids[at + 1:];
    ranks := ranks[:at] || null::double precision || ranks[at + 1:];
  end loop;

  places := ranks;
  a := 1;
  while a <= cardinality(ids) loop
    if ranks[a] is not null then a := a + 1; continue; end if;
    z := a;
    while z < cardinality(ids) and ranks[z + 1] is null loop z := z + 1; end loop;
    low := case when a > 1 then ranks[a - 1] end;
    high := case when z < cardinality(ids) then ranks[z + 1] end;
    for at in a..z loop
      places[at] := case
        when low is null and high is null then at
        when low is null then high - (z - at + 1)
        when high is null then low + (at - a + 1)
        else low + (high - low) * (at - a + 1) / (z - a + 2) end;
    end loop;
    for at in greatest(a - 1, 1)..least(z, cardinality(ids) - 1) loop
      if places[at] >= places[at + 1] then
        -- No more room between them: number them all again.
        return query select t.one, t.n::double precision from unnest(ids) with ordinality t (one, n);
        return;
      end if;
    end loop;
    a := z + 1;
  end loop;
  return query select ids[n], places[n] from generate_subscripts(ids, 1) n where ranks[n] is null;
end;
$$;

-- Every thing on a list, in the order they are to be done in.
create function private.sync_order(p_tracker uuid)
returns table (ids text[], ranks double precision[])
language sql stable security definer set search_path = '' as $$
  select array_agg(x.id order by x.place, x.sort_order, x.id), array_agg(x.place order by x.place, x.sort_order, x.id)
  from (
    select i.id, i.sort_order, coalesce(e.queue_position, i.sort_order) as place
    from public.trackers t
    join public.items i on i.collection_id = t.collection_id
    left join public.entries e on e.tracker_id = t.id and e.item_id = i.id
    where t.id = p_tracker
  ) x;
$$;

-- One person's ratings on a list, best first in each band, the untouched examples among them.
create function private.sync_ratings(p_tracker uuid, p_user uuid)
returns table (item_id text, band text, place double precision, held text, copied boolean)
language sql stable security definer set search_path = '' as $$
  select e.item_id, e.sentiment, coalesce(e.rating_position, 0), e.rating_held, e.rating_copied
  from public.entries e join public.trackers t on t.id = e.tracker_id and t.owner_id = p_user
  where e.tracker_id = p_tracker and e.status = 'done' and e.sentiment is not null
  union all
  select r.item_id, r.sentiment, coalesce(r.rating_position, 0), r.held, r.copied
  from public.group_ratings r join public.entries e on e.tracker_id = r.tracker_id and e.item_id = r.item_id and e.status = 'done'
  where r.tracker_id = p_tracker and r.user_id = p_user
  union all
  select o.id, o.data -> 'exr' ->> 's', (o.data -> 'exr' ->> 'p')::double precision, null, false
  from private.sync_own o
  where o.tracker_id = p_tracker and o.user_id = p_user and o.data -> 'ex' = 'true' and o.data ? 'exr';
$$;

-- Which parts of a change are later than what is there. Null when it was taken off.
-- Whether there is nothing yet where a copy is to go.
create function private.sync_blank(p_tracker uuid, p_person uuid, p_kind text, p_id text, p_change jsonb)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_kind
    when 'note' then not exists (
      select 1 from public.entry_notes n where n.tracker_id = p_tracker and n.item_id = p_id and n.author_id = p_person)
    when 'rated' then not exists (
        select 1 from public.group_ratings r where r.tracker_id = p_tracker and r.item_id = p_id and r.user_id = p_person)
      and not exists (select 1 from public.entries e where e.tracker_id = p_tracker and e.item_id = p_id and e.sentiment is not null)
    when 'visit' then not exists (
      select 1 from public.entry_visits v
      where v.tracker_id = p_tracker and v.author_id = p_person and v.item_id = split_part(p_id, '/', 1) and v.id = split_part(p_id, '/', 2))
    when 'own' then not (p_change ? 'pics') or not exists (
      select 1 from private.sync_own o where o.tracker_id = p_tracker and o.user_id = p_person and o.id = p_id and jsonb_typeof(o.data -> 'pics') = 'array')
    else false end;
$$;

create function private.sync_later(p_tracker uuid, p_person uuid, p_kind text, p_id text, p_stamp double precision, p_change jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  was private.sync_things%rowtype;
begin
  select t.* into was from private.sync_things t
  where t.tracker_id = p_tracker and t.person = p_person and t.kind = p_kind and t.id = p_id;
  -- A stamp below nothing: the app has filled a blank on one list with what is on the other it is
  -- linked to. Nobody said it there, so it gives way to whatever anybody has, and is not timed.
  -- It gives way to a blank too, if somebody made it one after the app did this.
  if p_stamp < 0 then
    if was.gone is not null or not private.sync_blank(p_tracker, p_person, p_kind, p_id, p_change) then return null; end if;
    p_stamp := -p_stamp;
  end if;
  if was.tracker_id is null then return p_change; end if;
  if was.gone is not null and not (p_change ? 'new' and p_stamp > was.gone) then return null; end if;
  -- Two notes that a device put together: what is here, and one from a group's list that has gone
  -- from it. It takes nothing away, so it does not matter which of the two was first.
  if p_kind = 'note' and p_change -> 'note' -> 'c' = 'true' and exists (
    select 1 from public.entry_notes n where n.tracker_id = p_tracker and n.item_id = p_id and n.author_id = p_person
      and starts_with(p_change -> 'note' ->> 't', n.body || E'\n\n')
  ) then return p_change; end if;
  return coalesce((
    select jsonb_object_agg(f.key, f.value) from jsonb_each(p_change) f
    where p_stamp > greatest(coalesce((was.stamps ->> f.key)::double precision, 0), coalesce((was.stamps ->> '*')::double precision, 0))
  ), '{}');
end;
$$;

-- New things, all at once. Those that are there already, or were taken off since, are left alone.
create function private.sync_add_items(p_tracker uuid, p_collection uuid, p_user uuid, p_new jsonb) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  v bigint;
  added text[];
  last integer := coalesce((select max(i.sort_order) from public.items i where i.collection_id = p_collection), 0);
begin
  with arriving as (
    select distinct on (c ->> 'i') c ->> 'i' as id, (c ->> 's')::double precision as stamp, c -> 'f' as f, n
    from jsonb_array_elements(p_new) with ordinality x (c, n) order by c ->> 'i', n
  ), made as (
    insert into public.items
      (collection_id, id, title, subtitle, section, tags, facts, details, lat, lng, sort_order, is_custom, added_by)
    select p_collection, a.id, a.f ->> 'title', a.f ->> 'sub', a.f ->> 'group',
      case when jsonb_typeof(a.f -> 'tags') = 'array' then array(select jsonb_array_elements_text(a.f -> 'tags')) else '{}'::text[] end,
      coalesce(nullif(a.f -> 'facts', 'null'), '{}'), nullif(a.f -> 'details', 'null'),
      (a.f -> 'at' ->> 0)::double precision, (a.f -> 'at' ->> 1)::double precision,
      last + a.n::integer, coalesce((a.f ->> 'custom')::boolean, true), p_user
    from arriving a
    where not exists (
      select 1 from private.sync_things t
      where t.tracker_id = p_tracker and t.person = private.sync_all() and t.kind = 'item' and t.id = a.id and t.gone >= a.stamp)
    on conflict (collection_id, id) do nothing
    returning id
  )
  select array_agg(m.id) into added from made m;
  if added is null then return '{}'; end if;
  v := private.sync_bump(p_tracker);
  update private.sync_things t set stamps = case when (c ->> 's')::double precision > 0 then jsonb_build_object('*', c -> 's') else '{}' end
  from jsonb_array_elements(p_new) c
  where t.tracker_id = p_tracker and t.person = private.sync_all() and t.kind = 'item' and t.id = c ->> 'i' and t.id = any (added);
  -- What a group of theirs did on its own list of the same things, while this one was on its way here.
  insert into public.entries (tracker_id, item_id, status, done_at, via_group)
  select distinct on (e.item_id) p_tracker, e.item_id, 'done', e.done_at, e.tracker_id
  from public.trackers mine
  join public.group_members m on m.user_id = mine.owner_id
  join public.trackers g on g.group_id = m.group_id and private.linked_list(m.user_id, g.id) = mine.id
  join public.entries e on e.tracker_id = g.id and e.status = 'done' and e.item_id = any (added)
    and (e.done_by = m.user_id or e.done_at > m.joined_at)
  where mine.id = p_tracker
  order by e.item_id, e.done_at
  on conflict do nothing;
  return added;
end;
$$;

-- One change to one thing. False if there is something later there, and it was not made.
-- Their note is about to become something else. Where the list this one is linked to has a copy
-- of it as it was, that copy goes with it, as the app does it on one device. Nothing new is shown
-- to a group by that: a list that may not tell it anything has no copy there.
create function private.sync_copies(p_list public.trackers, p_me uuid, p_item text, p_next text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  was text := (select n.body from public.entry_notes n where n.tracker_id = p_list.id and n.item_id = p_item and n.author_id = p_me);
  others uuid[] := case when p_list.owner_id is null then array[private.linked_list(p_me, p_list.id)]
    else array(select t.id from public.trackers t where t.group_id in (select private.my_group_ids()) and private.linked_list(p_me, t.id) = p_list.id) end;
begin
  if was is null or was is not distinct from p_next then return; end if;
  if p_next is null then
    delete from public.entry_notes n
    where n.tracker_id = any (others) and n.item_id = p_item and n.author_id = p_me and n.copied and n.body = was;
  else
    update public.entry_notes n set body = p_next
    where n.tracker_id = any (others) and n.item_id = p_item and n.author_id = p_me and n.copied and n.body = was;
  end if;
end;
$$;

-- A name without what does not make it another one, as `plain` in src/services/lookup/match.ts.
create function private.sync_plain(p_name text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(btrim(regexp_replace(regexp_replace(regexp_replace(replace(
    lower(regexp_replace(normalize(coalesce(p_name, ''), nfd), E'[\u0300-\u036f]', '', 'g')), '&', ' and '),
    '(neighbo|colo|favo|harbo|hono)ur', '\1r', 'g'), '[''’.]', '', 'g'), E'[^a-z0-9\u00df-\u024f]+', ' ', 'g')), '^(the|a|an) ', '');
$$;
create function private.sync_same_name(p_a text, p_b text) returns boolean
language sql immutable set search_path = '' as $$
  -- Either small sigma will do, as in `sameName` in src/state/store.ts.
  select translate(lower(p_a), 'ς', 'σ') = translate(lower(p_b), 'ς', 'σ') or (private.sync_plain(p_a) <> '' and private.sync_plain(p_a) = private.sync_plain(p_b));
$$;
create function private.sync_looked(p_facts jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct x), '{}') from unnest(string_to_array(p_facts ->> 'looked', ' ')) x where x <> '';
$$;
-- The facts with `looked` naming exactly those of p_looked that are there.
create function private.sync_with_looked(p_facts jsonb, p_sub text, p_looked text[]) returns jsonb
language sql immutable set search_path = '' as $$
  select (p_facts - 'looked'::text) || coalesce((
    select jsonb_build_object('looked', string_agg(distinct x, ' ' order by x)) from unnest(p_looked) x
    where x <> 'looked' and case when x = 'subtitle' then p_sub is not null else p_facts ? x end having count(*) > 0), '{}');
$$;

-- What a device looked up, where nothing is known yet and nobody has said otherwise since.
create function private.sync_fill_in(p_list public.trackers, p_id text, p_stamp double precision, p_change jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  now_ public.items%rowtype;
  stamps jsonb := coalesce((select t.stamps from private.sync_things t
    where t.tracker_id = p_list.id and t.person = private.sync_all() and t.kind = 'item' and t.id = p_id), '{}');
  -- Whoever last changed the facts may have taken off what was looked up, and the second line with it.
  since double precision := greatest(coalesce((stamps ->> '*')::double precision, 0), coalesce((stamps ->> 'facts')::double precision, 0));
  added jsonb := '{}';
  sub text;
  next jsonb;
  came text[];
begin
  select i.* into now_ from public.items i where i.collection_id = p_list.collection_id and i.id = p_id;
  -- It may be there already, having come with the thing itself. That is to be told apart from the app's own words too.
  came := case when p_change ? 'sub' and now_.subtitle is not null and not stamps ?| array['*', 'sub'] then array['sub'] else '{}'::text[] end
    || case when p_change ? 'facts' and now_.facts ?| array['looked', 'art'] and not stamps ?| array['*', 'facts'] then array['facts'] else '{}'::text[] end;
  if came <> '{}' then perform private.sync_mark(p_list.id, private.sync_all(), 'item', p_id, came, 1); end if;
  if not private.sync_same_name(now_.title, p_change ->> 'for') then return came <> '{}'; end if;
  if now_.subtitle is null and -p_stamp > greatest(since, coalesce((stamps ->> 'sub')::double precision, 0)) then sub := p_change ->> 'sub'; end if;
  if jsonb_typeof(p_change -> 'facts') = 'object' and -p_stamp > since then
    added := coalesce((select jsonb_object_agg(x.key, x.value) from jsonb_each(p_change -> 'facts') x
      where x.key = any (private.sync_looked(p_change -> 'facts')) and x.key <> 'looked' and not now_.facts ? x.key), '{}');
  end if;
  if sub is null and added = '{}' then return came <> '{}'; end if;
  next := private.sync_with_looked(now_.facts || added, coalesce(sub, now_.subtitle),
    private.sync_looked(now_.facts) || array(select jsonb_object_keys(added)) || case when sub is not null then array['subtitle'] else '{}'::text[] end);
  if octet_length(next::text) > private.cap('facts_bytes') then return came <> '{}'; end if;
  -- As long ago as can be: anything that is said is later. It is there to tell that this is not as it came with the app.
  perform private.sync_mark(p_list.id, private.sync_all(), 'item', p_id, array['facts'] || case when sub is not null then array['sub'] else '{}'::text[] end, 1);
  update public.items i set facts = next, subtitle = coalesce(sub, i.subtitle) where i.collection_id = p_list.collection_id and i.id = p_id;
  return true;
end;
$$;

-- After a change to a thing. Its name, its second line and its facts can each come from another
-- device, and what was looked up is for one name: so `looked` names what is there and was looked
-- up, never what somebody wrote, and nothing stays that was looked up for another name.
create function private.sync_facts_right(p_was public.items, p_taken jsonb, p_change jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  now_ public.items%rowtype;
  looked text[];
  next jsonb;
  sub text;
  renamed boolean;
begin
  select i.* into now_ from public.items i where i.collection_id = p_was.collection_id and i.id = p_was.id;
  if not (now_.facts || p_was.facts || p_change) ?| array['looked', 'art'] then return; end if;
  next := now_.facts;
  sub := now_.subtitle;
  renamed := p_taken ? 'title' and not private.sync_same_name(p_was.title, now_.title);
  looked := private.sync_looked(next);
  if p_taken ? 'sub' then
    looked := array_remove(looked, 'subtitle')
      || case when p_change ? 'looked' then array['subtitle'] else '{}'::text[] end;
  elsif p_taken ? 'facts' and not 'subtitle' = any (private.sync_looked(p_was.facts)) then
    looked := array_remove(looked, 'subtitle');
  elsif p_taken ? 'facts' and (renamed or not 'subtitle' = any (looked)) then
    -- It was looked up, and is not wanted: it was taken off, or the thing has another name.
    sub := null;
  end if;
  if (p_taken ? 'facts' and p_change ? 'for' and not private.sync_same_name(p_change ->> 'for', now_.title))
    or (renamed and not p_taken ? 'facts') then
    if 'subtitle' = any (looked) then sub := null; end if;
    next := next - looked - 'art'::text;
    looked := '{}';
  end if;
  next := private.sync_with_looked(next, sub, looked);
  if next is distinct from now_.facts or sub is distinct from now_.subtitle then
    update public.items i set facts = next, subtitle = sub where i.collection_id = p_was.collection_id and i.id = p_was.id;
  end if;
end;
$$;

create function private.sync_take(p_list public.trackers, p_me uuid, p_kind text, p_id text, p_stamp double precision, p_change jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  whose uuid := case when p_kind in ('me', 'own', 'note', 'visit') then p_me else private.sync_all() end;
  item text := split_part(p_id, '/', 1);
  f jsonb;
  kept jsonb;
  day timestamptz;
  before public.items%rowtype;
  tally bigint[];
  size bigint;
  known jsonb := coalesce((select jsonb_object_agg(x.key, x.value) from jsonb_each(p_change) x where x.key = any (private.sync_fields(p_kind))), '{}');
begin
  -- A name nobody knows is passed over. If there is nothing else, or it is about nothing there can be, it is refused.
  if (known = '{}' and p_change <> '{}') or not (case
    when p_kind in ('list', 'me') then p_id = ''
    when p_kind = 'visit' then p_id <> item
    when p_kind = 'own' then true
    else p_id = item end) then
    raise exception 'not_valid';
  end if;
  p_change := known;
  if p_kind not in ('list', 'me') and not exists (
    select 1 from public.items i where i.collection_id = p_list.collection_id and i.id = item
  ) then
    if exists (
      select 1 from private.sync_things t
      where t.tracker_id = p_list.id and t.person = private.sync_all() and t.kind = 'item' and t.id = item and t.gone is not null
    ) then return false; end if;
    -- One of the app's own that was taken off before it ever got here is remembered as gone.
    if p_kind = 'item' and p_change ? 'gone' and p_id ~ '^[A-Za-z0-9._:-]{1,100}$' then
      perform private.sync_mark(p_list.id, private.sync_all(), 'item', p_id);
      update private.sync_things t set gone = p_stamp
      where t.tracker_id = p_list.id and t.person = private.sync_all() and t.kind = 'item' and t.id = p_id;
      perform private.sync_things_room(p_list.id);
      return true;
    end if;
    raise exception 'no_item';
  end if;
  if p_kind = 'item' and p_stamp < 0 then return private.sync_fill_in(p_list, p_id, p_stamp, p_change); end if;
  f := private.sync_later(p_list.id, whose, p_kind, p_id, p_stamp, p_change - 'for' - 'looked');
  if f is null or f = '{}' then return false; end if;
  -- Any name will do for a visit, and what has gone is remembered, so there must be an end to them.
  -- sync_list has counted what there was before this call.
  if whose = p_me then
    tally := current_setting('sync.tally')::bigint[];
    if not exists (select 1 from private.sync_things t where t.tracker_id = p_list.id and t.person = p_me and t.kind = p_kind and t.id = p_id) then
      if tally[1] >= private.cap('own_rows') or tally[2] >= private.cap('own_rows_each') then
        raise exception using message = case when p_id <> item then 'too_many_visits' else 'too_much_kept' end;
      end if;
      tally[1] := tally[1] + 1;
      tally[2] := tally[2] + 1;
      perform set_config('sync.tally', tally::text, true);
    end if;
  end if;
  perform set_config('sync.stamp', case when p_stamp < 0 then '' else p_stamp::text end, true);
  -- Before the change itself, so that anything it sets off sees how late it is.
  perform private.sync_mark(p_list.id, whose, p_kind, p_id,
    case when p_stamp < 0 then '{}' else array(select jsonb_object_keys(f)) end, p_stamp);

  if p_kind = 'list' then
    if f ?| array['title', 'kind', 'form', 'ranked', 'words'] then
      update public.collections c set
        title = case when f ? 'title' then f ->> 'title' else c.title end,
        kind = case when f ? 'kind' then f ->> 'kind' else c.kind end,
        form_id = case when f ? 'form' then f ->> 'form' else c.form_id end,
        ranked = case when f ? 'ranked' then (f ->> 'ranked')::boolean else c.ranked end,
        wording_done = case when f ? 'words' then f -> 'words' ->> 'done' else c.wording_done end,
        wording_todo = case when f ? 'words' then f -> 'words' ->> 'todo' else c.wording_todo end,
        wording_noun = case when f ? 'words' then f -> 'words' ->> 'noun' else c.wording_noun end
      where c.id = p_list.collection_id;
    end if;
    if f ?| array['target', 'rounds', 'see'] then
      update public.trackers t set
        target_on = case when f ? 'target' then (f -> 'target' ->> 'finishBy')::date else t.target_on end,
        target_set_on = case when f ? 'target' then (f -> 'target' ->> 'setOn')::date else t.target_set_on end,
        rounds = case when f ? 'rounds' then nullif(f -> 'rounds', 'null') else t.rounds end,
        visibility = case when f ? 'see' and t.group_id is null then f ->> 'see' else t.visibility end
      where t.id = p_list.id;
    end if;

  elsif p_kind = 'item' then
    if f ? 'gone' then
      delete from public.items i where i.collection_id = p_list.collection_id and i.id = p_id;
      return true;
    end if;
    select i.* into before from public.items i where i.collection_id = p_list.collection_id and i.id = p_id;
    update public.items i set
      title = case when f ? 'title' then f ->> 'title' else i.title end,
      subtitle = case when f ? 'sub' then f ->> 'sub' else i.subtitle end,
      section = case when f ? 'group' then f ->> 'group' else i.section end,
      tags = case when not f ? 'tags' then i.tags
        when jsonb_typeof(f -> 'tags') = 'array' then array(select jsonb_array_elements_text(f -> 'tags')) else '{}' end,
      facts = case when f ? 'facts' then coalesce(nullif(f -> 'facts', 'null'), '{}') else i.facts end,
      details = case when f ? 'details' then nullif(f -> 'details', 'null') else i.details end,
      lat = case when f ? 'at' then (f -> 'at' ->> 0)::double precision else i.lat end,
      lng = case when f ? 'at' then (f -> 'at' ->> 1)::double precision else i.lng end
    where i.collection_id = p_list.collection_id and i.id = p_id;
    if f ?| array['title', 'sub', 'facts'] then perform private.sync_facts_right(before, f, p_change); end if;

  elsif p_kind = 'entry' then
    if f ?| array['done', 'due', 'short'] then
      day := (f ->> 'done')::timestamptz;
      -- A device whose clock is wrong. The tick is what matters.
      if day > now() + interval '1 day' then day := now(); end if;
      insert into public.entries (tracker_id, item_id) values (p_list.id, p_id) on conflict do nothing;
      update public.entries e set
        status = case when not f ? 'done' then e.status when day is null then 'todo' else 'done' end,
        done_at = case when f ? 'done' then day else e.done_at end,
        due_on = case when f ? 'due' then (f -> 'due' ->> 'on')::date else e.due_on end,
        due_at = case when f ? 'due' then (f -> 'due' ->> 'at')::time else e.due_at end,
        shortlisted = case when f ? 'short' then (f ->> 'short')::boolean else e.shortlisted end
      where e.tracker_id = p_list.id and e.item_id = p_id;
    end if;

  elsif p_kind = 'note' then
    f := f -> 'note';
    perform private.sync_copies(p_list, p_me, p_id, f ->> 't');
    if f ->> 't' is null then
      delete from public.entry_notes n where n.tracker_id = p_list.id and n.item_id = p_id and n.author_id = p_me;
    else
      insert into public.entry_notes (tracker_id, item_id, author_id, body, held, copied)
      values (p_list.id, p_id, p_me, f ->> 't', f ->> 'h', coalesce((f ->> 'c')::boolean, false))
      on conflict (tracker_id, item_id, author_id) do update
        set body = excluded.body, held = excluded.held, copied = excluded.copied;
    end if;

  elsif p_kind = 'visit' then
    if f ? 'gone' then
      delete from public.entry_visits v
      where v.tracker_id = p_list.id and v.item_id = item and v.author_id = p_me and v.id = split_part(p_id, '/', 2);
      -- One that never got here is gone all the same.
      update private.sync_things t set gone = p_stamp
      where t.tracker_id = p_list.id and t.person = p_me and t.kind = 'visit' and t.id = p_id and t.gone is null;
    else
      if f ? 'new' then
        insert into public.entry_visits (tracker_id, item_id, author_id, id, visited_at, body)
        values (p_list.id, item, p_me, split_part(p_id, '/', 2), (p_change ->> 'at')::timestamptz, p_change ->> 'note')
        on conflict do nothing;
      end if;
      update public.entry_visits v set
        visited_at = case when f ? 'at' then (f ->> 'at')::timestamptz else v.visited_at end,
        body = case when f ? 'note' then f ->> 'note' else v.body end
      where v.tracker_id = p_list.id and v.item_id = item and v.author_id = p_me and v.id = split_part(p_id, '/', 2);
    end if;

  else
    if p_kind = 'me' and f ? 'look' then
      if f -> 'look' = 'null' then
        delete from public.look_back_choices b where b.user_id = p_me and b.tracker_id = p_list.id;
      else
        insert into public.look_back_choices (user_id, tracker_id, look_back) values (p_me, p_list.id, (f ->> 'look')::boolean)
        on conflict (user_id, tracker_id) do update set look_back = excluded.look_back;
      end if;
    end if;
    kept := (select jsonb_object_agg(x.key, x.value) from jsonb_each(f) x
      where x.key = any (case when p_kind = 'me' then array['arch', 'pin', 'about']
        else array['ex', 'mine', 'at', 'pics', 'offered', 'boxd', 'cp', 'pic'] end));
    if kept is not null then
      size := -coalesce((select octet_length(o.data::text) from private.sync_own o
        where o.user_id = p_me and o.tracker_id = p_list.id and o.id = p_id), 0);
      insert into private.sync_own as o (user_id, tracker_id, id, data)
      values (p_me, p_list.id, p_id, jsonb_strip_nulls(kept))
      on conflict (user_id, tracker_id, id) do update set data = jsonb_strip_nulls(o.data || kept)
      returning size + octet_length(o.data::text) into size;
      -- Making it smaller is never refused.
      if size > 0 and (tally[3] + size > private.cap('own_bytes') or tally[4] + size > private.cap('own_bytes_each')) then
        raise exception 'too_much_kept';
      end if;
      tally[3] := tally[3] + size;
      tally[4] := tally[4] + size;
      perform set_config('sync.tally', tally::text, true);
      -- One that is no longer done has its place among what is still to do.
      if f ? 'ex' then perform private.sync_mark(p_list.id, private.sync_all(), 'order', ''); end if;
      -- Theirs now, and rated as theirs or not at all.
      if f -> 'ex' = 'false' then
        update private.sync_own o set data = o.data - 'exr' where o.user_id = p_me and o.tracker_id = p_list.id and o.id = p_id;
        perform private.sync_mark(p_list.id, p_me, 'bands', '');
      end if;
    end if;
  end if;
  return true;
end;
$$;

-- The order things are to be done in, and how they are rated: all the moves of one call together.
create function private.sync_move(p_list public.trackers, p_me uuid, p_moves jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  one jsonb;
  taken jsonb := '[]';
  rated jsonb := '[]';
  the_band text;
begin
  for one in select m from jsonb_array_elements(p_moves) m where m ->> 'k' = 'entry' loop
    if exists (select 1 from public.items i where i.collection_id = p_list.collection_id and i.id = one ->> 'i')
      and private.sync_later(p_list.id, private.sync_all(), 'entry', one ->> 'i', (one ->> 's')::double precision, '{"pos":1}') ? 'pos' then
      perform private.sync_mark(p_list.id, private.sync_all(), 'entry', one ->> 'i', '{pos}', (one ->> 's')::double precision);
      taken := taken || jsonb_build_object('i', one -> 'i', 'a', one -> 'f' -> 'pos' -> 'a');
    end if;
  end loop;
  -- Asked for even if nothing came of it: the device had it otherwise.
  if jsonb_path_exists(p_moves, '$[*] ? (@.k == "entry")') then
    perform private.sync_mark(p_list.id, private.sync_all(), 'order', '');
  end if;
  if taken <> '[]' then
    insert into public.entries (tracker_id, item_id, queue_position)
    select p_list.id, p.id, p.place from private.sync_order(p_list.id) o, private.sync_placed(o.ids, o.ranks, taken) p
    on conflict (tracker_id, item_id) do update set queue_position = excluded.queue_position;
  end if;

  for one in select m from jsonb_array_elements(p_moves) m where m ->> 'k' = 'rated' loop
    if private.sync_later(p_list.id, p_me, 'rated', one ->> 'i', (one ->> 's')::double precision, '{"rated":1}') ? 'rated' then
      perform private.sync_mark(p_list.id, p_me, 'rated', one ->> 'i',
        case when (one ->> 's')::double precision < 0 then '{}' else '{rated}' end::text[], (one ->> 's')::double precision);
      rated := rated || jsonb_build_object('i', one -> 'i', 'r', nullif(one -> 'f' -> 'rated', 'null'));
    end if;
  end loop;
  if not jsonb_path_exists(p_moves, '$[*] ? (@.k == "rated")') then return; end if;
  perform private.sync_mark(p_list.id, p_me, 'bands', '');
  if rated = '[]' then return; end if;

  -- Out of whichever band each was in, and then into the one it is in now.
  update public.entries e set sentiment = null, rating_position = null
  from jsonb_array_elements(rated) x where p_list.owner_id is not null and e.tracker_id = p_list.id and e.item_id = x ->> 'i';
  delete from public.group_ratings r using jsonb_array_elements(rated) x
  where r.tracker_id = p_list.id and r.user_id = p_me and r.item_id = x ->> 'i';
  update private.sync_own o set data = o.data - 'exr' from jsonb_array_elements(rated) x
  where o.tracker_id = p_list.id and o.user_id = p_me and o.id = x ->> 'i';

  foreach the_band in array array['loved', 'liked', 'meh'] loop
    for one in
      select jsonb_build_object('i', p.id, 'p', p.place, 'r', (select x -> 'r' from jsonb_array_elements(rated) x where x ->> 'i' = p.id limit 1))
      from private.sync_placed(
        (select array_agg(r.item_id order by r.place, r.item_id) from private.sync_ratings(p_list.id, p_me) r where r.band = the_band),
        (select array_agg(r.place order by r.place, r.item_id) from private.sync_ratings(p_list.id, p_me) r where r.band = the_band),
        coalesce((select jsonb_agg(jsonb_build_object('i', x -> 'i', 'a', x -> 'r' -> 'a') order by n)
          from jsonb_array_elements(rated) with ordinality y (x, n) where x -> 'r' ->> 's' = the_band), '[]')) p
    loop
      if exists (select 1 from private.sync_own o
        where o.tracker_id = p_list.id and o.user_id = p_me and o.id = one ->> 'i' and o.data -> 'ex' = 'true') then
        update private.sync_own o set data = o.data || jsonb_build_object('exr', jsonb_build_object('s', the_band, 'p', one -> 'p'))
        where o.tracker_id = p_list.id and o.user_id = p_me and o.id = one ->> 'i';
      elsif p_list.owner_id is not null then
        update public.entries e set sentiment = the_band, rating_position = (one ->> 'p')::double precision,
          rating_held = case when one -> 'r' = 'null' then e.rating_held else one -> 'r' ->> 'h' end,
          rating_copied = case when one -> 'r' = 'null' then e.rating_copied else coalesce((one -> 'r' ->> 'c')::boolean, false) end
        where e.tracker_id = p_list.id and e.item_id = one ->> 'i' and e.status = 'done';
      else
        insert into public.group_ratings as g (user_id, tracker_id, item_id, sentiment, rating_position, held, copied)
        select p_me, p_list.id, e.item_id, the_band, (one ->> 'p')::double precision, one -> 'r' ->> 'h', coalesce((one -> 'r' ->> 'c')::boolean, false)
        from public.entries e where e.tracker_id = p_list.id and e.item_id = one ->> 'i' and e.status = 'done'
        on conflict (user_id, tracker_id, item_id) do update set sentiment = excluded.sentiment, rating_position = excluded.rating_position,
          held = case when one -> 'r' = 'null' then g.held else excluded.held end,
          copied = case when one -> 'r' = 'null' then g.copied else excluded.copied end;
      end if;
    end loop;
  end loop;
end;
$$;

-- Giving back what is new ----------------------------------------------------------------------

create function private.sync_iso(p_at timestamptz) returns text
language sql immutable set search_path = '' as $$
  select to_char(p_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
$$;

-- What has changed on a list since `p_since`, for one person: what is the list's, and what is
-- theirs. `p_known` are things that this person has just put there, exactly as they sent them.
create function private.sync_since(p_tracker uuid, p_me uuid, p_since bigint, p_known text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with new as materialized (
    select s.* from private.sync_things s
    where s.tracker_id = p_tracker and s.person in (private.sync_all(), p_me) and s.version > p_since
  ), list as (
    select t.*, c.title, c.kind, c.form_id, c.ranked, c.wording_done, c.wording_todo, c.wording_noun, c.ready_made_id
    from public.trackers t join public.collections c on c.id = t.collection_id where t.id = p_tracker
  )
  select jsonb_strip_nulls(jsonb_build_object(
    'e', (select jsonb_object_agg(n.id, jsonb_build_object(
        'd', private.sync_iso(e.done_at), 'by', case when e.done_by = p_me then 1 end, 'via', e.via_group,
        'on', e.due_on, 'at', to_char(e.due_at, 'HH24:MI'), 's', case when e.shortlisted then 1 end,
        -- Whose doing it is goes with the tick: a device cannot tell from what it had, if it missed one in between.
        'm', case when o.data -> 'mine' = 'true' then 1 end, 'th', o.data ->> 'theirs'))
      from new n left join public.entries e on e.tracker_id = p_tracker and e.item_id = n.id
      left join private.sync_own o on o.tracker_id = p_tracker and o.user_id = p_me and o.id = n.id where n.kind = 'entry')
  )) || jsonb_strip_nulls(jsonb_build_object(
    'n', (select jsonb_object_agg(n.id, case when w.body is null then '0'::jsonb
        else jsonb_build_object('t', w.body, 'h', w.held, 'c', case when w.copied then true end) end)
      from new n left join public.entry_notes w on w.tracker_id = p_tracker and w.item_id = n.id and w.author_id = p_me where n.kind = 'note'),
    'v', (select jsonb_object_agg(n.id, case when v.id is null then '0'::jsonb else jsonb_build_object('at', private.sync_iso(v.visited_at), 'note', v.body) end)
      from new n left join public.entry_visits v on v.tracker_id = p_tracker and v.author_id = p_me and v.item_id || '/' || v.id = n.id
        and v.item_id = split_part(n.id, '/', 1) where n.kind = 'visit'),
    'o', (select jsonb_object_agg(n.id, coalesce(o.data - 'exr', '{}'))
      from new n left join private.sync_own o on o.tracker_id = p_tracker and o.user_id = p_me and o.id = n.id where n.kind = 'own'),
    'q', (select to_jsonb(o.ids) from private.sync_order(p_tracker) o
      where exists (select 1 from new n where n.kind in ('order', 'set'))),
    'a', (select jsonb_agg(i.id order by i.sort_order, i.id) from public.items i, list l
      where i.collection_id = l.collection_id and exists (select 1 from new n where n.kind = 'set')),
    'b', (select jsonb_build_object(
        'loved', coalesce(jsonb_agg(r.item_id order by r.place, r.item_id) filter (where r.band = 'loved'), '[]'),
        'liked', coalesce(jsonb_agg(r.item_id order by r.place, r.item_id) filter (where r.band = 'liked'), '[]'),
        'meh', coalesce(jsonb_agg(r.item_id order by r.place, r.item_id) filter (where r.band = 'meh'), '[]'),
        'h', jsonb_object_agg(r.item_id, r.held) filter (where r.held is not null),
        'c', jsonb_agg(r.item_id) filter (where r.copied))
      from private.sync_ratings(p_tracker, p_me) r having exists (select 1 from new n where n.kind = 'bands')),
    'x', (select jsonb_agg(n.id) from new n where n.kind = 'item' and n.gone is not null),
    'i', (select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'sub', i.subtitle, 'group', i.section,
        'tags', case when i.tags <> '{}' then to_jsonb(i.tags) end, 'facts', case when i.facts <> '{}' then i.facts end,
        'details', i.details, 'at', case when i.lat is not null then jsonb_build_array(i.lat, i.lng) end,
        'c', case when i.is_custom then 1 end,
        -- Only on the app's own lists: what the person changed, as against what came with it.
        'ed', case when l.ready_made_id is not null and n.stamps <> '{}' then (select jsonb_agg(k) from jsonb_object_keys(n.stamps) k) end))
      from new n join list l on true join public.items i on i.collection_id = l.collection_id and i.id = n.id
      where n.kind = 'item' and n.id <> all (p_known))
  )) || coalesce((
    -- Here a null means that there is none, and is sent.
    select jsonb_build_object('l', jsonb_build_object('title', l.title, 'kind', l.kind, 'form', l.form_id, 'ranked', l.ranked,
      'words', jsonb_build_object('done', l.wording_done, 'todo', l.wording_todo, 'noun', l.wording_noun),
      'target', case when l.target_on is not null then jsonb_build_object('finishBy', l.target_on, 'setOn', l.target_set_on) end,
      'rounds', l.rounds, 'see', l.visibility))
    from list l where exists (select 1 from new n where n.kind = 'list')
  ), '{}') || coalesce((
    select jsonb_build_object('m', coalesce((select o.data from private.sync_own o where o.tracker_id = p_tracker and o.user_id = p_me and o.id = ''), '{}')
      || jsonb_build_object('look', (select b.look_back from public.look_back_choices b where b.tracker_id = p_tracker and b.user_id = p_me)))
    where exists (select 1 from new n where n.kind = 'me')
  ), '{}');
$$;

-- What the app calls -------------------------------------------------------------------------------

-- Send what was changed on one list, and have what is new on it. Sending the same thing twice
-- is the same as sending it once. A change that cannot be made is in 'no', with the reason,
-- and does not hold up the others.
create function private.sync_list(p_tracker uuid, p_since bigint, p_changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  list public.trackers%rowtype;
  since bigint := greatest(coalesce(p_since, 0), 0);
  reached bigint;
  clock double precision := private.sync_now();
  changes jsonb := '[]';
  fresh jsonb;
  known text[] := '{}';
  no jsonb := '[]';
  c jsonb;
  s double precision;
begin
  -- Three devices of one person, each sending as fast as it does and asking every 20 seconds, come to
  -- less than half of this. It is counted at the end, so that they do not wait for each other.
  perform private.rate_left(me, 'sync_list', 3000, interval '10 minutes');
  select t.* into list from public.trackers t
  where t.id = p_tracker and (t.owner_id = me or t.group_id in (select private.my_group_ids()));
  if not found then
    perform private.rate_often(me, 'sync_list', 3000, interval '10 minutes');
    return jsonb_build_object('off', true, 'now', clock);
  end if;

  if jsonb_typeof(p_changes) = 'array' and p_changes <> '[]' then
    if jsonb_array_length(p_changes) > 1000 or octet_length(p_changes::text) > 3000000 then raise exception 'too_much_at_once'; end if;
    perform set_config('sync.taking', 'on', true);
    -- Whoever else is changing this list waits here.
    perform private.sync_bump(p_tracker);
    -- A stamp is never later than now, however wrong the clock it came from.
    select jsonb_agg(x || jsonb_build_object('s', greatest(least(coalesce((x ->> 's')::double precision, 0), clock), -clock)) order by n) into changes
    from jsonb_array_elements(p_changes) with ordinality y (x, n);
    if jsonb_path_exists(changes, '$[*] ? (@.k == "own" || @.k == "note" || @.k == "visit" || @.k == "me")') then
      perform set_config('sync.tally', private.sync_tally(p_tracker, me)::text, true);
    end if;

    fresh := (select jsonb_agg(x) from jsonb_array_elements(changes) x where x ->> 'k' = 'item' and x -> 'f' ? 'new');
    if fresh is not null then
      begin
        known := private.sync_add_items(p_tracker, list.collection_id, me, fresh);
      exception when others then
        if sqlstate !~ '^(P0|22|23)' then raise; end if;
        -- Something is wrong with one of them. One at a time, then, to find out which.
        for c in select x from jsonb_array_elements(fresh) x loop
          begin
            known := known || private.sync_add_items(p_tracker, list.collection_id, me, jsonb_build_array(c));
          exception when others then
            if sqlstate !~ '^(P0|22|23)' then raise; end if;
            no := no || jsonb_build_object('k', 'item', 'i', c -> 'i', 'why', case when sqlstate = 'P0001' then sqlerrm else 'not_valid' end);
          end;
        end loop;
      end;
    end if;

    for c in select x from jsonb_array_elements(changes) x loop
      s := (c ->> 's')::double precision;
      if c ->> 'i' = any (known) and c ->> 'k' = 'item' then
        if c -> 'f' ? 'new' then continue; end if;
        -- Changed again since it was added, perhaps not to what the device has.
        known := array_remove(known, c ->> 'i');
      end if;
      if c ->> 'k' = 'rated' or (c ->> 'k' = 'entry' and c -> 'f' ? 'pos') then
        -- These are done together, below. One for a thing that never got here is to be sent again, after the thing.
        if not exists (select 1 from public.items i where i.collection_id = list.collection_id and i.id = c ->> 'i') and not exists (
          select 1 from private.sync_things t where t.tracker_id = p_tracker and t.person = private.sync_all() and t.kind = 'item' and t.id = c ->> 'i' and t.gone is not null)
        then no := no || jsonb_build_object('k', c -> 'k', 'i', c -> 'i', 'f', (select jsonb_agg(x) from jsonb_object_keys(c -> 'f') x), 'why', 'no_item'); end if;
        continue;
      end if;
      -- The thing itself was refused, and the device is told so. Whatever else was said of it is refused by name below: nothing is passed over in silence.
      if c ->> 'k' = 'item' and c -> 'f' ? 'new' and no @> jsonb_build_array(jsonb_build_object('k', 'item', 'i', c -> 'i')) then continue; end if;
      if coalesce(c ->> 'k', '') not in ('list', 'me', 'item', 'entry', 'own', 'note', 'visit') or jsonb_typeof(c -> 'f') is distinct from 'object' then
        no := no || jsonb_build_object('k', c -> 'k', 'i', c -> 'i', 'why', 'not_valid');
        continue;
      end if;
      begin
        if not private.sync_take(list, me, c ->> 'k', coalesce(c ->> 'i', ''), s, c -> 'f') then
          -- Something later is there, and the device is to be told of it again.
          update private.sync_things t set version = private.sync_bump(p_tracker)
          where t.tracker_id = p_tracker and t.person in (private.sync_all(), me)
            and ((t.kind = c ->> 'k' and t.id = coalesce(c ->> 'i', '')) or (t.kind = 'item' and t.id = split_part(c ->> 'i', '/', 1)));
        end if;
      exception when others then
        if sqlstate !~ '^(P0|22|23)' then raise; end if;
        no := no || jsonb_build_object('k', c -> 'k', 'i', c -> 'i', 'f', (select jsonb_agg(x) from jsonb_object_keys(c -> 'f') x),
          'why', case when sqlstate = 'P0001' then sqlerrm else 'not_valid' end);
      end;
    end loop;
    perform set_config('sync.stamp', '', true);
    -- Now that everything is there: done, or with something of theirs on it, it is no example,
    -- whatever a device says that had not heard of that.
    perform private.sync_no_example(p_tracker, me, o.id) from private.sync_own o
    where o.tracker_id = p_tracker and o.user_id = me and o.data -> 'ex' = 'true'
      and o.id in (select x ->> 'i' from jsonb_array_elements(changes) x where x ->> 'k' in ('own', 'entry', 'note', 'visit'))
      and (jsonb_typeof(o.data -> 'pics') = 'array'
        or exists (select 1 from public.entries e where e.tracker_id = p_tracker and e.item_id = o.id and e.status = 'done')
        or exists (select 1 from public.entry_notes n where n.tracker_id = p_tracker and n.item_id = o.id and n.author_id = me)
        or exists (select 1 from public.entry_visits v where v.tracker_id = p_tracker and v.item_id = o.id and v.author_id = me));
    fresh := (select jsonb_agg(x order by n) from jsonb_array_elements(changes) with ordinality y (x, n)
      where (x ->> 'k' = 'rated' or (x ->> 'k' = 'entry' and x -> 'f' ? 'pos'))
        and exists (select 1 from public.items i where i.collection_id = list.collection_id and i.id = x ->> 'i'));
    if fresh is not null then perform private.sync_move(list, me, fresh); end if;
    perform set_config('sync.taking', '', true);
    select t.* into list from public.trackers t where t.id = p_tracker;
  end if;

  select h.version into reached from private.sync_heads h where h.tracker_id = p_tracker;
  reached := coalesce(reached, 0);
  -- A number from before this database was put back from a copy means nothing here.
  if since > reached then since := 0; end if;
  if since = 0 then known := '{}'; end if;
  perform private.rate_often(me, 'sync_list', 3000, interval '10 minutes');
  return private.sync_since(p_tracker, me, since, known)
    || jsonb_build_object('to', reached, 'full', since = 0, 'no', no, 'now', private.sync_now());
end;
$$;

-- Which lists there are, and which of them have changed since the device last had them.
-- The first part is only sent when it is not what the device has already (`p_seen`).
create function private.sync_look(p_seen text, p_have jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  shelf jsonb;
  seen text;
begin
  perform private.rate_often(me, 'sync_look', 3000, interval '10 minutes');
  -- A group's list that is not theirs any more. One of their own that is gone keeps its row.
  delete from private.sync_shelf s where s.user_id = me and s.of_group
    and (s.tracker_id is null or not exists (
      select 1 from public.trackers t where t.id = s.tracker_id and t.group_id in (select private.my_group_ids())));
  perform private.sync_name(me, t.id) from public.trackers t
  where (t.owner_id = me or t.group_id in (select private.my_group_ids()))
    and not exists (select 1 from private.sync_shelf s where s.user_id = me and s.tracker_id = t.id);

  shelf := jsonb_build_object(
    'lists', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', s.app_id, 't', t.id, 'g', t.group_id, 'k', s.kept_from, 'm', c.ready_made_id,
        'o', c.origin_id, 'first', case when c.origin_id = c.id then true end,
        'j', private.sync_iso(m.joined_at), 'l', case when t.group_id is not null then private.linked_list(me, t.id) end,
        'apart', case when exists (select 1 from public.group_list_links l
          where l.user_id = me and l.group_tracker_id = t.id and l.personal_tracker_id is null) then true end)) order by s.app_id)
      from private.sync_shelf s
      join public.trackers t on t.id = s.tracker_id
      join public.collections c on c.id = t.collection_id
      left join public.group_members m on m.group_id = t.group_id and m.user_id = me
      where s.user_id = me), '[]'),
    'gone', coalesce((select jsonb_object_agg(s.app_id, coalesce(s.gone, 0)) from private.sync_shelf s where s.user_id = me and s.tracker_id is null), '{}'),
    'home', (select jsonb_build_object('s', h.stamp, 'ids', h.app_ids) from private.sync_homes h where h.user_id = me));
  seen := md5(shelf::text);
  return jsonb_build_object('now', private.sync_now(), 'seen', seen,
    'new', coalesce((select jsonb_agg(s.tracker_id) from private.sync_shelf s
      where s.user_id = me and s.tracker_id is not null and exists (
        select 1 from private.sync_things x
        where x.tracker_id = s.tracker_id and x.person in (private.sync_all(), me)
          and x.version > coalesce((p_have ->> s.tracker_id::text)::bigint, 0))), '[]'),
    -- Lists whose number the device has is higher than any: see sync_list.
    'odd', coalesce((select jsonb_agg(h.tracker_id) from private.sync_heads h
      join private.sync_shelf s on s.user_id = me and s.tracker_id = h.tracker_id
      where (p_have ->> h.tracker_id::text)::bigint > h.version), '[]'))
    || case when seen is distinct from p_seen then jsonb_build_object('shelf', shelf) else '{}' end;
end;
$$;

-- A list of one's own that began on a device. Asked for twice, it is made once; and one that
-- was deleted since is not made again.
create function private.sync_make_list(p_id text, p_stamp double precision, p_list jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  was private.sync_shelf%rowtype;
  the_collection uuid;
  the_list uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text || 'shelf', 0));
  select s.* into was from private.sync_shelf s where s.user_id = me and s.app_id = p_id;
  if was.tracker_id is not null then return jsonb_build_object('t', was.tracker_id); end if;
  if was.app_id is not null and coalesce(was.gone, 0) >= coalesce(p_stamp, 0) then return jsonb_build_object('gone', true); end if;
  perform private.rate_limit(me, 'sync_make_list', 400, interval '1 hour');
  insert into public.collections (title, kind, form_id, ranked, wording_done, wording_todo, wording_noun, ready_made_id)
  values (p_list ->> 'title', p_list ->> 'kind', p_list ->> 'form', coalesce((p_list ->> 'ranked')::boolean, false),
    p_list -> 'words' ->> 'done', p_list -> 'words' ->> 'todo', p_list -> 'words' ->> 'noun', p_list ->> 'made')
  returning id into the_collection;
  insert into private.sync_shelf (user_id, app_id) values (me, p_id)
  on conflict (user_id, app_id) do update set gone = null, of_group = false, kept_from = null;
  -- Nobody else sees it until who may is said, which comes last.
  insert into public.trackers (collection_id, owner_id, visibility) values (the_collection, me, 'private') returning id into the_list;
  update private.sync_shelf s set tracker_id = the_list where s.user_id = me and s.app_id = p_id;
  return jsonb_build_object('t', the_list, 'made', true);
end;
$$;

-- Delete a list of one's own, and remember that it was.
create function private.sync_drop_list(p_id text, p_stamp double precision) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  the_list uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text || 'shelf', 0));
  select s.tracker_id into the_list from private.sync_shelf s where s.user_id = me and s.app_id = p_id;
  if exists (select 1 from public.trackers t where t.id = the_list and t.owner_id is distinct from me) then
    raise exception 'list_not_found';
  end if;
  -- Something was done on it on another device after it was deleted on this one, so it stays.
  if exists (
    select 1 from private.sync_things t, jsonb_each_text(t.stamps) x where t.tracker_id = the_list and x.value::double precision > p_stamp
  ) then return; end if;
  if the_list is null and (select count(*) from private.sync_shelf s where s.user_id = me and s.tracker_id is null) >= 5000 then return; end if;
  insert into private.sync_shelf as s (user_id, app_id, gone) values (me, p_id, least(p_stamp, private.sync_now()))
  on conflict (user_id, app_id) do update set gone = greatest(coalesce(s.gone, 0), excluded.gone);
  delete from public.trackers t where t.id = the_list and t.owner_id = me;
end;
$$;

create function private.sync_home(p_stamp double precision, p_ids jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if jsonb_typeof(p_ids) is distinct from 'array' or jsonb_path_exists(p_ids, '$[*] ? (@.type() != "string")') then
    raise exception 'not_valid';
  end if;
  insert into private.sync_homes as h (user_id, app_ids, stamp) values (me, p_ids, least(p_stamp, private.sync_now()))
  on conflict (user_id) do update set app_ids = excluded.app_ids, stamp = excluded.stamp where excluded.stamp > h.stamp;
end;
$$;

create function public.sync_look(p_seen text, p_have jsonb) returns jsonb
language sql set search_path = '' as $$ select private.sync_look(p_seen, p_have) $$;
create function public.sync_list(p_tracker uuid, p_since bigint, p_changes jsonb) returns jsonb
language sql set search_path = '' as $$ select private.sync_list(p_tracker, p_since, p_changes) $$;
create function public.sync_make_list(p_id text, p_stamp double precision, p_list jsonb) returns jsonb
language sql set search_path = '' as $$ select private.sync_make_list(p_id, p_stamp, p_list) $$;
create function public.sync_drop_list(p_id text, p_stamp double precision) returns void
language sql set search_path = '' as $$ select private.sync_drop_list(p_id, p_stamp) $$;
create function public.sync_home(p_stamp double precision, p_ids jsonb) returns void
language sql set search_path = '' as $$ select private.sync_home(p_stamp, p_ids) $$;

-- The export of 0016, and what is new here.
alter function private.export_my_data() rename to export_without_devices;
create function private.export_my_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  return private.export_without_devices() || jsonb_build_object(
    'what_my_devices_keep_about_my_lists', coalesce((
      select jsonb_agg(jsonb_build_object('tracker_id', o.tracker_id, 'item_id', o.id, 'kept', o.data) order by o.tracker_id, o.id)
      from private.sync_own o where o.user_id = me), '[]'),
    'names_of_my_lists_on_my_devices', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.app_id, 'tracker_id', s.tracker_id, 'deleted_at', s.gone) order by s.app_id)
      from private.sync_shelf s where s.user_id = me), '[]'),
    'how_often_i_asked_lately', coalesce((
      select jsonb_agg(to_jsonb(c) - 'user_id' order by c.action) from private.rate_counts c where c.user_id = me), '[]'),
    'order_of_my_lists', (select to_jsonb(h) - 'user_id' from private.sync_homes h where h.user_id = me));
end;
$$;

revoke execute on function
  private.sync_all(), private.sync_now(), private.sync_stamp(), private.sync_bump(uuid),
  private.sync_mark(uuid, uuid, text, text, text[], double precision), private.sync_taking(),
  private.entries_a_late_tick(), private.sync_saw_entry(), private.sync_saw_item(), private.sync_saw_note(),
  private.sync_saw_visit(), private.sync_saw_rating(), private.sync_saw_look_back(), private.sync_saw_list(),
  private.sync_left(), private.sync_account_gone(), private.copy_words(uuid, uuid, uuid), private.copy_words_itself(uuid, uuid, uuid),
  private.copy_group_list(uuid, uuid, text), private.copy_group_list_itself(uuid, uuid, text),
  private.sync_name(uuid, uuid, uuid), private.sync_placed(text[], double precision[], jsonb), private.sync_order(uuid),
  private.sync_said(uuid, uuid, text, text, text), private.keep_from_thing(uuid, uuid, uuid, text),
  private.sync_tally(uuid, uuid), private.sync_things_room(uuid), private.sync_items_added(), private.sync_fields(text),
  private.sync_ratings(uuid, uuid), private.sync_later(uuid, uuid, text, text, double precision, jsonb),
  private.sync_add_items(uuid, uuid, uuid, jsonb),
  private.sync_take(public.trackers, uuid, text, text, double precision, jsonb),
  private.sync_move(public.trackers, uuid, jsonb), private.sync_iso(timestamptz), private.sync_since(uuid, uuid, bigint, text[]),
  private.sync_list(uuid, bigint, jsonb), private.sync_look(text, jsonb), private.sync_make_list(text, double precision, jsonb),
  private.sync_drop_list(text, double precision), private.sync_home(double precision, jsonb),
  private.export_my_data(), private.export_without_devices(),
  public.sync_list(uuid, bigint, jsonb), public.sync_look(text, jsonb), public.sync_make_list(text, double precision, jsonb),
  public.sync_drop_list(text, double precision), public.sync_home(double precision, jsonb)
from public, anon, authenticated;
grant execute on function
  private.sync_list(uuid, bigint, jsonb), private.sync_look(text, jsonb), private.sync_make_list(text, double precision, jsonb),
  private.sync_drop_list(text, double precision), private.sync_home(double precision, jsonb), private.export_my_data(),
  public.sync_list(uuid, bigint, jsonb), public.sync_look(text, jsonb), public.sync_make_list(text, double precision, jsonb),
  public.sync_drop_list(text, double precision), public.sync_home(double precision, jsonb)
to authenticated;
