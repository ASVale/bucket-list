-- 0006 Functions the app calls (RPC).
--
-- Pattern: the real work is a "security definer" function in the private
-- schema, which the API cannot reach. The app calls a thin wrapper of the same
-- name in public that has no special powers of its own. Every private function
-- starts from auth.uid() and never takes "who am I" as an argument. None builds
-- SQL out of text, so there is nothing to inject into.
--
-- Errors are short codes (user_not_found) for the app to turn into words.

-- Internal helpers (not callable by the app) ----------------------------------

create function private.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  return me;
end;
$$;

create function private.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks x
    where (x.blocker_id = a and x.blocked_id = b) or (x.blocker_id = b and x.blocked_id = a)
  );
$$;

-- Refuses the call if this person has done `p_action` p_limit times already
-- within p_window. The lock stops two simultaneous calls both slipping under.
-- The error's detail is how many seconds to wait.
create function private.rate_check(p_user uuid, p_action text, p_limit integer, p_window interval)
returns void language plpgsql security definer set search_path = '' as $$
declare
  frees_at timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || p_action, 0));
  select r.created_at + p_window into frees_at from private.rate_events r
  where r.user_id = p_user and r.action = p_action and r.created_at > now() - p_window
  order by r.created_at desc offset p_limit - 1 limit 1;
  if found then
    raise exception 'too_many_requests'
      using detail = greatest(1, ceil(extract(epoch from frees_at - now())))::text;
  end if;
end;
$$;

-- The same, and counts this one. An error later in the call undoes the count.
create function private.rate_limit(p_user uuid, p_action text, p_limit integer, p_window interval)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.rate_check(p_user, p_action, p_limit, p_window);
  insert into private.rate_events (user_id, action) values (p_user, p_action);
end;
$$;

create function private.insert_items(p_collection uuid, p_items jsonb, p_added_by uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_items is null then return; end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'invalid_items'; end if;
  if jsonb_array_length(p_items) > 2000 then raise exception 'too_many_items'; end if;
  insert into public.items
    (collection_id, id, title, subtitle, section, tags, facts, lat, lng, sort_order, is_custom, added_by)
  select p_collection,
    coalesce(x.item ->> 'id', gen_random_uuid()::text),
    x.item ->> 'title',
    x.item ->> 'subtitle',
    x.item ->> 'group',
    case when jsonb_typeof(x.item -> 'tags') = 'array'
      then array(select jsonb_array_elements_text(x.item -> 'tags')) else '{}'::text[] end,
    case when jsonb_typeof(x.item -> 'facts') = 'object' then x.item -> 'facts' else '{}'::jsonb end,
    (x.item ->> 'lat')::double precision,
    (x.item ->> 'lng')::double precision,
    x.position::integer,
    true,
    p_added_by
  from jsonb_array_elements(p_items) with ordinality as x (item, position);
end;
$$;

-- Copies items only: never ticks, notes, dates or who added what.
create function private.copy_items(p_from uuid, p_to uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.items
    (collection_id, id, title, subtitle, section, tags, facts, lat, lng, sort_order, is_custom, added_by)
  select p_to, i.id, i.title, i.subtitle, i.section, i.tags, i.facts, i.lat, i.lng, i.sort_order,
    false, null
  from public.items i where i.collection_id = p_from;
$$;

create function private.copy_as_personal(p_from uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
begin
  insert into public.collections (scope, title, description, kind, form_id, ranked,
    wording_done, wording_todo, wording_noun,
    source_name, source_url, licence, source_retrieved_on, origin_id)
  select 'personal', c.title, c.description, c.kind, c.form_id, c.ranked,
    c.wording_done, c.wording_todo, c.wording_noun,
    c.source_name, c.source_url, c.licence, c.source_retrieved_on,
    c.origin_id
  from public.collections c where c.id = p_from
  returning id into new_id;
  perform private.copy_items(p_from, new_id);
  return new_id;
end;
$$;

-- Rate limits on rows the app inserts directly.
create function private.comments_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.item_collection_id := case when new.tracker_id is not null
    then (select t.collection_id from public.trackers t where t.id = new.tracker_id) end;
  if auth.uid() is not null then
    perform private.rate_limit(auth.uid(), 'comment', 5, interval '1 minute');
    perform private.rate_limit(auth.uid(), 'comment_hour', 60, interval '1 hour');
  end if;
  return new;
end;
$$;
create trigger comments_guard before insert on public.comments
  for each row execute function private.comments_guard();

create function private.reports_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    perform private.rate_limit(auth.uid(), 'report', 20, interval '1 day');
  end if;
  return new;
end;
$$;
create trigger reports_limit before insert on public.reports
  for each row execute function private.reports_limit();

create function private.reward_events_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    perform private.rate_limit(auth.uid(), 'reward', 500, interval '1 day');
  end if;
  return new;
end;
$$;
create trigger reward_events_limit before insert on public.reward_events
  for each row execute function private.reward_events_limit();

-- Account ---------------------------------------------------------------------

-- Whether a username is taken says whether somebody exists, as searching does, so
-- every question about one counts towards the same limit. An error undoes
-- everything a call did, the count included. So wherever a username is looked up:
--   1. the question is counted first;
--   2. everything else that could raise an error comes before the lookup, so an
--      error never says anything about the username;
--   3. "taken" is an answer ('username_unavailable'), never an error.
create function private.is_username_free(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_username ~ '^[a-z0-9_]{3,20}$' and p_username ~ '[a-z]'
    and not private.is_reserved_username(p_username)
    and not exists (select 1 from public.profiles p where p.username = p_username), false);
$$;

create function private.username_available(p_username text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or p_username is null then return false; end if;
  perform private.rate_limit(me, 'search', 60, interval '1 minute');
  return private.is_username_free(p_username);
end;
$$;

-- Creates the profile and the private record together, once the email address
-- has been confirmed. Without it a signed-in person can write nothing.
-- Returns 'ok' or 'username_unavailable'; after the second, nothing is stored.
create function private.complete_sign_up(p_username text, p_display_name text, p_avatar_id text,
  p_age_confirmed boolean, p_terms_version text, p_privacy_version text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not exists (
    select 1 from auth.users u where u.id = me and u.email is not null and u.email_confirmed_at is not null
  ) then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if p_age_confirmed is not true then raise exception 'age_not_confirmed'; end if;
  if exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'already_signed_up';
  end if;
  perform private.rate_limit(me, 'search', 60, interval '1 minute');
  begin
    -- Under a made-up username first, so that anything wrong with the other
    -- details comes to light before the real one is looked up.
    insert into public.profiles (id, username, display_name, avatar_id)
    values (me, 'new_' || substr(md5(gen_random_uuid()::text), 1, 16), btrim(p_display_name), p_avatar_id);
    insert into public.account_private (user_id, age_confirmed, terms_version, privacy_version)
    values (me, true, p_terms_version, p_privacy_version);
    if not private.is_username_free(p_username) then
      raise exception using errcode = 'unique_violation';
    end if;
    update public.profiles set username = p_username where id = me;
  exception when unique_violation then
    return 'username_unavailable';
  end;
  return 'ok';
end;
$$;

-- The two halves of a change of username, for update_profile. First: may I
-- change it, and count the question.
create function private.ask_for_username() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  perform private.rate_check(me, 'username', 3, interval '30 days');
  perform private.rate_limit(me, 'search', 60, interval '1 minute');
end;
$$;

-- Second, and last of all: look it up and take it. An error here means taken.
create function private.take_username(p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if not private.is_username_free(p_username) then
    raise exception using errcode = 'unique_violation';
  end if;
  update public.profiles set username = p_username where id = me;
  insert into private.rate_events (user_id, action) values (me, 'username');
end;
$$;

-- People ----------------------------------------------------------------------

-- The few details needed to show who somebody is beside a comment, a request
-- or a tick, even when the rest of their profile is private. Never the bio or
-- interests, and nothing at all across a block.
create function private.get_profile_cards(p_ids uuid[])
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_user();
  if cardinality(p_ids) > 200 then raise exception 'too_many_requests'; end if;
  return query
    select p.id, p.username, p.display_name, p.avatar_id, p.title_id
    from public.profiles p
    where p.id = any (p_ids) and p.id not in (select private.blocked_ids());
end;
$$;

-- "rac" finds rachel. People with a private profile are found only by typing
-- their whole username. Matches usernames only, never display names or emails.
create function private.search_people(p_query text)
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  q text := lower(btrim(p_query));
begin
  if q !~ '^[a-z0-9_]{2,20}$' then return; end if;
  perform private.rate_limit(me, 'search', 60, interval '1 minute');
  return query
    select p.id, p.username, p.display_name, p.avatar_id, p.title_id
    from public.profiles p
    where p.username like replace(q, '_', '\_') || '%'
      and (p.profile_visibility <> 'private' or p.username = q)
      and p.id <> me
      and p.id not in (select private.blocked_ids())
    order by p.username <> q, p.username
    limit 20;
end;
$$;

-- The same answer whether the person does not exist or a block is in place, so
-- nobody can find out that they have been blocked. If the other person had
-- already asked, the two become friends.
create function private.send_friend_request(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  existing public.friendships%rowtype;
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

-- Only the person who was asked can accept.
create function private.accept_friend_request(p_requester uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  update public.friendships set status = 'accepted', accepted_at = now()
  where requester_id = p_requester and addressee_id = me and status = 'pending'
    and not private.is_blocked_between(me, p_requester);
  if not found then raise exception 'request_not_found'; end if;
end;
$$;

-- Ends any friendship, request or invitation between the two.
create function private.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if p_user = me then raise exception 'cannot_block_yourself'; end if;
  if p_user is null or not exists (select 1 from public.profiles p where p.id = p_user) then
    raise exception 'user_not_found';
  end if;
  insert into public.blocks (blocker_id, blocked_id) values (me, p_user) on conflict do nothing;
  delete from public.friendships f
  where (f.requester_id = me and f.addressee_id = p_user)
     or (f.requester_id = p_user and f.addressee_id = me);
  delete from public.group_invites i
  where (i.invited_by = me and i.invitee_id = p_user) or (i.invited_by = p_user and i.invitee_id = me);
end;
$$;

-- The people I have blocked, so that I can unblock them.
create function private.my_blocked_people()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_id, p.title_id
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid() order by p.username;
$$;

-- Friends we both have. Part of the full profile, so only if I can see that.
create function private.mutual_friends(p_user uuid)
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_id, p.title_id
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = p_user then f.addressee_id else f.requester_id end
  where f.status = 'accepted' and p_user in (f.requester_id, f.addressee_id)
    and p.id in (select private.my_friend_ids())
    and exists (
      select 1 from public.profiles them where them.id = p_user
        and them.id not in (select private.blocked_ids())
        and (them.profile_visibility = 'public'
          or (them.profile_visibility = 'friends' and them.id in (select private.my_friend_ids())))
    )
  order by p.username;
$$;

-- People with friends or interests in common. Private profiles never appear,
-- and interests count only when the profile is public (strangers cannot see
-- them otherwise).
create function private.friend_suggestions()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text,
  mutual_friend_ids uuid[], shared_interests text[])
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
    coalesce(mutual.via, '{}'), coalesce(shared.interests, '{}')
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
  order by coalesce(cardinality(mutual.via), 0) * 3 + coalesce(cardinality(shared.interests), 0) desc,
    p.username
  limit 20;
$$;

-- Groups ----------------------------------------------------------------------

create function private.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  new_id uuid;
begin
  perform private.rate_limit(me, 'group', 20, interval '1 day');
  insert into public.groups (name, owner_id) values (btrim(p_name), me) returning id into new_id;
  insert into public.group_members (group_id, user_id) values (new_id, me);
  return new_id;
end;
$$;

-- Any member can invite their own friends; nobody is added without accepting.
create function private.invite_to_group(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if p_group is null or p_group not in (select private.my_group_ids()) then
    raise exception 'group_not_found';
  end if;
  if p_user is null or p_user not in (select private.my_friend_ids()) then
    raise exception 'not_friends';
  end if;
  if exists (select 1 from public.group_members m where m.group_id = p_group and m.user_id = p_user) then
    raise exception 'already_a_member';
  end if;
  if exists (select 1 from public.group_invites i where i.group_id = p_group and i.invitee_id = p_user) then
    raise exception 'already_invited';
  end if;
  perform private.rate_limit(me, 'group_invite', 30, interval '1 day');
  insert into public.group_invites (group_id, invitee_id, invited_by)
  values (p_group, p_user, me) on conflict do nothing;
end;
$$;

create function private.accept_group_invite(p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  -- Locked so that two people joining at once cannot pass the size limit.
  perform 1 from public.groups g where g.id = p_group for update;
  delete from public.group_invites i where i.group_id = p_group and i.invitee_id = me;
  if not found then raise exception 'invite_not_found'; end if;
  if (select count(*) from public.group_members m where m.group_id = p_group) >= 20 then
    raise exception 'group_full';
  end if;
  insert into public.group_members (group_id, user_id) values (p_group, me) on conflict do nothing;
end;
$$;

-- Hands a group to its longest-standing other member, or deletes it if there
-- is nobody else. Used when an owner leaves or deletes their account.
create function private.hand_over_group(p_group uuid, p_leaving uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  heir uuid;
begin
  select m.user_id into heir from public.group_members m
  where m.group_id = p_group and m.user_id <> p_leaving
  order by m.joined_at, m.user_id limit 1;
  if heir is null then
    delete from public.groups where id = p_group;
  else
    update public.groups set owner_id = heir where id = p_group;
  end if;
end;
$$;

-- Groups I am in or invited to. Somebody only invited learns the name, how many
-- people are in it and who asked them: nothing else.
create function private.my_groups()
returns table (id uuid, name text, my_role text, member_count integer, invited_by uuid)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name,
    case when g.owner_id = auth.uid() then 'owner'
      when g.id in (select private.my_group_ids()) then 'member' else 'invited' end,
    (select count(*)::integer from public.group_members m where m.group_id = g.id),
    (select i.invited_by from public.group_invites i
      where i.group_id = g.id and i.invitee_id = auth.uid())
  from public.groups g
  where g.id in (select private.my_group_ids()) or g.id in (select private.my_invited_group_ids())
  order by g.name, g.id;
$$;

create function private.leave_group(p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if not exists (
    select 1 from public.group_members m where m.group_id = p_group and m.user_id = me
  ) then
    raise exception 'group_not_found';
  end if;
  if exists (select 1 from public.groups g where g.id = p_group and g.owner_id = me) then
    perform private.hand_over_group(p_group, me);
  end if;
  delete from public.group_members where group_id = p_group and user_id = me;
end;
$$;

create function private.remove_group_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if not exists (select 1 from public.groups g where g.id = p_group and g.owner_id = me) then
    raise exception 'group_not_found';
  end if;
  if p_user = me then raise exception 'use_leave_group'; end if;
  delete from public.group_members where group_id = p_group and user_id = p_user;
end;
$$;

-- Lists -----------------------------------------------------------------------

-- p_items is an array of the app's own Item objects. Returns the new list's id.
create function private.create_list(p_title text, p_kind text, p_form_id text, p_ranked boolean,
  p_wording jsonb, p_items jsonb, p_group uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  new_collection uuid;
  new_tracker uuid;
begin
  if p_group is not null and p_group not in (select private.my_group_ids()) then
    raise exception 'group_not_found';
  end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  insert into public.collections (title, kind, form_id, ranked, wording_done, wording_todo, wording_noun)
  values (btrim(p_title), p_kind, p_form_id, coalesce(p_ranked, false),
    coalesce(p_wording ->> 'done', 'done'), coalesce(p_wording ->> 'todo', 'to do'),
    coalesce(p_wording ->> 'noun', 'thing'))
  returning id into new_collection;
  perform private.insert_items(new_collection, p_items, me);
  insert into public.trackers (collection_id, owner_id, group_id, visibility)
  values (new_collection, case when p_group is null then me end, p_group,
    case when p_group is null then 'private' else 'group' end)
  returning id into new_tracker;
  return new_tracker;
end;
$$;

-- Adds one of my lists to a group. The group gets its own copy, with what I have
-- ticked marked as done by me. If the group already has this list, mine is
-- combined with it. Notes, ratings and due dates never go across, and my own
-- copy keeps its own visibility.
create function private.share_list_with_group(p_tracker uuid, p_group uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  mine public.collections%rowtype;
  target uuid;
  target_collection uuid;
begin
  if p_group is null or p_group not in (select private.my_group_ids()) then
    raise exception 'group_not_found';
  end if;
  select c.* into mine from public.trackers t join public.collections c on c.id = t.collection_id
  where t.id = p_tracker and t.owner_id = me;
  if not found then raise exception 'list_not_found'; end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  -- Locked so that two members sharing at once make one group list, not two.
  perform 1 from public.groups g where g.id = p_group for update;

  select t.id, t.collection_id into target, target_collection
  from public.trackers t join public.collections c on c.id = t.collection_id
  where t.group_id = p_group and c.origin_id = mine.origin_id
  order by t.created_at limit 1;
  if target is null then
    target_collection := private.copy_as_personal(mine.id);
    insert into public.trackers (collection_id, group_id, visibility)
    values (target_collection, p_group, 'group') returning id into target;
  end if;

  insert into public.items (collection_id, id, title, subtitle, section, tags, facts, lat, lng,
    sort_order, is_custom, added_by)
  select target_collection, i.id, i.title, i.subtitle, i.section, i.tags, i.facts, i.lat, i.lng,
    i.sort_order, true, me
  from public.items i where i.collection_id = mine.id
  on conflict do nothing;

  insert into public.entries (tracker_id, item_id, status, done_at)
  select target, e.item_id, 'done', e.done_at
  from public.entries e where e.tracker_id = p_tracker and e.status = 'done'
  on conflict (tracker_id, item_id) do update set status = 'done', done_at = excluded.done_at
  where entries.status = 'todo';
  return target;
end;
$$;

-- Saving the same list twice returns the copy already made.
create function private.save_community_list(p_collection uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  existing uuid;
  new_tracker uuid;
begin
  if not exists (
    select 1 from public.collections c
    where c.id = p_collection and c.scope = 'community'
      and c.published_at is not null and c.hidden_at is null
      and (c.author_id is null or c.author_id not in (select private.blocked_ids()))
  ) then
    raise exception 'list_not_found';
  end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  select s.tracker_id into existing from public.community_saves s
  where s.user_id = me and s.collection_id = p_collection;
  if found then return existing; end if;
  insert into public.trackers (collection_id, owner_id)
  values (private.copy_as_personal(p_collection), me) returning id into new_tracker;
  insert into public.community_saves (user_id, collection_id, tracker_id)
  values (me, p_collection, new_tracker);
  return new_tracker;
end;
$$;

-- Publishes a snapshot of my own list's items. No ticks, notes, dates or
-- ratings go with it. Publishing again refreshes the same community list.
-- Group lists cannot be published: other people's additions are in them.
-- What must not go out to everybody: characters that change the direction of
-- text, anywhere; and web addresses in the small print, where nobody expects
-- one. The same as `publish` in the app. Lengths are checked by the tables.
create function private.has_unsafe_text(p_collection uuid, p_title text, p_description text)
returns boolean language sql stable security definer set search_path = '' as $$
  with print as (
    select i.title as main,
      concat_ws(' ', i.subtitle, i.section, array_to_string(i.tags, ' '), i.facts::text) as small
    from public.items i where i.collection_id = p_collection
    union all
    select concat_ws(' ', coalesce(p_title, c.title), p_description),
      concat_ws(' ', c.wording_done, c.wording_todo, c.wording_noun)
    from public.collections c where c.id = p_collection
  )
  select exists (
    select 1 from print
    where main || small ~ '[\u202A-\u202E\u2066-\u2069]' or small ~* '(https?://|www\.)\S'
  );
$$;

-- Somebody's own lists only. A group's list has no owner, so it is not found:
-- the other members' additions are not one person's to publish.
create function private.publish_list(p_tracker uuid, p_title text, p_description text, p_interests text[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  t public.trackers%rowtype;
  source public.collections%rowtype;
  target uuid;
begin
  select * into t from public.trackers x where x.id = p_tracker and x.owner_id = me for update;
  if not found then raise exception 'list_not_found'; end if;
  if not exists (select 1 from public.items i where i.collection_id = t.collection_id) then
    raise exception 'list_is_empty';
  end if;
  if cardinality(p_interests) > 5 then raise exception 'too_many_interests'; end if;
  if private.has_unsafe_text(t.collection_id, p_title, p_description) then raise exception 'unsafe_text'; end if;
  perform private.rate_limit(me, 'publish', 10, interval '1 day');
  select * into source from public.collections c where c.id = t.collection_id;

  if t.published_collection_id is not null then
    update public.collections c set
      title = coalesce(p_title, source.title), description = p_description, kind = source.kind,
      form_id = source.form_id, ranked = source.ranked, wording_done = source.wording_done,
      wording_todo = source.wording_todo, wording_noun = source.wording_noun,
      published_at = coalesce(c.published_at, now())
    where c.id = t.published_collection_id and c.author_id = me and c.hidden_at is null
    returning c.id into target;
    if target is null then raise exception 'list_was_removed'; end if;
    delete from public.items where collection_id = target;
    delete from public.collection_interests where collection_id = target;
  else
    insert into public.collections (scope, title, description, kind, form_id, ranked,
      wording_done, wording_todo, wording_noun, author_id,
      source_name, source_url, licence, source_retrieved_on, origin_id, published_at)
    values ('community', coalesce(p_title, source.title), p_description, source.kind, source.form_id, source.ranked,
      source.wording_done, source.wording_todo, source.wording_noun, me,
      source.source_name, source.source_url, source.licence, source.source_retrieved_on,
      source.origin_id, now())
    returning id into target;
    update public.trackers set published_collection_id = target where id = t.id;
    if exists (select 1 from public.account_private p where p.user_id = me and p.share_activity) then
      insert into public.activity (actor_id, kind, community_list_id) values (me, 'published', target);
    end if;
  end if;

  perform private.copy_items(t.collection_id, target);
  insert into public.collection_interests (collection_id, interest_id)
  select distinct target, x from unnest(p_interests) as x where x is not null;
  return target;
end;
$$;

-- Hides it from everybody else. Copies people already saved are theirs.
create function private.unpublish_list(p_collection uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  update public.collections set published_at = null
  where id = p_collection and scope = 'community' and author_id = me;
  if not found then raise exception 'list_not_found'; end if;
end;
$$;

-- My own published lists: the list each was made from, and how many other people
-- have a copy now. This number is given to nobody else, by any route.
create function private.my_published_lists()
returns table (collection_id uuid, tracker_id uuid, taken_count integer)
language sql stable security definer set search_path = '' as $$
  select c.id,
    (select t.id from public.trackers t
      where t.published_collection_id = c.id and t.owner_id = auth.uid() limit 1),
    (select count(*)::integer from public.community_saves s
      where s.collection_id = c.id and s.user_id <> auth.uid())
  from public.collections c
  where c.author_id = auth.uid() and c.scope = 'community'
  order by c.published_at desc nulls last, c.id;
$$;

-- What the app can call -------------------------------------------------------

create function public.username_available(p_username text) returns boolean
language sql volatile set search_path = '' as $$ select private.username_available(p_username) $$;

create function public.complete_sign_up(p_username text, p_display_name text, p_avatar_id text,
  p_age_confirmed boolean, p_terms_version text, p_privacy_version text) returns text
language sql set search_path = '' as $$
  select private.complete_sign_up(p_username, p_display_name, p_avatar_id, p_age_confirmed,
    p_terms_version, p_privacy_version)
$$;

-- Changes any of my profile in one go: all of it is saved or none. Only the keys
-- sent are changed. Returns 'ok' or 'username_unavailable'; after the second,
-- nothing was changed. No special powers: row-level security applies.
create function public.update_profile(p_changes jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_username boolean := p_changes ? 'username' and not exists (
    select 1 from public.profiles p where p.id = me and p.username = p_changes ->> 'username'
  );
begin
  if new_username then perform private.ask_for_username(); end if;
  begin
    update public.profiles p set
      display_name = case when p_changes ? 'displayName' then p_changes ->> 'displayName' else p.display_name end,
      bio = case when p_changes ? 'bio' then nullif(p_changes ->> 'bio', '') else p.bio end,
      avatar_id = case when p_changes ? 'avatarId' then p_changes ->> 'avatarId' else p.avatar_id end,
      title_id = case when p_changes ? 'titleId' then p_changes ->> 'titleId' else p.title_id end,
      profile_visibility = case when p_changes ? 'profileVisibility'
        then p_changes ->> 'profileVisibility' else p.profile_visibility end
    where p.id = me;
    if not found then raise exception 'not_signed_in' using errcode = '42501'; end if;
    if p_changes ? 'shareActivity' then
      update public.account_private set share_activity = (p_changes ->> 'shareActivity')::boolean
      where user_id = me;
    end if;
    if p_changes ? 'interests' then
      delete from public.profile_interests where user_id = me;
      insert into public.profile_interests (interest_id)
      select distinct x from jsonb_array_elements_text(p_changes -> 'interests') as x;
    end if;
    -- Last: see the note on usernames above.
    if new_username then perform private.take_username(p_changes ->> 'username'); end if;
  exception when unique_violation then
    return 'username_unavailable';
  end;
  return 'ok';
end;
$$;

create function public.get_profile_cards(p_ids uuid[])
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language sql stable set search_path = '' as $$ select * from private.get_profile_cards(p_ids) $$;

create function public.search_people(p_query text)
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language sql set search_path = '' as $$ select * from private.search_people(p_query) $$;

create function public.send_friend_request(p_user uuid) returns text
language sql set search_path = '' as $$ select private.send_friend_request(p_user) $$;

create function public.accept_friend_request(p_requester uuid) returns void
language sql set search_path = '' as $$ select private.accept_friend_request(p_requester) $$;

create function public.block_user(p_user uuid) returns void
language sql set search_path = '' as $$ select private.block_user(p_user) $$;

create function public.my_blocked_people()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language sql stable set search_path = '' as $$ select * from private.my_blocked_people() $$;

create function public.mutual_friends(p_user uuid)
returns table (id uuid, username text, display_name text, avatar_id text, title_id text)
language sql stable set search_path = '' as $$ select * from private.mutual_friends(p_user) $$;

create function public.friend_suggestions()
returns table (id uuid, username text, display_name text, avatar_id text, title_id text,
  mutual_friend_ids uuid[], shared_interests text[])
language sql stable set search_path = '' as $$ select * from private.friend_suggestions() $$;

create function public.my_groups()
returns table (id uuid, name text, my_role text, member_count integer, invited_by uuid)
language sql stable set search_path = '' as $$ select * from private.my_groups() $$;

create function public.create_group(p_name text) returns uuid
language sql set search_path = '' as $$ select private.create_group(p_name) $$;

create function public.invite_to_group(p_group uuid, p_user uuid) returns void
language sql set search_path = '' as $$ select private.invite_to_group(p_group, p_user) $$;

create function public.accept_group_invite(p_group uuid) returns void
language sql set search_path = '' as $$ select private.accept_group_invite(p_group) $$;

create function public.leave_group(p_group uuid) returns void
language sql set search_path = '' as $$ select private.leave_group(p_group) $$;

create function public.remove_group_member(p_group uuid, p_user uuid) returns void
language sql set search_path = '' as $$ select private.remove_group_member(p_group, p_user) $$;

create function public.create_list(p_title text, p_kind text, p_form_id text,
  p_ranked boolean default false, p_wording jsonb default '{}', p_items jsonb default '[]',
  p_group uuid default null) returns uuid
language sql set search_path = '' as $$
  select private.create_list(p_title, p_kind, p_form_id, p_ranked, p_wording, p_items, p_group)
$$;

create function public.share_list_with_group(p_tracker uuid, p_group uuid) returns uuid
language sql set search_path = '' as $$ select private.share_list_with_group(p_tracker, p_group) $$;

create function public.save_community_list(p_collection uuid) returns uuid
language sql set search_path = '' as $$ select private.save_community_list(p_collection) $$;

create function public.publish_list(p_tracker uuid, p_title text default null,
  p_description text default null, p_interests text[] default '{}') returns uuid
language sql set search_path = '' as $$
  select private.publish_list(p_tracker, p_title, p_description, p_interests)
$$;

create function public.unpublish_list(p_collection uuid) returns void
language sql set search_path = '' as $$ select private.unpublish_list(p_collection) $$;

create function public.my_published_lists()
returns table (collection_id uuid, tracker_id uuid, taken_count integer)
language sql stable set search_path = '' as $$ select * from private.my_published_lists() $$;

-- Community browse. Has no special powers: row-level security decides what it
-- can return. Every word must match the start of a word in the title or
-- description, or the text must match an interest's name. Punctuation is
-- dropped, so search syntax cannot be smuggled in.
-- Order: 'new' (the default, and anything unknown), 'a-z', or 'topic' (by first
-- interest, then title). Never by popularity.
create function public.browse_community(p_query text default null, p_interests text[] default null,
  p_sort text default 'new', p_author uuid default null,
  p_limit integer default 20, p_offset integer default 0)
returns setof public.collections
language plpgsql stable set search_path = '' as $$
declare
  words tsquery;
  named text[] := '{}';
begin
  if btrim(coalesce(p_query, '')) <> '' then
    select to_tsquery('simple'::regconfig, string_agg(w || ':*', ' & ')) into words
    from regexp_split_to_table(
      lower(regexp_replace(normalize(left(p_query, 100), NFKD), '[\u0300-\u036f]', '', 'g')),
      '[^[:alnum:]]+') as w where w <> '';
    if words is null then return; end if;
    select coalesce(array_agg(i.id), '{}') into named from public.interests i
    where to_tsvector('simple'::regconfig, i.label) @@ words;
  end if;
  return query
    select c.* from public.collections c
    where c.scope = 'community' and c.published_at is not null and c.hidden_at is null
      and (p_author is null or c.author_id = p_author)
      and (words is null or c.search @@ words or exists (
        select 1 from public.collection_interests ci
        where ci.collection_id = c.id and ci.interest_id = any (named)))
      and (coalesce(cardinality(p_interests), 0) = 0 or exists (
        select 1 from public.collection_interests ci
        where ci.collection_id = c.id and ci.interest_id = any (p_interests)))
    order by
      case when p_sort = 'topic' then (
        select min(i.sort_order) from public.collection_interests ci
        join public.interests i on i.id = ci.interest_id where ci.collection_id = c.id) end,
      case when p_sort in ('a-z', 'topic') then lower(c.title) end,
      c.published_at desc, c.id
    limit least(greatest(coalesce(p_limit, 20), 1), 50)
    offset least(greatest(coalesce(p_offset, 0), 0), 5000);
end;
$$;
