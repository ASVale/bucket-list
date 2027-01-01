-- 0018 What the screens ask for, each in one question.
--
-- The app's `Backend` interface (src/services/backend/types.ts) shows a group with its
-- lists, a person with theirs, a feed with its titles. The tables and functions before
-- this one hold all of it, but a screen would have to ask many times over. These answer
-- in one go. They decide nothing new about who may see what: that stays with
-- can_see_list, shared_lists, shared_progress and shared_items (0012), and with the
-- *_ids() helpers (0005). Answers that are for a screen are jsonb, named as in the app.

-- How often somebody may ask --------------------------------------------------------------
--
-- What is done now and then has a row for each time (private.rate_events, 0002). Reading is
-- done all day long, so it has one row for each person and kind, with how many times so far
-- and since when. These are far above what the app does: they are for a program that asks
-- without end. It points at the sign-in, as rate_events does.

create table private.rate_counts (
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  since timestamptz not null default now(),
  used integer not null default 1,
  primary key (user_id, action)
);
alter table private.rate_counts enable row level security;
revoke all on private.rate_counts from public, anon, authenticated;
create policy rate_counts_nobody on private.rate_counts for select to authenticated using (false);

-- Refuses as rate_check (0006) does, and holds nobody up.
create function private.rate_left(p_user uuid, p_action text, p_limit integer, p_window interval) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  frees_at timestamptz := (select c.since + p_window from private.rate_counts c
    where c.user_id = p_user and c.action = p_action and c.used >= p_limit and c.since > now() - p_window);
begin
  if frees_at is not null then
    raise exception 'too_many_requests'
      using detail = greatest(1, ceil(extract(epoch from frees_at - now())))::text;
  end if;
end;
$$;

-- The same, and counts this one. Another call of the same kind by the same person waits from
-- here until this one is over.
create function private.rate_often(p_user uuid, p_action text, p_limit integer, p_window interval) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.rate_left(p_user, p_action, p_limit, p_window);
  insert into private.rate_counts as c (user_id, action) select u.id, p_action from auth.users u where u.id = p_user
  on conflict (user_id, action) do update set
    since = case when c.since > now() - p_window then c.since else now() end,
    used = case when c.since > now() - p_window then c.used + 1 else 1 end;
end;
$$;

-- For the questions below: each may be asked twice a second, for ten minutes on end.
create function private.reading(p_what text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.rate_often(auth.uid(), p_what, 1200, interval '10 minutes');
end;
$$;

-- As 0017, but only the limit on changing a username (30 days, 0006) needs its times for long:
-- no other looks back further than a day.
create or replace function private.run_retention() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.rate_events
  where created_at < now() - case when action = 'username' then interval '31 days' else interval '2 days' end;
  delete from private.rate_counts where since < now() - interval '2 days';
  delete from private.declined_requests where declined_at < now() - interval '30 days';
  delete from private.withdrawn_requests where withdrawn_at < now() - interval '7 days';
  delete from private.invitations where coalesce(used_at, expires_at) < now() - interval '30 days';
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

-- The app's own ready-made lists --------------------------------------------------------
--
-- They ship inside the app and are not in this database. A copy of one says which it is,
-- and every copy of the same one has the same origin, so that friends can compare.

alter table public.collections
  add column ready_made_id text check (ready_made_id ~ '^[a-z0-9-]{1,60}$');

create function private.ready_made_origin(p_ready_made text) returns uuid
language sql immutable set search_path = '' as $$
  select md5('bucket-list/ready-made/' || p_ready_made)::uuid;
$$;

-- As 0003. A copy of a copy is known by its origin, however it was made.
create or replace function private.set_origin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.ready_made_id is not null then
    new.origin_id := private.ready_made_origin(new.ready_made_id);
  elsif new.origin_id is not null then
    new.ready_made_id := (select c.ready_made_id from public.collections c
      where c.origin_id = new.origin_id and c.ready_made_id is not null limit 1);
  end if;
  new.origin_id := coalesce(new.origin_id, new.id);
  return new;
end;
$$;

-- Something said about a ready-made list, or a report of one. Everybody who has signed up
-- can read what is said, as on any community list.
alter table public.comments
  add column ready_made_id text check (ready_made_id ~ '^[a-z0-9-]{1,60}$'),
  drop constraint comments_check,
  add constraint comments_one_place check (num_nonnulls(tracker_id, community_list_id, ready_made_id) = 1);
create index comments_ready_made_idx on public.comments (ready_made_id, created_at desc)
  where ready_made_id is not null;
grant insert (ready_made_id) on public.comments to authenticated;

alter policy comments_select on public.comments using (
  author_id = (select auth.uid())
  or (
    hidden_at is null
    and author_id not in (select private.blocked_ids())
    and id not in (select private.my_reported_comment_ids())
    and (
      private.can_see_list(tracker_id)
      or exists (select 1 from public.collections c where c.id = community_list_id)
      or (ready_made_id is not null and (select private.has_signed_up()))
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
    or (ready_made_id is not null and (select private.has_signed_up()))
  )
);

alter table public.reports
  add column ready_made_id text check (ready_made_id ~ '^[a-z0-9-]{1,60}$'),
  add constraint reports_ready_made_once unique (reporter_id, ready_made_id);
grant select (ready_made_id), insert (ready_made_id) on public.reports to authenticated;

-- As 0004, with a ready-made list as one more thing that can be reported.
create or replace function private.fill_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if num_nonnulls(new.comment_id, new.community_list_id, new.tracker_id, new.reported_user_id,
    new.ready_made_id) <> 1 then
    raise exception 'report_needs_one_target';
  end if;
  if new.comment_id is not null then
    new.target_kind := 'comment';
    select c.author_id, c.body into new.reported_user_id, new.evidence
    from public.comments c where c.id = new.comment_id;
  elsif new.community_list_id is not null then
    new.target_kind := 'community_list';
    select c.author_id, left(c.title || E'\n' || coalesce(c.description, ''), 1000)
    into new.reported_user_id, new.evidence
    from public.collections c where c.id = new.community_list_id;
  elsif new.ready_made_id is not null then
    new.target_kind := 'community_list';
    new.evidence := new.ready_made_id;
  elsif new.tracker_id is not null then
    new.target_kind := 'list';
    select t.owner_id, c.title into new.reported_user_id, new.evidence
    from public.trackers t join public.collections c on c.id = t.collection_id
    where t.id = new.tracker_id;
  else
    new.target_kind := 'user';
    select p.username || E'\n' || p.display_name || E'\n' || coalesce(p.bio, '')
    into new.evidence
    from public.profiles p where p.id = new.reported_user_id;
  end if;
  return new;
end;
$$;

alter policy reports_insert on public.reports with check (
  reporter_id = (select auth.uid())
  and reported_user_id is distinct from (select auth.uid())
  and case target_kind
    when 'comment' then exists (select 1 from public.comments c where c.id = comment_id)
    when 'community_list' then (ready_made_id is not null and (select private.has_signed_up()))
      or exists (select 1 from public.collections c where c.id = community_list_id)
    when 'list' then private.can_see_list(tracker_id)
    else reported_user_id is not null
  end
);

-- People --------------------------------------------------------------------------------

-- What a profile shows of somebody's rewards: their level, and a few badges chosen by the
-- app's rule. Worked out on their device, so it is what they say it is. Here and not on
-- the profile, so that only person_profile hands it over; and in this table so that it
-- goes with the account and is in the copy of everything.
alter table public.account_private
  add column shown_level integer check (shown_level between 1 and 1000),
  add column shown_badges jsonb not null default '[]'::jsonb check (
    jsonb_typeof(shown_badges) = 'array' and octet_length(shown_badges::text) <= 2000);

create function private.show_rewards(p_level integer, p_badges jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if jsonb_typeof(p_badges) is distinct from 'array' then raise exception 'invalid_rewards'; end if;
  if jsonb_array_length(p_badges) > 4 or exists (
    select 1 from jsonb_array_elements(p_badges) b
    where jsonb_typeof(b) <> 'object' or coalesce(b ->> 'badgeId', '') !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$'
      or coalesce(b ->> 'tier', '') !~ '^[1-9][0-9]?$'
      or coalesce(b ->> 'at', '2000-01-01T00') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'
  ) then
    raise exception 'invalid_rewards';
  end if;
  perform private.rate_limit(me, 'show_rewards', 60, interval '1 hour');
  update public.account_private set shown_level = p_level, shown_badges = coalesce((
    -- Built again, so that nothing else can be put there.
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('badgeId', b ->> 'badgeId',
      'tier', (b ->> 'tier')::integer, 'at', (b ->> 'at')::timestamptz)) order by n)
    from jsonb_array_elements(p_badges) with ordinality as x (b, n)), '[]')
  where user_id = me;
end;
$$;

-- Who somebody is, as get_profile_cards (0006). Null across a block, and when they have gone.
create function private.card(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'username', p.username, 'displayName', p.display_name,
    'avatarId', p.avatar_id, 'titleId', p.title_id)
  from public.profiles p where p.id = p_user and p.id not in (select private.blocked_ids());
$$;

-- My own profile with my settings; null for somebody part way through signing up. No
-- special powers: every row in it is one I can read.
create function public.my_profile() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'username', p.username, 'displayName', p.display_name,
    'avatarId', p.avatar_id, 'titleId', p.title_id, 'bio', coalesce(p.bio, ''),
    'profileVisibility', p.profile_visibility, 'shareActivity', a.share_activity,
    'createdAt', p.created_at, 'ageConfirmedAt', a.age_confirmed_at, 'privacyVersion', a.privacy_version,
    'interests', coalesce((select jsonb_agg(i.interest_id order by i.interest_id)
      from public.profile_interests i where i.user_id = p.id), '[]'))
  from public.profiles p join public.account_private a on a.user_id = p.id
  where p.id = (select auth.uid());
$$;

-- My friends, and requests sent and received.
create function private.my_connections()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text, standing text, since timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  return query
    select p.id, p.username, p.display_name, p.avatar_id, p.title_id,
      case when f.status = 'accepted' then 'friend'
        when f.requester_id = me then 'request-sent' else 'request-received' end,
      coalesce(f.accepted_at, f.created_at)
    from public.friendships f
    join public.profiles p on p.id = case when f.requester_id = me then f.addressee_id else f.requester_id end
    where me in (f.requester_id, f.addressee_id) and p.id not in (select private.blocked_ids())
    order by 7 desc, p.id;
end;
$$;

-- As 0006, but who the friend in common is belongs to the rest of a profile, which somebody
-- who shows theirs to friends only does not show here. They are still suggested, and it says
-- that there is such a friend: not who, nor how many, and the order does not tell either.
drop function public.friend_suggestions();
drop function private.friend_suggestions();
create function private.friend_suggestions()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text,
  mutual_friend_ids uuid[], mutual_unnamed boolean, shared_interests text[])
language sql stable security definer set search_path = '' as $$
  with friends as (select x as id from private.my_friend_ids() as x),
  mutual as (
    select case when f.requester_id = m.id then f.addressee_id else f.requester_id end as id,
      array_agg(m.id) as via
    from friends m join public.friendships f
      on f.status = 'accepted' and m.id in (f.requester_id, f.addressee_id)
    group by 1
  ),
  shared as (
    select theirs.user_id as id, array_agg(theirs.interest_id order by theirs.interest_id) as interests
    from public.profile_interests mine
    join public.profile_interests theirs on theirs.interest_id = mine.interest_id
    join public.profiles p on p.id = theirs.user_id and p.profile_visibility = 'public'
    where mine.user_id = auth.uid()
    group by theirs.user_id
  )
  select p.id, p.username, p.display_name, p.avatar_id, p.title_id,
    case when p.profile_visibility = 'public' then coalesce(mutual.via, '{}') else '{}' end,
    p.profile_visibility <> 'public' and mutual.id is not null, coalesce(shared.interests, '{}')
  from public.profiles p
  left join mutual on mutual.id = p.id
  left join shared on shared.id = p.id
  where (mutual.id is not null or shared.id is not null)
    and p.id <> auth.uid()
    and p.profile_visibility <> 'private'
    and p.id not in (select private.blocked_ids())
    and not exists (
      select 1 from public.friendships f
      where p.id in (f.requester_id, f.addressee_id) and auth.uid() in (f.requester_id, f.addressee_id)
    )
  order by case when p.profile_visibility = 'public' then coalesce(cardinality(mutual.via), 0) else 1 end * 3
      + coalesce(cardinality(shared.interests), 0) desc,
    p.username
  limit 20;
$$;

-- As the policy on collections has it (0012), for functions that go round policies.
create function private.can_see_community(p_list public.collections) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_list.scope = 'community' and p_list.published_at is not null and p_list.hidden_at is null
    and (p_list.author_id is null or p_list.author_id not in (select private.blocked_ids()))
    and p_list.id not in (select private.my_reported_list_ids())
    and private.has_signed_up();
$$;

-- Which list is meant. The app names one by a ready-made list's own id, a community
-- list's, a tracker's or an origin; whatever it is, this is where it started. One the
-- caller cannot see is taken for an origin, and so finds nothing.
create function private.origin_of(p_list text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_list !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    return private.ready_made_origin(p_list);
  end if;
  return coalesce(
    (select c.origin_id from public.trackers t join public.collections c on c.id = t.collection_id
      where t.id = p_list::uuid and private.can_see_list(t.id)),
    (select c.origin_id from public.collections c where c.id = p_list::uuid and private.can_see_community(c)),
    p_list::uuid);
end;
$$;

-- The ways the app can name a list that is not on the device. `mine` is a list of mine
-- from the same beginnings (my own rather than a group's), which is what I know it by.
create function private.names_of(p_origin uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('origin', p_origin,
    'readyMade', (select c.ready_made_id from public.collections c
      where c.origin_id = p_origin and c.ready_made_id is not null limit 1),
    'community', (select c.id from public.collections c
      where c.origin_id = p_origin and private.can_see_community(c) order by c.published_at, c.id limit 1),
    'mine', (select t.id from public.trackers t join public.collections c on c.id = t.collection_id
      where c.origin_id = p_origin and (t.owner_id = auth.uid() or t.group_id in (select private.my_group_ids()))
      order by t.owner_id is null, t.created_at, t.id limit 1));
$$;

-- Lists other people share with me: one person's, or all my friends'. One that is not
-- shared is not here, and nothing says that it was left out.
create function private.their_lists(p_owner uuid, p_origin uuid)
returns table (tracker_id uuid, owner_id uuid, summary jsonb)
language sql stable security definer set search_path = '' as $$
  select distinct on (l.owner_id, c.origin_id) l.id, l.owner_id, private.names_of(c.origin_id) || jsonb_build_object(
    'title', c.title, 'kind', c.kind, 'formId', c.form_id,
    'wording', jsonb_build_object('done', c.wording_done, 'todo', c.wording_todo, 'noun', c.wording_noun),
    'done', (select count(*) from public.entries e where e.tracker_id = l.id and e.status = 'done'),
    'things', (select count(*) from public.items i where i.collection_id = c.id))
  from private.shared_lists(p_owner) l
  join public.collections c on c.id = l.collection_id
  join public.trackers t on t.id = l.id
  where private.has_signed_up() and (p_origin is null or c.origin_id = p_origin)
  order by l.owner_id, c.origin_id, t.created_at, l.id;
$$;

-- Somebody's page, as I may see it.
create function private.person_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  them public.profiles%rowtype;
  link public.friendships%rowtype;
  answer jsonb;
begin
  select * into them from public.profiles p where p.id = p_user;
  if not found or exists (select 1 from public.blocks b where b.blocker_id = p_user and b.blocked_id = me) then
    raise exception 'user_not_found';
  end if;
  answer := jsonb_build_object('id', them.id, 'username', them.username, 'displayName', them.display_name,
    'avatarId', them.avatar_id, 'titleId', them.title_id, 'access', 'card', 'bio', '', 'interests', '[]'::jsonb,
    'createdAt', null, 'mutualFriends', '[]'::jsonb, 'lists', '[]'::jsonb);
  -- Somebody I blocked keeps their name for me, so that I can unblock them.
  if exists (select 1 from public.blocks b where b.blocker_id = me and b.blocked_id = p_user) then
    return answer || jsonb_build_object('standing', 'blocked-by-you');
  end if;
  select * into link from public.friendships f
  where least(f.requester_id, f.addressee_id) = least(me, p_user)
    and greatest(f.requester_id, f.addressee_id) = greatest(me, p_user);
  answer := answer || jsonb_build_object(
    'standing', case when p_user = me then 'you' when link.id is null then 'none' when link.status = 'accepted' then 'friend'
      when link.requester_id = me then 'request-sent' else 'request-received' end,
    'lists', case when p_user = me then '[]'::jsonb else coalesce((
      select jsonb_agg(l.summary order by lower(l.summary ->> 'title'), l.tracker_id)
      from private.their_lists(p_user, null) l), '[]') end);
  if p_user <> me and them.profile_visibility <> 'public'
    and not (them.profile_visibility = 'friends' and link.status is not distinct from 'accepted') then
    return answer;
  end if;
  return answer || (
    select jsonb_build_object('access', 'full', 'bio', coalesce(them.bio, ''), 'createdAt', them.created_at,
      'interests', coalesce((select jsonb_agg(i.interest_id order by i.interest_id)
        from public.profile_interests i where i.user_id = p_user), '[]'),
      'mutualFriends', case when p_user = me then '[]'::jsonb else coalesce((
        select jsonb_agg(private.card(m.id) order by m.username)
        from private.mutual_friends(p_user) m), '[]') end,
      'level', a.shown_level,
      -- A date says what somebody was doing and when, so it goes only with shared activity.
      'badges', case when a.share_activity or p_user = me then a.shown_badges
        else (select coalesce(jsonb_agg(b - 'at' order by n), '[]')
          from jsonb_array_elements(a.shown_badges) with ordinality as x (b, n)) end)
    from public.account_private a where a.user_id = p_user);
end;
$$;

-- One list of somebody's, to compare with mine. Nothing they have written is in it.
create function private.their_list(p_user uuid, p_list text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  which uuid;
  about jsonb;
begin
  select l.tracker_id, l.summary into which, about
  from private.their_lists(p_user, private.origin_of(p_list)) l where l.owner_id = p_user and p_user <> me limit 1;
  if which is null then raise exception 'list_not_found'; end if;
  return jsonb_build_object('tracker', which, 'person', private.card(p_user), 'list', about,
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.sort_order, i.id) from private.shared_items(which) i), '[]'),
    'entries', coalesce((select jsonb_object_agg(e.item_id,
        jsonb_strip_nulls(jsonb_build_object('status', 'done', 'doneAt', e.done_at, 'sentiment', e.sentiment)))
      from private.shared_progress(array[which]) e), '{}'));
end;
$$;

-- Friends who have a list and share it with me; and, asked about one thing on it, those
-- who have done that.
create function private.friends_with_list(p_list text, p_item text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  origin uuid := private.origin_of(p_list);
begin
  if p_list is null then return '[]'; end if;
  if p_item is not null then
    return coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('person', private.card(t.owner_id), 'doneAt', e.done_at,
        'sentiment', e.sentiment)) order by e.done_at desc, t.owner_id)
      from private.shared_progress(array(
        select l.tracker_id from private.their_lists(null, origin) l where l.owner_id <> me)) e
      join public.trackers t on t.id = e.tracker_id
      where e.item_id = p_item), '[]');
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('person', private.card(l.owner_id),
      'done', l.summary -> 'done', 'things', l.summary -> 'things'))
    from private.their_lists(null, origin) l where l.owner_id <> me), '[]');
end;
$$;

-- Groups --------------------------------------------------------------------------------

-- The groups I am in, or one of them, with their lists: how much of each is done, the last
-- thing ticked and the last thing said. Of one I am only invited to: its name, how many
-- are in it and who asked, as my_groups (0006) has it. Not if there is a block between us.
create function private.groups_in_full(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'myRole', g.my_role,
      'members', g.member_count, 'invitedBy', case when g.my_role = 'invited' then private.card(g.invited_by) end,
      'lists', case when g.my_role = 'invited' then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object('tracker', t.id, 'title', c.title,
          'things', (select count(*) from public.items i where i.collection_id = c.id),
          'done', (select count(*) from public.entries e where e.tracker_id = t.id and e.status = 'done'),
          'personal', private.linked_list(me, t.id),
          'addedBy', case when exists (select 1 from public.group_members m
            where m.group_id = g.id and m.user_id = t.added_by) then private.card(t.added_by) end,
          'canTakeOut', t.added_by is not distinct from me or g.my_role = 'owner',
          'lastTick', (
            select jsonb_build_object('itemId', e.item_id, 'title', i.title, 'at', e.done_at,
              'by', case when exists (select 1 from public.group_members m
                where m.group_id = g.id and m.user_id = e.done_by) then private.card(e.done_by) end)
            from public.entries e join public.items i on i.collection_id = e.collection_id and i.id = e.item_id
            where e.tracker_id = t.id and e.status = 'done' order by e.done_at desc, e.item_id limit 1),
          'lastComment', (
            select jsonb_build_object('id', m.id, 'itemId', m.item_id, 'title', i.title, 'body', m.body,
              'createdAt', m.created_at, 'author', private.card(m.author_id))
            from public.comments m join public.items i on i.collection_id = m.item_collection_id and i.id = m.item_id
            where m.tracker_id = t.id and (m.hidden_at is null or m.author_id = me)
              and m.author_id not in (select private.blocked_ids())
              and m.id not in (select private.my_reported_comment_ids())
            order by m.created_at desc, m.id limit 1)
        ) order by t.created_at, t.id)
        from public.trackers t join public.collections c on c.id = t.collection_id
        where t.group_id = g.id), '[]') end)
      order by lower(g.name), g.id)
    from private.my_groups() g
    where (p_group is null or g.id = p_group) and (g.my_role <> 'invited' or private.card(g.invited_by) is not null)
  ), '[]');
end;
$$;

-- Who is in a group of mine, and then who has been asked. Nobody there is a block with.
create function private.group_people(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if p_group is null or p_group not in (select private.my_group_ids()) then raise exception 'group_not_found'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('person', p.person, 'role', p.role, 'joinedAt', p.joined_at)
      order by p.joined_at nulls last, p.asked_at, p.person ->> 'id')
    from (
      select private.card(m.user_id) as person, case when g.owner_id = m.user_id then 'owner' else 'member' end as role,
        m.joined_at, null::timestamptz as asked_at
      from public.group_members m join public.groups g on g.id = m.group_id where m.group_id = p_group
      union all
      select private.card(i.invitee_id), 'invited', null, i.created_at
      from public.group_invites i where i.group_id = p_group
    ) p where p.person is not null), '[]');
end;
$$;

-- One list of a group of mine: what is on it, who ticked what, who has done what
-- themselves, and what they thought. Somebody who has left, or whom there is a block with, is null: the tick stays.
create function private.group_list_in_full(p_tracker uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  t public.trackers%rowtype;
begin
  select * into t from public.trackers x where x.id = p_tracker and x.group_id in (select private.my_group_ids());
  if not found then raise exception 'list_not_found'; end if;
  return (
    select jsonb_build_object('group', t.group_id, 'title', c.title, 'kind', c.kind, 'formId', c.form_id,
      'wording', jsonb_build_object('done', c.wording_done, 'todo', c.wording_todo, 'noun', c.wording_noun),
      'personal', private.linked_list(me, t.id),
      'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.sort_order, i.id) from private.shared_items(t.id) i), '[]'),
      'people', coalesce((select jsonb_agg(p.person) from (select private.card(m.user_id) as person
        from public.group_members m where m.group_id = t.group_id) p where p.person is not null), '[]'),
      'ticks', coalesce((select jsonb_agg(jsonb_build_object('itemId', e.item_id, 'at', e.done_at,
          'by', case when e.done_by not in (select private.blocked_ids()) then m.user_id end) order by e.done_at, e.item_id)
        from public.entries e
        left join public.group_members m on m.group_id = t.group_id and m.user_id = e.done_by
        where e.tracker_id = t.id and e.status = 'done'), '[]'),
      'doneThemselves', coalesce((select jsonb_agg(jsonb_build_object('itemId', d.item_id, 'by', d.user_id, 'at', d.done_at))
        from private.group_done_themselves(t.id) d), '[]'),
      -- What members thought, as far as each lets the group see (0016).
      'words', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('itemId', w.item_id, 'by', w.user_id,
          'note', w.note, 'sentiment', w.sentiment, 'score', w.score)))
        from private.group_words(t.id) w), '[]'))
    from public.collections c where c.id = t.collection_id);
end;
$$;

-- A ready-made list from the app straight into a group. As add_ready_made_to_group
-- (0015), but the app sends what is on it. A group has one made from any list: if it has
-- this already, that one is as it was.
create function private.put_ready_made_in_group(p_group uuid, p_ready_made text, p_title text, p_kind text,
  p_form_id text, p_ranked boolean, p_wording jsonb, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  target uuid;
  made uuid;
begin
  if p_group is null or p_group not in (select private.my_group_ids()) then raise exception 'group_not_found'; end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  -- Locked, so that two members at once make one and not two.
  perform 1 from public.groups g where g.id = p_group for update;
  select t.id into target from public.trackers t join public.collections c on c.id = t.collection_id
  where t.group_id = p_group and c.origin_id = private.ready_made_origin(p_ready_made) order by t.created_at limit 1;
  if target is not null then return jsonb_build_object('tracker', target, 'added', false); end if;
  insert into public.collections (title, kind, form_id, ranked, wording_done, wording_todo, wording_noun, ready_made_id)
  values (btrim(p_title), p_kind, p_form_id, coalesce(p_ranked, false),
    coalesce(p_wording ->> 'done', 'done'), coalesce(p_wording ->> 'todo', 'to do'),
    coalesce(p_wording ->> 'noun', 'thing'), p_ready_made)
  returning id into made;
  perform private.insert_items(made, p_items, me);
  -- They came with the list: nobody typed them in.
  update public.items set is_custom = false, added_by = null where collection_id = made;
  insert into public.trackers (collection_id, group_id, visibility)
  values (made, p_group, 'group') returning id into target;
  return jsonb_build_object('tracker', target, 'added', true);
end;
$$;

-- A copy of a community list for me, in another style if one is given, and whether it is
-- new. One I have already is as it was. As my own list if it is one that I published.
create function private.take_community_list(p_collection uuid, p_form_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  had uuid;
  made uuid;
begin
  -- Mine from the same beginnings, however I came by it. Everybody has one of each.
  select t.id into had
  from public.collections o
  join public.collections c on c.origin_id = o.origin_id
  join public.trackers t on t.collection_id = c.id and t.owner_id = me
  where o.id = p_collection and private.can_see_community(o) order by t.created_at, t.id limit 1;
  if had is not null then return jsonb_build_object('tracker', had, 'added', false); end if;
  made := private.save_community_list(p_collection);
  if p_form_id is not null then
    update public.collections c set form_id = p_form_id
    from public.trackers t where t.id = made and t.owner_id = me and c.id = t.collection_id;
  end if;
  return jsonb_build_object('tracker', made, 'added', true);
end;
$$;

-- Everybody in some groups of mine but me: who else reads what I write there. By name.
create function private.people_in(p_groups uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  return coalesce((
    select jsonb_agg(p.person order by lower(p.person ->> 'displayName'), p.person ->> 'id')
    from (
      select private.card(x.user_id) as person from (
        select distinct m.user_id from public.group_members m
        where m.group_id = any (p_groups) and m.group_id in (select private.my_group_ids()) and m.user_id <> me) x
    ) p where p.person is not null), '[]');
end;
$$;

-- What friends have been doing ------------------------------------------------------------
--
-- Newest first, back to 90 days ago, by when a thing was done and not when it was written
-- down. The rules are those of the policy on activity (0012).
create function private.friends_activity(p_before timestamptz, p_before_id uuid, p_limit integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  return coalesce((
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', f.id, 'person', private.card(f.actor_id), 'at', f.at,
      'kind', f.kind, 'badgeId', f.reward_ref,
      'list', case when f.tracker_id is not null then (
        select case when t.group_id is null then private.names_of(c.origin_id) else jsonb_build_object('mine', t.id) end
          || jsonb_build_object('title', c.title,
            'wording', jsonb_build_object('done', c.wording_done, 'todo', c.wording_todo, 'noun', c.wording_noun))
        from public.trackers t join public.collections c on c.id = t.collection_id where t.id = f.tracker_id
      ) when f.community_list_id is not null then (
        select jsonb_build_object('community', c.id, 'title', c.title) from public.collections c where c.id = f.community_list_id
      ) end,
      'item', case when f.item_id is not null then (
        select jsonb_build_object('id', i.id, 'title', i.title)
        from public.trackers t join public.items i on i.collection_id = t.collection_id
        where t.id = f.tracker_id and i.id = f.item_id) end,
      'sentiment', (select e.sentiment from private.shared_progress(array[f.tracker_id]) e where e.item_id = f.item_id)
    )) order by f.at desc, f.id)
    from (
      select x.* from (
        select a.*, coalesce((select e.done_at from public.entries e
          where e.tracker_id = a.tracker_id and e.item_id = a.item_id), a.created_at) as at
        from public.activity a
        where a.actor_id in (select private.sharing_friend_ids())
          and a.actor_id not in (select private.blocked_ids())
          and (a.tracker_id is null or private.can_see_list(a.tracker_id))
          and (a.community_list_id is null or exists (select 1 from public.collections c
            where c.id = a.community_list_id and private.can_see_community(c)))
      ) x
      where x.at > now() - interval '90 days'
        and (p_before is null or x.at < p_before or (x.at = p_before and x.id > p_before_id))
      order by x.at desc, x.id
      limit least(greatest(coalesce(p_limit, 20), 1), 51)
    ) f), '[]');
end;
$$;

-- What the app calls ------------------------------------------------------------------------

create function public.show_rewards(p_level integer, p_badges jsonb) returns void
language sql set search_path = '' as $$ select private.show_rewards(p_level, p_badges) $$;

create function public.my_connections()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text, standing text, since timestamptz)
language sql set search_path = '' as $$
  select private.reading('my_connections');
  select * from private.my_connections();
$$;

create function public.friend_suggestions()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text,
  mutual_friend_ids uuid[], mutual_unnamed boolean, shared_interests text[])
language sql set search_path = '' as $$
  select private.reading('friend_suggestions');
  select * from private.friend_suggestions();
$$;

create function public.person_profile(p_user uuid) returns jsonb
language sql set search_path = '' as $$
  select private.reading('person_profile');
  select private.person_profile(p_user);
$$;

create function public.their_list(p_user uuid, p_list text) returns jsonb
language sql set search_path = '' as $$
  select private.reading('their_list');
  select private.their_list(p_user, p_list);
$$;

create function public.friends_with_list(p_list text, p_item text default null) returns jsonb
language sql set search_path = '' as $$
  select private.reading('friends_with_list');
  select private.friends_with_list(p_list, p_item);
$$;

create function public.groups_in_full(p_group uuid default null) returns jsonb
language sql set search_path = '' as $$
  select private.reading('groups_in_full');
  select private.groups_in_full(p_group);
$$;

create function public.group_people(p_group uuid) returns jsonb
language sql set search_path = '' as $$
  select private.reading('group_people');
  select private.group_people(p_group);
$$;

create function public.group_list_in_full(p_tracker uuid) returns jsonb
language sql set search_path = '' as $$
  select private.reading('group_list_in_full');
  select private.group_list_in_full(p_tracker);
$$;

create function public.put_ready_made_in_group(p_group uuid, p_ready_made text, p_title text, p_kind text,
  p_form_id text, p_ranked boolean, p_wording jsonb, p_items jsonb) returns jsonb
language sql set search_path = '' as $$
  select private.put_ready_made_in_group(p_group, p_ready_made, p_title, p_kind, p_form_id, p_ranked, p_wording, p_items)
$$;

create function public.take_community_list(p_collection uuid, p_form_id text default null) returns jsonb
language sql set search_path = '' as $$ select private.take_community_list(p_collection, p_form_id) $$;

create function public.people_in(p_groups uuid[]) returns jsonb
language sql set search_path = '' as $$
  select private.reading('people_in');
  select private.people_in(p_groups);
$$;

create function public.friends_activity(p_before timestamptz default null, p_before_id uuid default null,
  p_limit integer default 20) returns jsonb
language sql set search_path = '' as $$
  select private.reading('friends_activity');
  select private.friends_activity(p_before, p_before_id, p_limit);
$$;

-- The two below have no special powers: row-level security decides what is in them.

-- Community lists with who made each, and how much is on it. `taken` and `tracker` are on
-- my own and nobody else's (my_published_lists, 0006). With p_id: that one, and its items.
create function public.community_page(p_query text default null, p_interests text[] default null,
  p_author uuid default null, p_limit integer default 20, p_offset integer default 0, p_id uuid default null)
returns jsonb language sql set search_path = '' as $$
  select private.reading('community_page');
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'description', coalesce(c.description, ''),
    'kind', c.kind, 'formId', c.form_id, 'ranked', c.ranked,
    'wording', jsonb_build_object('done', c.wording_done, 'todo', c.wording_todo, 'noun', c.wording_noun),
    'official', c.is_official, 'publishedAt', c.published_at,
    'itemCount', (select count(*) from public.items i where i.collection_id = c.id),
    'interests', coalesce((select jsonb_agg(ci.interest_id order by ci.interest_id)
      from public.collection_interests ci where ci.collection_id = c.id), '[]'),
    'author', (select jsonb_build_object('id', p.id, 'username', p.username, 'displayName', p.display_name,
      'avatarId', p.avatar_id, 'titleId', p.title_id) from private.get_profile_cards(array[c.author_id]) p),
    'source', case when c.is_official then jsonb_build_object('name', c.source_name, 'url', coalesce(c.source_url, ''),
      'licence', c.licence, 'retrieved', coalesce(c.source_retrieved_on, c.published_at::date)) end,
    'saved', exists (select 1 from public.community_saves s
      where s.collection_id = c.id and s.user_id = (select auth.uid())),
    'taken', m.taken_count, 'tracker', m.tracker_id,
    'items', case when p_id is not null then coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title,
        'subtitle', i.subtitle, 'section', i.section, 'tags', i.tags, 'facts', i.facts, 'details', i.details,
        'lat', i.lat, 'lng', i.lng) order by i.sort_order, i.id)
      from public.items i where i.collection_id = c.id), '[]') end) order by c.published_at desc, c.id), '[]')
  from (
    select x.* from public.browse_community(p_query, p_interests, 'new', p_author, p_limit, p_offset) x where p_id is null
    union all
    select x.* from public.collections x where x.id = p_id and x.scope = 'community' and x.published_at is not null
  ) c
  left join private.my_published_lists() m on m.collection_id = c.id;
$$;

-- What has been said in one place, newest first. A place I cannot see is not there.
create function public.comments_on(p_tracker uuid default null, p_item text default null,
  p_community uuid default null, p_ready_made text default null,
  p_before timestamptz default null, p_before_id uuid default null, p_limit integer default 20)
returns jsonb language plpgsql set search_path = '' as $$
begin
  perform private.reading('comments_on');
  if num_nonnulls(p_tracker, p_community, p_ready_made) <> 1
    or (p_tracker is not null and (not private.can_see_list(p_tracker) or not exists (
      select 1 from private.shared_items(p_tracker) i where i.id = p_item)))
    or (p_community is not null and not exists (
      select 1 from public.collections c where c.id = p_community and c.scope = 'community')) then
    raise exception 'list_not_found';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'body', c.body, 'createdAt', c.created_at,
      'mine', c.author_id = (select auth.uid()),
      'canRemove', c.author_id = (select auth.uid()) or exists (select 1 from public.collections l
        where l.id = c.community_list_id and l.author_id = (select auth.uid())),
      'author', (select jsonb_build_object('id', p.id, 'username', p.username, 'displayName', p.display_name,
        'avatarId', p.avatar_id, 'titleId', p.title_id) from private.get_profile_cards(array[c.author_id]) p))
      order by c.created_at desc, c.id)
    from (
      select m.* from public.comments m
      where ((m.tracker_id = p_tracker and m.item_id = p_item) or m.community_list_id = p_community
          or m.ready_made_id = p_ready_made)
        and (p_before is null or m.created_at < p_before or (m.created_at = p_before and m.id > p_before_id))
      order by m.created_at desc, m.id
      limit least(greatest(coalesce(p_limit, 20), 1), 51)
    ) c), '[]');
end;
$$;

-- Permissions ----------------------------------------------------------------------------------

revoke execute on function
  private.rate_left(uuid, text, integer, interval), private.rate_often(uuid, text, integer, interval),
  private.reading(text), private.friend_suggestions(), public.friend_suggestions(),
  private.ready_made_origin(text), private.card(uuid), private.origin_of(text), private.names_of(uuid),
  private.can_see_community(public.collections), private.their_lists(uuid, uuid),
  private.show_rewards(integer, jsonb), private.my_connections(), private.person_profile(uuid),
  private.their_list(uuid, text), private.friends_with_list(text, text), private.groups_in_full(uuid),
  private.group_people(uuid), private.group_list_in_full(uuid),
  private.put_ready_made_in_group(uuid, text, text, text, text, boolean, jsonb, jsonb),
  private.take_community_list(uuid, text), private.people_in(uuid[]),
  private.friends_activity(timestamptz, uuid, integer),
  public.show_rewards(integer, jsonb), public.my_profile(), public.my_connections(), public.person_profile(uuid),
  public.their_list(uuid, text), public.friends_with_list(text, text), public.groups_in_full(uuid),
  public.group_people(uuid), public.group_list_in_full(uuid),
  public.put_ready_made_in_group(uuid, text, text, text, text, boolean, jsonb, jsonb),
  public.take_community_list(uuid, text), public.people_in(uuid[]),
  public.friends_activity(timestamptz, uuid, integer),
  public.community_page(text, text[], uuid, integer, integer, uuid),
  public.comments_on(uuid, text, uuid, text, timestamptz, uuid, integer)
from public, anon, authenticated;

grant execute on function
  private.reading(text), private.friend_suggestions(), public.friend_suggestions(),
  private.show_rewards(integer, jsonb), private.my_connections(), private.person_profile(uuid),
  private.their_list(uuid, text), private.friends_with_list(text, text), private.groups_in_full(uuid),
  private.group_people(uuid), private.group_list_in_full(uuid),
  private.put_ready_made_in_group(uuid, text, text, text, text, boolean, jsonb, jsonb),
  private.take_community_list(uuid, text), private.people_in(uuid[]),
  private.friends_activity(timestamptz, uuid, integer),
  public.show_rewards(integer, jsonb), public.my_profile(), public.my_connections(), public.person_profile(uuid),
  public.their_list(uuid, text), public.friends_with_list(text, text), public.groups_in_full(uuid),
  public.group_people(uuid), public.group_list_in_full(uuid),
  public.put_ready_made_in_group(uuid, text, text, text, text, boolean, jsonb, jsonb),
  public.take_community_list(uuid, text), public.people_in(uuid[]),
  public.friends_activity(timestamptz, uuid, integer),
  public.community_page(text, text[], uuid, integer, integer, uuid),
  public.comments_on(uuid, text, uuid, text, timestamptz, uuid, integer)
to authenticated;
