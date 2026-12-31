-- 0012 What the security review of 30 December 2026 found. The numbers are those of
-- docs/security-review-2026-12-30.md. Functions made again here are those of the
-- migration named, with the change described and nothing else.

-- The most one account or one list may hold (3) ----------------------------------
--
-- All in one place. The same numbers are in src/core/social/caps.ts, and a test
-- (supabase/tests/security-review.dbtest.ts) fails if the two part company. Each is
-- far above what the app writes: they are there so that one account cannot fill
-- the database for everyone. Lengths of single fields are on their tables.
create function private.cap(p_what text) returns integer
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
  end;
$$;

alter table public.items
  add constraint items_details_size check (octet_length(details::text) <= private.cap('details_bytes')),
  add constraint items_facts_size check (octet_length(facts::text) <= private.cap('facts_bytes'));

-- What is on the list, which everybody it belongs to can see and take off, with what
-- one of them wrote about it. Only the writer can see or delete a note or a visit, so
-- those never count for anybody else: one member of a group, there or gone, cannot
-- fill a list for the rest.
create function private.list_text_bytes(p_collection uuid, p_author uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce((
      select sum(octet_length(i.title) + coalesce(octet_length(i.subtitle), 0)
        + coalesce(octet_length(i.section), 0) + octet_length(array_to_string(i.tags, ''))
        + octet_length(i.facts::text) + coalesce(octet_length(i.details::text), 0))
      from public.items i where i.collection_id = p_collection), 0)
    + coalesce((select sum(octet_length(n.body)) from public.entry_notes n
      where n.collection_id = p_collection and n.author_id = p_author), 0)
    -- A visit may be a day and nothing more, so each counts for something.
    + coalesce((select sum(100 + coalesce(octet_length(v.body), 0)) from public.entry_visits v
      where v.collection_id = p_collection and v.author_id = p_author), 0);
$$;

create function private.limit_list_text() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  list uuid;
begin
  for list in select distinct c.collection_id from changed c order by 1 loop
    -- One at a time for each list, so that two at once cannot both slip under.
    perform pg_advisory_xact_lock(hashtextextended(list::text || 'list_text', 0));
    if private.list_text_bytes(list, auth.uid()) > private.cap('list_bytes') then
      raise exception 'list_too_big';
    end if;
  end loop;
  return null;
end;
$$;
create trigger items_text_added after insert on public.items
  referencing new table as changed for each statement execute function private.limit_list_text();
create trigger items_text_changed after update on public.items
  referencing new table as changed for each statement execute function private.limit_list_text();
create trigger entry_notes_text_added after insert on public.entry_notes
  referencing new table as changed for each statement execute function private.limit_list_text();
create trigger entry_notes_text_changed after update on public.entry_notes
  referencing new table as changed for each statement execute function private.limit_list_text();
create trigger entry_visits_text_added after insert on public.entry_visits
  referencing new table as changed for each statement execute function private.limit_list_text();
create trigger entry_visits_text_changed after update on public.entry_visits
  referencing new table as changed for each statement execute function private.limit_list_text();

-- Who put a list into a group. It counts for them for as long as it is there, whoever
-- runs the group and whether or not they are still in it: handing a group over or
-- leaving it moves no count, and nobody is charged for a list somebody else made.
alter table public.trackers
  add column added_by uuid references public.profiles (id) on delete set null,
  add constraint trackers_added_by_group check (added_by is null or group_id is not null);
create index trackers_added_by_idx on public.trackers (added_by);

-- Runs before a list is put in, whichever function is doing it. Lists in groups are
-- counted apart from a person's own.
create function private.limit_lists() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  whose uuid;
  for_group boolean := false;
begin
  if tg_table_name = 'trackers' then
    for_group := new.group_id is not null;
    if for_group then new.added_by := auth.uid(); end if;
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
create trigger trackers_limit before insert on public.trackers
  for each row execute function private.limit_lists();
create trigger collections_limit before insert on public.collections
  for each row when (new.author_id is not null) execute function private.limit_lists();

-- An item stays on its list (7) ---------------------------------------------------
--
-- The key columns stay updatable for the "upsert" of the Supabase client, as those
-- of entries do (0005). Moving items was a way past the limit on how many.
create function private.items_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'item_cannot_move';
end;
$$;
create trigger items_guard before update on public.items
  for each row when (new.collection_id <> old.collection_id or new.id <> old.id)
  execute function private.items_guard();

-- What somebody else sees of a list (1, 8, 11) --------------------------------------
--
-- Row-level security hides rows, not columns, and a list's row says when it is to be
-- finished and what was left last time; a ticked entry still has its due date and
-- its place in the queue. So nobody but the people whose list it is reads trackers
-- or entries at all. A viewer asks shared_lists, shared_progress and shared_items,
-- which hand over named columns: a column added later is private until put there.

-- Finished signing up, and so has said they are 16 or over.
create function private.has_signed_up() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid());
$$;

-- May I look at this list? The one place that decides it.
create function private.can_see_list(p_tracker uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trackers t where t.id = p_tracker and (
      t.owner_id = auth.uid()
      or t.group_id in (select private.my_group_ids())
      or (
        t.visibility in ('friends', 'public')
        and (t.visibility = 'public' or t.owner_id in (select private.my_friend_ids()))
        and t.owner_id not in (select private.blocked_ids())
        and private.has_signed_up()
      )
    )
  );
$$;

create function private.can_see_collection(p_collection uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trackers t where t.collection_id = p_collection and private.can_see_list(t.id)
  );
$$;

-- What is on the lists my friends let me see.
create function private.friends_collection_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select t.collection_id from public.trackers t
  where t.owner_id in (select private.my_friend_ids()) and t.visibility in ('friends', 'public')
    and t.owner_id not in (select private.blocked_ids());
$$;

alter policy trackers_select on public.trackers using (
  owner_id = (select auth.uid()) or group_id in (select private.my_group_ids())
);
alter policy entries_select on public.entries using (tracker_id in (select private.my_tracker_ids()));
alter policy collections_select on public.collections using (
  (
    scope = 'community' and published_at is not null and hidden_at is null
    and (author_id is null or author_id not in (select private.blocked_ids()))
    and id not in (select private.my_reported_list_ids())
  )
  or author_id = (select auth.uid())
  or (scope = 'personal' and private.can_see_collection(id))
);
-- A stranger reads the items of a public list through shared_items, which leaves out
-- where a recipe came from, as a published copy does.
alter policy items_select on public.items using (
  collection_id in (select private.my_collection_ids())
  or collection_id in (select private.friends_collection_ids())
  or exists (select 1 from public.collections c where c.id = collection_id and c.scope = 'community')
);
alter policy community_saves_select on public.community_saves using (
  user_id = (select auth.uid())
  or (user_id in (select private.my_friend_ids()) and private.can_see_list(tracker_id))
);
alter policy comments_select on public.comments using (
  author_id = (select auth.uid())
  or (
    hidden_at is null
    and author_id not in (select private.blocked_ids())
    and id not in (select private.my_reported_comment_ids())
    and (
      private.can_see_list(tracker_id)
      or exists (select 1 from public.collections c where c.id = community_list_id)
    )
  )
);
alter policy comments_insert on public.comments with check (
  author_id = (select auth.uid())
  and (
    private.can_see_list(tracker_id)
    or exists (
      select 1 from public.collections c
      where c.id = community_list_id and c.scope = 'community'
        and c.published_at is not null and c.hidden_at is null
    )
  )
);
alter policy activity_select on public.activity using (
  actor_id = (select auth.uid())
  or (
    actor_id not in (select private.blocked_ids())
    and actor_id in (select private.sharing_friend_ids())
    and (tracker_id is null or private.can_see_list(tracker_id))
    and (community_list_id is null
      or exists (select 1 from public.collections c where c.id = community_list_id))
  )
);
alter policy reports_insert on public.reports with check (
  reporter_id = (select auth.uid())
  and reported_user_id is distinct from (select auth.uid())
  and case target_kind
    when 'comment' then exists (select 1 from public.comments c where c.id = comment_id)
    when 'community_list' then exists (select 1 from public.collections c where c.id = community_list_id)
    when 'list' then private.can_see_list(tracker_id)
    else reported_user_id is not null
  end
);

-- One person's lists that I may see, or all my friends'. The title and the rest are
-- in collections.
create function private.shared_lists(p_owner uuid)
returns table (id uuid, collection_id uuid, owner_id uuid, visibility text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.collection_id, t.owner_id, t.visibility from public.trackers t
  where t.visibility in ('friends', 'public')
    and (t.owner_id = p_owner or (p_owner is null and t.owner_id in (select private.my_friend_ids())))
    and private.can_see_list(t.id)
  order by t.owner_id, t.created_at, t.id;
$$;

-- What has been done on lists I may see: which, when and how it was. Never what is
-- still to do, a due date, an order, or anything about the list's own dates.
create function private.shared_progress(p_lists uuid[])
returns table (tracker_id uuid, item_id text, done_at timestamptz, sentiment text)
language sql stable security definer set search_path = '' as $$
  select e.tracker_id, e.item_id, e.done_at, e.sentiment from public.entries e
  where e.status = 'done' and e.tracker_id in (
    select x from unnest(p_lists[1:200]) as x where private.can_see_list(x)
  )
  order by e.tracker_id, e.item_id;
$$;

create function private.shared_items(p_list uuid)
returns table (id text, title text, subtitle text, section text, tags text[], facts jsonb,
  details jsonb, lat double precision, lng double precision, sort_order integer)
language sql stable security definer set search_path = '' as $$
  select i.id, i.title, i.subtitle, i.section, i.tags, i.facts,
    case when t.owner_id = auth.uid() or t.group_id is not null
      or t.owner_id in (select private.my_friend_ids())
      then i.details else private.public_details(i.details) end,
    i.lat, i.lng, i.sort_order
  from public.trackers t join public.items i on i.collection_id = t.collection_id
  where t.id = p_list and private.can_see_list(t.id)
  order by i.sort_order, i.id;
$$;

create function public.shared_lists(p_owner uuid default null)
returns table (id uuid, collection_id uuid, owner_id uuid, visibility text)
language sql stable set search_path = '' as $$ select * from private.shared_lists(p_owner) $$;

create function public.shared_progress(p_lists uuid[])
returns table (tracker_id uuid, item_id text, done_at timestamptz, sentiment text)
language sql stable set search_path = '' as $$ select * from private.shared_progress(p_lists) $$;

create function public.shared_items(p_list uuid)
returns table (id text, title text, subtitle text, section text, tags text[], facts jsonb,
  details jsonb, lat double precision, lng double precision, sort_order integer)
language sql stable set search_path = '' as $$ select * from private.shared_items(p_list) $$;

-- People's pages are for people who have signed up, as their lists are. Somebody part way
-- through reads their own row, and asks whether a username is free by a function.
alter policy profiles_select on public.profiles using (
  id = (select auth.uid())
  or (
    (select private.has_signed_up())
    and id not in (select private.blocked_ids())
    and (
      profile_visibility = 'public'
      or (profile_visibility = 'friends' and id in (select private.my_friend_ids()))
    )
  )
);

-- What may be shown to everybody (8) -------------------------------------------------

alter table public.profiles add constraint profiles_bio_direction check (bio !~ '[\u202A-\u202E\u2066-\u2069]');

-- The rule itself, taken out of has_unsafe_text (0010) so that one item can be asked about.
-- What counts as a web address is LINK in src/core/social/filter.ts, and is explained
-- there. A test compares the two.
create function private.is_unsafe_print(p_main text, p_small text) returns boolean
language sql immutable set search_path = '' as $$
  select p_main || p_small ~ '[\u202A-\u202E\u2066-\u2069]'
    or p_small ~* '([a-z]://|www\.)\S'
    or p_small ~* '[a-z0-9]\.(com|net|org|info|biz|edu|gov|co|uk|eu|ie|de|fr|nl|pl|ru|cn|jp|br|ca|au|nz|io|ai|gg|ly|tv|xyz|dev|app)(?![a-z0-9\u00C0-\u024F]| (?:stadium|arena|park|theatre|hall|oval))'
    or p_small ~* '[a-z0-9]\.(me|us|to|be|it|es|se|no|at|is|in|so|my|am|ch|st|sh|gl|gle|link|live|club|top|shop|store|site|online|space|fun|icu|zip|mov|page|blog|news)/\S';
$$;

create function private.small_print(p_item public.items) returns text
language sql stable set search_path = '' as $$
  select concat_ws(' ', p_item.subtitle, p_item.section, array_to_string(p_item.tags, ' '),
    p_item.facts::text, private.public_details(p_item.details)::text);
$$;

create or replace function private.has_unsafe_text(p_collection uuid, p_title text, p_description text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.items i
    where i.collection_id = p_collection and private.is_unsafe_print(i.title, private.small_print(i))
  ) or exists (
    select 1 from public.collections c
    where c.id = p_collection and private.is_unsafe_print(
      concat_ws(' ', coalesce(p_title, c.title), p_description),
      concat_ws(' ', c.wording_done, c.wording_todo, c.wording_noun))
  );
$$;

-- A list is looked over when it is made public, and what is written on it after that
-- as it is written. Otherwise either would be a way round publish_list.
create function private.check_public_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.has_unsafe_text(new.collection_id, null,
    (select c.description from public.collections c where c.id = new.collection_id)) then
    raise exception 'unsafe_text';
  end if;
  return new;
end;
$$;
create trigger trackers_check_public before insert or update of visibility on public.trackers
  for each row when (new.visibility = 'public') execute function private.check_public_list();

create function private.check_public_items() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.items i
    join changed c on c.collection_id = i.collection_id and c.id = i.id
    join public.trackers t on t.collection_id = i.collection_id and t.visibility = 'public'
    where private.is_unsafe_print(i.title, private.small_print(i))
  ) then
    raise exception 'unsafe_text';
  end if;
  return null;
end;
$$;
create trigger items_check_added after insert on public.items
  referencing new table as changed for each statement execute function private.check_public_items();
create trigger items_check_changed after update on public.items
  referencing new table as changed for each statement execute function private.check_public_items();

create function private.check_public_wording() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_unsafe_print(concat_ws(' ', new.title, new.description),
      concat_ws(' ', new.wording_done, new.wording_todo, new.wording_noun))
    and exists (select 1 from public.trackers t where t.collection_id = new.id and t.visibility = 'public') then
    raise exception 'unsafe_text';
  end if;
  return new;
end;
$$;
create trigger collections_check_public
  before update of title, description, wording_done, wording_todo, wording_noun on public.collections
  for each row when (new.scope = 'personal') execute function private.check_public_wording();

-- Groups (2, 10) ----------------------------------------------------------------------

-- An invitation is worth what the person who sent it is: when they are no longer in
-- the group, however that came about, it goes. (Blocking takes it already, 0006.)
create function private.drop_sent_invites() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.group_invites i where i.group_id = old.group_id and i.invited_by = old.user_id;
  return null;
end;
$$;
create trigger group_members_drop_invites after delete on public.group_members
  for each row execute function private.drop_sent_invites();

-- As 0006, but the person who asked must still be a member.
create or replace function private.accept_group_invite(p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  -- Locked so that two people joining at once cannot pass the size limit.
  perform 1 from public.groups g where g.id = p_group for update;
  delete from public.group_invites i where i.group_id = p_group and i.invitee_id = me
    and exists (
      select 1 from public.group_members m where m.group_id = p_group and m.user_id = i.invited_by
    );
  if not found then raise exception 'invite_not_found'; end if;
  if (select count(*) from public.group_members m where m.group_id = p_group) >= 20 then
    raise exception 'group_full';
  end if;
  insert into public.group_members (group_id, user_id) values (p_group, me) on conflict do nothing;
end;
$$;

-- Somebody only invited reads my_groups() (0006), which says what it is called, how
-- many are in it and who asked them. The row itself also says who owns it and when
-- it was made.
alter policy groups_select on public.groups using (id in (select private.my_group_ids()));

-- Friend requests turned down or taken back (9) --------------------------------------------------------

-- Who was turned down by whom, so that they cannot simply ask again. Kept 30 days.
create table private.declined_requests (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  declined_at timestamptz not null default now(),
  primary key (requester_id, addressee_id)
);
create index declined_requests_addressee_idx on private.declined_requests (addressee_id);
alter table private.declined_requests enable row level security;
revoke all on private.declined_requests from public, anon, authenticated;
create policy declined_requests_nobody on private.declined_requests for all to authenticated
  using (false) with check (false);

-- And who took one back, which would otherwise be a way to ask the same person over and
-- over. Kept 7 days.
create table private.withdrawn_requests (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  withdrawn_at timestamptz not null default now(),
  primary key (requester_id, addressee_id)
);
create index withdrawn_requests_addressee_idx on private.withdrawn_requests (addressee_id);
alter table private.withdrawn_requests enable row level security;
revoke all on private.withdrawn_requests from public, anon, authenticated;
create policy withdrawn_requests_nobody on private.withdrawn_requests for all to authenticated
  using (false) with check (false);

-- Turning down is deleting a request that was sent to me, and taking back is deleting
-- one I sent. An account going is neither.
create function private.remember_ended_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (
    select count(*) from public.profiles p where p.id in (old.requester_id, old.addressee_id)
  ) = 2 then
    if old.addressee_id = auth.uid() then
      insert into private.declined_requests (requester_id, addressee_id)
      values (old.requester_id, old.addressee_id)
      on conflict (requester_id, addressee_id) do update set declined_at = now();
    else
      insert into private.withdrawn_requests (requester_id, addressee_id)
      values (old.requester_id, old.addressee_id)
      on conflict (requester_id, addressee_id) do update set withdrawn_at = now();
    end if;
  end if;
  return null;
end;
$$;
create trigger friendships_remember_ended after delete on public.friendships
  for each row when (old.status = 'pending' and auth.uid() in (old.requester_id, old.addressee_id))
  execute function private.remember_ended_request();

-- As 0006, with the waits: 30 days after being turned down, 7 after taking one back. The
-- other person may still ask, whenever they like, and that ends the wait. The detail is how many seconds are left.
create or replace function private.send_friend_request(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  existing public.friendships%rowtype;
  frees_at timestamptz;
begin
  if p_user = me then raise exception 'cannot_befriend_yourself'; end if;
  perform private.rate_limit(me, 'friend_request', 20, interval '1 day');
  if exists (select 1 from public.blocks b where b.blocker_id = me and b.blocked_id = p_user) then
    raise exception 'you_blocked_them';
  end if;
  if p_user is null or not exists (select 1 from public.profiles p where p.id = p_user)
    or private.is_blocked_between(me, p_user) then
    raise exception 'user_not_found';
  end if;
  select * into existing from public.friendships f
  where least(f.requester_id, f.addressee_id) = least(me, p_user)
    and greatest(f.requester_id, f.addressee_id) = greatest(me, p_user)
  for update;
  if not found then
    select max(e.at) into frees_at from (
      select d.declined_at + interval '30 days' as at from private.declined_requests d
      where d.requester_id = me and d.addressee_id = p_user
      union all
      select t.withdrawn_at + interval '7 days' from private.withdrawn_requests t
      where t.requester_id = me and t.addressee_id = p_user
    ) e;
    if frees_at > now() then
      raise exception 'asked_recently'
        using detail = greatest(1, ceil(extract(epoch from frees_at - now())))::text;
    end if;
    delete from private.declined_requests d where d.requester_id = p_user and d.addressee_id = me;
    delete from private.withdrawn_requests t where t.requester_id = p_user and t.addressee_id = me;
    insert into public.friendships (requester_id, addressee_id) values (me, p_user);
    return 'pending';
  end if;
  if existing.status = 'pending' and existing.addressee_id = me then
    update public.friendships set status = 'accepted', accepted_at = now() where id = existing.id;
    return 'accepted';
  end if;
  raise exception '%', case existing.status when 'accepted' then 'already_friends' else 'already_sent' end;
exception when unique_violation then
  return 'pending';
end;
$$;

-- As 0007, with the requests turned down and taken back.
create or replace function private.run_retention() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.rate_events where created_at < now() - interval '31 days';
  delete from private.declined_requests where declined_at < now() - interval '30 days';
  delete from private.withdrawn_requests where withdrawn_at < now() - interval '7 days';
  delete from public.activity where created_at < now() - interval '12 months';
  delete from public.group_invites where created_at < now() - interval '90 days';
  delete from public.reports
  where status <> 'open' and coalesce(closed_at, created_at) < now() - interval '12 months';
  -- An email address given by somebody who never finished signing up.
  delete from auth.users u
  where u.created_at < now() - interval '30 days'
    and not exists (select 1 from public.profiles p where p.id = u.id);
end;
$$;

-- As 0011, with the requests I turned down and took back, and the lists I put into groups. That somebody turned me down is theirs to
-- say, so it is left out.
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

-- Permissions -----------------------------------------------------------------------------

revoke execute on function
  private.cap(text), private.list_text_bytes(uuid, uuid), private.limit_list_text(), private.limit_lists(),
  private.items_guard(), private.can_see_list(uuid),
  private.can_see_collection(uuid), private.friends_collection_ids(), private.has_signed_up(),
  private.shared_lists(uuid), private.shared_progress(uuid[]), private.shared_items(uuid), private.is_unsafe_print(text, text),
  private.small_print(public.items), private.check_public_list(), private.check_public_items(),
  private.check_public_wording(), private.drop_sent_invites(), private.remember_ended_request(),
  public.shared_lists(uuid), public.shared_progress(uuid[]), public.shared_items(uuid)
from public, anon, authenticated;

grant execute on function
  private.can_see_list(uuid), private.can_see_collection(uuid), private.friends_collection_ids(),
  private.has_signed_up(), private.shared_lists(uuid), private.shared_progress(uuid[]), private.shared_items(uuid),
  public.shared_lists(uuid), public.shared_progress(uuid[]), public.shared_items(uuid)
to authenticated;
-- A table's checks are made by whoever writes the row.
grant execute on function private.cap(text) to authenticated, service_role;
