-- 0014 Which lists somebody looks back on.
--
-- What is done on a list goes on the person's calendar and into their Wrapped, or
-- does not. The app guesses from the list's name until they say. It is one person's
-- own say, so it is in a row of theirs and not on `trackers`: a group's list has one
-- of those between its members, and one member's choice must not be another's.

create table public.look_back_choices (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tracker_id uuid not null references public.trackers (id) on delete cascade,
  look_back boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, tracker_id)
);
create index look_back_choices_tracker_idx on public.look_back_choices (tracker_id);
create trigger look_back_choices_touch before update on public.look_back_choices
  for each row execute function private.touch_updated_at();
alter table public.look_back_choices enable row level security;

grant select, delete on public.look_back_choices to authenticated;
grant insert (tracker_id, look_back), update (look_back) on public.look_back_choices to authenticated;

-- Read and changed by the person whose choice it is and by nobody else, those they share the
-- list with included. Made only about their own lists and their groups'.
create policy look_back_choices_select on public.look_back_choices for select to authenticated
  using (user_id = (select auth.uid()));
create policy look_back_choices_insert on public.look_back_choices for insert to authenticated
  with check (user_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids()));
create policy look_back_choices_update on public.look_back_choices for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids()));
create policy look_back_choices_delete on public.look_back_choices for delete to authenticated
  using (user_id = (select auth.uid()));

-- As 0012, with these choices.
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
