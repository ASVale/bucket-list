-- 0016 What a group sees that its members thought, and lists that are Private.
--
-- The people in a group see each other's ratings and notes: on its lists, and on lists of
-- their own that are linked to those. Friends and the public still never see a note.
-- 'groups' is what a list of somebody's own starts as. 'private' tells nobody anything;
-- a group's tick still reaches it. The rules are those of src/core/social/told.ts.

-- Who can see it ------------------------------------------------------------------------

-- Not a word, a tick or a date leaves a 'private' list. One that is for 'groups' cannot be
-- opened by anybody else either: can_see_list() and shared_lists() name who may, and this
-- is not among them. What a group is told of it comes from the two functions below.
alter table public.trackers drop constraint trackers_visibility_check;
alter table public.trackers add constraint trackers_visibility_check
  check (visibility in ('private', 'groups', 'friends', 'group', 'public'));
alter table public.trackers alter column visibility set default 'groups';

-- Until now 'private' was how every list began, and groups were told of it all the same.
-- Whoever had said that a list of theirs was to be kept apart from a group's meant it.
update public.trackers t set visibility = 'groups'
where t.visibility = 'private' and not exists (
  select 1 from public.group_list_links l
  join public.trackers g on g.id = l.group_tracker_id
  join public.collections theirs on theirs.id = g.collection_id
  join public.collections mine on mine.id = t.collection_id
  where l.user_id = t.owner_id and l.personal_tracker_id is null and theirs.origin_id = mine.origin_id);

-- What groups are not told ------------------------------------------------------------------

-- held: written while the app still said that nobody would see it. 'unasked' until whoever
-- wrote it has been asked, and 'kept' if they would rather keep it to themselves.
-- copied: not written here, but on the other of two linked lists. A group is told of it from
-- there. So a list made private takes back all that came from it, and what was written in
-- one group is not told to another.
alter table public.entry_notes
  add column held text default 'unasked' check (held in ('unasked', 'kept')),
  add column copied boolean not null default false;
alter table public.entry_notes alter column held drop default;
alter table public.group_ratings
  add column held text default 'unasked' check (held in ('unasked', 'kept')),
  add column copied boolean not null default false;
alter table public.group_ratings alter column held drop default;
alter table public.entries
  add column rating_held text check (rating_held in ('unasked', 'kept')),
  add column rating_copied boolean not null default false;
update public.entries set rating_held = 'unasked' where sentiment is not null;

grant insert (held, copied), update (held, copied) on public.entry_notes to authenticated;
grant insert (held, copied), update (held, copied) on public.group_ratings to authenticated;
grant insert (rating_held, rating_copied), update (rating_held, rating_copied) on public.entries to authenticated;

-- The marks are about a rating, and go with it. The name puts this after entries_no_group_rating.
create function private.entries_rating_marks() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.rating_held := null;
  new.rating_copied := false;
  return new;
end;
$$;
create trigger entries_rating_marks before insert or update on public.entries
  for each row when (new.sentiment is null and (new.rating_held is not null or new.rating_copied))
  execute function private.entries_rating_marks();

-- What the group sees ---------------------------------------------------------------------------

-- How each member rated what is on a group's list, and what they wrote about it. Written on
-- the group's list, or failing that on the member's own that is linked to it, unless that is
-- private. For its members only, and never to or from anybody blocked. A score is read off
-- the whole of the band on the list it was given on, as src/core/rating.ts does.
create function private.group_words(p_tracker uuid)
returns table (item_id text, user_id uuid, note text, sentiment text, score numeric)
language sql stable security definer set search_path = '' as $$
  with members as (
    select m.user_id, t.id as group_list, t.collection_id, own.id as own_list
    from public.trackers t
    join public.group_members m on m.group_id = t.group_id
    left join public.trackers own on own.id = private.linked_list(m.user_id, t.id)
      and own.visibility in ('groups', 'friends', 'public')
    where t.id = p_tracker and t.group_id in (select private.my_group_ids())
      and m.user_id not in (select private.blocked_ids())
  ), notes as (
    select distinct on (m.user_id, n.item_id) m.user_id, n.item_id, n.body
    from members m
    join public.entry_notes n on n.author_id = m.user_id and n.tracker_id in (m.group_list, m.own_list)
    where n.held is null and not n.copied
    order by m.user_id, n.item_id, n.tracker_id = m.group_list desc
  ), rated as (
    select m.user_id, r.item_id, r.sentiment, r.rating_position, true as in_group, r.held is null and not r.copied as told
    from members m
    join public.group_ratings r on r.tracker_id = m.group_list and r.user_id = m.user_id
    join public.entries e on e.tracker_id = r.tracker_id and e.item_id = r.item_id and e.status = 'done'
    union all
    select m.user_id, e.item_id, e.sentiment, e.rating_position, false, e.rating_held is null and not e.rating_copied
    from members m
    join public.entries e on e.tracker_id = m.own_list and e.status = 'done' and e.sentiment is not null
  ), scored as (
    select r.*,
      row_number() over (partition by r.user_id, r.in_group, r.sentiment order by r.rating_position nulls last, r.item_id) - 1 as place,
      count(*) over (partition by r.user_id, r.in_group, r.sentiment) as together,
      case r.sentiment when 'loved' then 10 when 'liked' then 7 else 4 end as best
    from rated r
  ), ratings as (
    select distinct on (s.user_id, s.item_id) s.user_id, s.item_id, s.sentiment,
      greatest(round(s.best - 3.0 * s.place / s.together, 1), s.best - 2.9) as score
    from scored s where s.told
    order by s.user_id, s.item_id, s.in_group desc
  )
  select i.id, m.user_id, n.body, r.sentiment, r.score
  from members m
  join public.items i on i.collection_id = m.collection_id
  left join notes n on n.user_id = m.user_id and n.item_id = i.id
  left join ratings r on r.user_id = m.user_id and r.item_id = i.id
  where n.body is not null or r.sentiment is not null
  order by i.sort_order, i.id, m.user_id;
$$;
create function public.group_words(p_tracker uuid)
returns table (item_id text, user_id uuid, note text, sentiment text, score numeric)
language sql stable set search_path = '' as $$ select * from private.group_words(p_tracker) $$;

-- As 0015, but a private list says nothing of what is done on it.
create or replace function private.group_done_themselves(p_tracker uuid)
returns table (item_id text, user_id uuid, done_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.item_id, m.user_id, e.done_at
  from public.trackers t
  join public.group_members m on m.group_id = t.group_id
  join public.trackers own on own.id = private.linked_list(m.user_id, t.id)
    and own.visibility in ('groups', 'friends', 'public')
  join public.entries e on e.tracker_id = own.id
    and e.status = 'done' and e.via_group is null and e.done_by = m.user_id
  join public.items i on i.collection_id = t.collection_id and i.id = e.item_id
  where t.id = p_tracker and t.group_id in (select private.my_group_ids())
    and m.user_id not in (select private.blocked_ids())
  order by e.item_id, e.done_at, m.user_id;
$$;

-- Changing who can see it ----------------------------------------------------------------------

-- Made private, a list takes back the copies that the app had put on a group's list. They
-- were not being shown from there, and what was written there itself is not touched. Opened
-- again, it goes with the groups' lists that it had been kept apart from.
create function private.list_opened_or_closed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.visibility = 'private' then
    delete from public.entry_notes n
    where n.author_id = new.owner_id and n.copied and n.tracker_id in (
      select g.id from public.trackers g join public.group_members m on m.group_id = g.group_id
      where m.user_id = new.owner_id and private.linked_list(new.owner_id, g.id) = new.id);
    delete from public.group_ratings r
    where r.user_id = new.owner_id and r.copied and r.tracker_id in (
      select g.id from public.trackers g join public.group_members m on m.group_id = g.group_id
      where m.user_id = new.owner_id and private.linked_list(new.owner_id, g.id) = new.id);
    return null;
  end if;
  delete from public.group_list_links l using public.trackers g, public.collections theirs, public.collections mine
  where l.user_id = new.owner_id and l.personal_tracker_id is null and g.id = l.group_tracker_id
    and theirs.id = g.collection_id and mine.id = new.collection_id and theirs.origin_id = mine.origin_id;
  perform private.catch_up(new.owner_id, g.id, new.id)
  from public.trackers g join public.group_members m on m.group_id = g.group_id and m.user_id = new.owner_id
  where private.linked_list(new.owner_id, g.id) = new.id;
  return null;
end;
$$;
create trigger trackers_opened_or_closed after update of visibility on public.trackers
  for each row when (new.owner_id is not null and new.visibility <> old.visibility
    and 'private' in (new.visibility, old.visibility))
  execute function private.list_opened_or_closed();

-- They have been asked about what they wrote before: show it to their groups, or never.
-- Anything but a plain yes keeps it, on every list. A yes leaves what is on a Private list as it
-- is, which they were not asked about. Has no special powers: it changes what is the caller's own.
create function public.answer_older_words(p_share boolean) returns void
language plpgsql set search_path = '' as $$
declare
  answer text := case when p_share then null else 'kept' end;
  leave uuid[] := case when p_share
    then array(select t.id from public.trackers t where t.owner_id = auth.uid() and t.visibility = 'private') else '{}' end;
begin
  update public.entry_notes set held = answer
  where author_id = auth.uid() and held = 'unasked' and tracker_id <> all (leave);
  update public.group_ratings set held = answer where user_id = auth.uid() and held = 'unasked';
  update public.entries set rating_held = answer
  where rating_held = 'unasked' and tracker_id <> all (leave)
    and tracker_id in (select t.id from public.trackers t where t.owner_id = auth.uid());
end;
$$;

-- As before, with the new choice and the marks ----------------------------------------------------

-- As 0006, but a new list is for its owner's groups.
create or replace function private.create_list(p_title text, p_kind text, p_form_id text, p_ranked boolean,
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
    case when p_group is null then 'groups' else 'group' end)
  returning id into new_tracker;
  return new_tracker;
end;
$$;

-- As 0015. What goes from a group's list to somebody's own is a copy there, so no other
-- group is told of it; and what was held back still is.
create or replace function private.copy_words(p_user uuid, p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.entry_notes (tracker_id, item_id, author_id, body, held, copied)
  select p_to, n.item_id, p_user, n.body, n.held, true
  from public.entry_notes n
  join public.trackers t on t.id = p_to
  join public.items i on i.collection_id = t.collection_id and i.id = n.item_id
  where n.tracker_id = p_from and n.author_id = p_user
  -- Written on both before they were linked.
  on conflict (tracker_id, item_id, author_id) do update
    set body = entry_notes.body || E'\n\n' || excluded.body, copied = true,
      held = coalesce(entry_notes.held, excluded.held)
    where strpos(entry_notes.body, excluded.body) = 0
      and char_length(entry_notes.body) + char_length(excluded.body) <= 1998;

  insert into public.entry_visits (tracker_id, item_id, author_id, id, visited_at, body)
  select p_to, v.item_id, p_user, v.id, v.visited_at, v.body
  from public.entry_visits v
  join public.entries e on e.tracker_id = p_to and e.item_id = v.item_id and e.status = 'done'
  where v.tracker_id = p_from and v.author_id = p_user
  on conflict do nothing;

  update public.entries e set sentiment = r.sentiment, rating_position = r.rating_position,
    rating_held = r.held, rating_copied = true
  from public.group_ratings r
  where r.tracker_id = p_from and r.user_id = p_user
    and e.tracker_id = p_to and e.item_id = r.item_id and e.status = 'done' and e.sentiment is null;
end;
$$;

-- As 0015. What is kept on leaving a group is private; one asked for is for their groups.
drop function private.copy_group_list(uuid, uuid);
create function private.copy_group_list(p_user uuid, p_group_tracker uuid, p_visibility text default 'private')
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  source public.trackers%rowtype;
  made uuid;
begin
  select t.* into source from public.trackers t where t.id = p_group_tracker;
  insert into public.trackers (collection_id, owner_id, visibility, target_on, target_set_on, rounds)
  values (private.copy_as_personal(source.collection_id), p_user, p_visibility, source.target_on, source.target_set_on, source.rounds)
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

create or replace function private.keep_personal_copy(p_tracker uuid) returns uuid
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
  kept := private.copy_group_list(me, p_tracker, 'groups');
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

-- As 0015, with the marks on notes and ratings.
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
        'sentiment', r.sentiment, 'rating_position', r.rating_position,
        'kept_from_groups', r.held, 'copied', r.copied, 'updated_at', r.updated_at))
      from public.group_ratings r where r.user_id = me), '[]'),
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object('tracker_id', n.tracker_id, 'item_id', n.item_id,
        'body', n.body, 'kept_from_groups', n.held, 'copied', n.copied, 'updated_at', n.updated_at))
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
  private.entries_rating_marks(), private.group_words(uuid), private.list_opened_or_closed(),
  private.copy_group_list(uuid, uuid, text),
  public.group_words(uuid), public.answer_older_words(boolean)
from public, anon, authenticated;
grant execute on function
  private.group_words(uuid), public.group_words(uuid), public.answer_older_words(boolean)
to authenticated;
