-- 0007 Personal data rights: export, account deletion, retention. Ends with the
-- function permissions, which must come last.

-- Runs whenever a profile is removed, by whatever route (the app, the Supabase
-- dashboard, an administrator). Foreign keys then remove the rest:
--   deleted      profile, account data, interests, friendships, blocks, own
--                lists with their items, ticks, notes and comments; notes and
--                comments written on other people's lists; community lists they
--                published; activity, rewards, saves, invitations, memberships
--   anonymised   ticks on a group's list (the tick stays, the name goes),
--                items added to a group's list, moderation reports
create function private.before_profile_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owned uuid;
begin
  for owned in select g.id from public.groups g where g.owner_id = old.id loop
    perform private.hand_over_group(owned, old.id);
  end loop;
  -- Keep that a report happened; drop everything written about or by them.
  update public.reports set details = null, evidence = null
  where reporter_id = old.id or reported_user_id = old.id;
  return old;
end;
$$;
create trigger profiles_before_delete before delete on public.profiles
  for each row execute function private.before_profile_delete();

-- The username must be typed again, so that one stray call cannot do this.
create function private.delete_my_account(p_confirm_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  if not exists (
    select 1 from public.profiles p where p.id = me and p.username = p_confirm_username
  ) then
    raise exception 'confirmation_does_not_match';
  end if;
  -- Removes the sign-in and email address; everything else follows from it.
  delete from auth.users where id = me;
  if exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'delete_failed';
  end if;
end;
$$;

-- Stops part way through signing up, for instance because the person is under 16.
-- The email address goes at once, with the only other thing held at that point:
-- the times of anything rate-limited. Refused once sign-up is finished, so that
-- it can never stand in for delete_my_account and its confirmation.
create function private.abandon_sign_up() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'already_signed_up';
  end if;
  delete from auth.users where id = me;
end;
$$;

-- Everything held about the caller, and nothing written by anybody else.
-- Friends and people blocked appear by username only, because the list of them
-- is the caller's own data.
create function private.export_my_data() returns jsonb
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

-- Deletes what is no longer needed. Schedule it daily (see supabase/README.md).
create function private.run_retention() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.rate_events where created_at < now() - interval '31 days';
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

create function public.delete_my_account(p_confirm_username text) returns void
language sql set search_path = '' as $$ select private.delete_my_account(p_confirm_username) $$;

create function public.abandon_sign_up() returns void
language sql set search_path = '' as $$ select private.abandon_sign_up() $$;

create function public.export_my_data() returns jsonb
language sql set search_path = '' as $$ select private.export_my_data() $$;

-- Function permissions --------------------------------------------------------
-- Take everything away, then allow exactly what the app and the policies use.

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on all functions in schema public to authenticated;

grant execute on function
  private.my_friend_ids(), private.blocked_ids(), private.my_group_ids(),
  private.my_invited_group_ids(), private.my_owned_group_ids(),
  private.sharing_friend_ids(), private.my_tracker_ids(), private.my_collection_ids(),
  private.username_available(text), private.is_clean_name(text),
  private.complete_sign_up(text, text, text, boolean, text, text), private.abandon_sign_up(),
  private.ask_for_username(), private.take_username(text),
  private.my_reported_comment_ids(), private.my_reported_list_ids(),
  private.my_blocked_people(), private.mutual_friends(uuid), private.friend_suggestions(),
  private.my_groups(), private.my_published_lists(),
  private.get_profile_cards(uuid[]),
  private.search_people(text),
  private.send_friend_request(uuid),
  private.accept_friend_request(uuid),
  private.block_user(uuid),
  private.create_group(text),
  private.invite_to_group(uuid, uuid),
  private.accept_group_invite(uuid),
  private.leave_group(uuid),
  private.remove_group_member(uuid, uuid),
  private.create_list(text, text, text, boolean, jsonb, jsonb, uuid),
  private.share_list_with_group(uuid, uuid),
  private.save_community_list(uuid),
  private.publish_list(uuid, text, text, text[]),
  private.unpublish_list(uuid),
  private.delete_my_account(text),
  private.export_my_data()
to authenticated;
