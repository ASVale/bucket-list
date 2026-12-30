-- 0011 The shortlist, and going back.

-- The shortlist ----------------------------------------------------------------
--
-- On a ready-made set the owner, or a group between them, chooses what to do
-- next. It goes with queue_position on the same row, so the rules in 0005 cover
-- it: the owner or the group's members read and write it, and somebody else
-- looking at a shared list sees only rows that are done, which are never on it.

alter table public.entries add column shortlisted boolean not null default false;
grant insert (shortlisted), update (shortlisted) on public.entries to authenticated;

create function private.entries_leave_shortlist() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.shortlisted := false;
  return new;
end;
$$;
-- Nothing done is on it. Cleared rather than refused, so that a tick need not mention it.
create trigger entries_leave_shortlist before insert or update on public.entries
  for each row when (new.status = 'done' and new.shortlisted)
  execute function private.entries_leave_shortlist();

-- Going back -------------------------------------------------------------------
--
-- Later visits to something done: a day and, if the person likes, a comment. In
-- a table of their own for the reason notes are: a friend may read the tick, and
-- only the writer may read this, however the list is shared. Pictures stay on
-- the device and have no column here. A visit is not a tick: nothing counts it.
create table public.entry_visits (
  tracker_id uuid not null,
  item_id text not null,
  -- Filled in by a trigger, like that of a note.
  collection_id uuid not null,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9._:-]{1,100}$'),
  visited_at timestamptz not null check (visited_at >= '1900-01-01'),
  body text check (char_length(body) between 1 and 2000),
  updated_at timestamptz not null default now(),
  primary key (tracker_id, item_id, author_id, id),
  foreign key (tracker_id, collection_id)
    references public.trackers (id, collection_id) on delete cascade,
  foreign key (collection_id, item_id)
    references public.items (collection_id, id) on delete cascade
);
create index entry_visits_item_idx on public.entry_visits (collection_id, item_id);
create index entry_visits_author_idx on public.entry_visits (author_id);
alter table public.entry_visits enable row level security;

create function private.entry_visits_guard() returns trigger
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
    if not found then raise exception 'not_done_yet'; end if;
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
create trigger entry_visits_guard before insert or update on public.entry_visits
  for each row execute function private.entry_visits_guard();

-- The same as for notes (0005).
revoke all on public.entry_visits from public, anon, authenticated;
grant select, delete on public.entry_visits to authenticated;
grant insert (tracker_id, item_id, id, visited_at, body) on public.entry_visits to authenticated;
grant update (tracker_id, item_id, id, visited_at, body) on public.entry_visits to authenticated;
create policy entry_visits_select on public.entry_visits for select to authenticated
  using (author_id = (select auth.uid()));
create policy entry_visits_insert on public.entry_visits for insert to authenticated with check (
  author_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids())
);
create policy entry_visits_update on public.entry_visits for update to authenticated
  using (author_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids()))
  with check (author_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids()));
create policy entry_visits_delete on public.entry_visits for delete to authenticated
  using (author_id = (select auth.uid()));

-- The export of 0007 with the visits put in and nothing else changed. Deleting an
-- account takes them with it, because they hang on the profile.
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

revoke execute on function private.entries_leave_shortlist(), private.entry_visits_guard()
  from public, anon, authenticated;
