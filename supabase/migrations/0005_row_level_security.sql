-- 0005 Who can read and write each row. Default deny: anything not listed here
-- is refused. `anon` (not signed in) is granted nothing at all.
--
-- Two locks on every write:
--   grants    which COLUMNS the app may send (identity columns are left out)
--   policies  which ROWS it may touch
--
-- The private.*_ids() helpers are "security definer" because a policy that
-- read these tables directly would call itself for ever. Each takes no input
-- and answers only about the signed-in user. They are written as
-- `x in (select helper())` so Postgres runs them once per query, not per row.

create function private.my_friend_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  from public.friendships f
  where f.status = 'accepted' and auth.uid() in (f.requester_id, f.addressee_id);
$$;

-- People I blocked and people who blocked me.
create function private.blocked_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select b.blocked_id from public.blocks b where b.blocker_id = auth.uid()
  union
  select b.blocker_id from public.blocks b where b.blocked_id = auth.uid();
$$;

create function private.my_group_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.group_id from public.group_members m where m.user_id = auth.uid();
$$;

create function private.my_invited_group_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select i.group_id from public.group_invites i where i.invitee_id = auth.uid();
$$;

create function private.my_owned_group_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select g.id from public.groups g where g.owner_id = auth.uid();
$$;

-- Friends whose activity I may see: they share it, and their profile is not
-- private.
create function private.sharing_friend_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select p.user_id from public.account_private p
  join public.profiles f on f.id = p.user_id and f.profile_visibility <> 'private'
  where p.share_activity and p.user_id in (select private.my_friend_ids());
$$;

-- What I reported disappears for me.
create function private.my_reported_comment_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select r.comment_id from public.reports r
  where r.reporter_id = auth.uid() and r.comment_id is not null;
$$;

create function private.my_reported_list_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select r.community_list_id from public.reports r
  where r.reporter_id = auth.uid() and r.community_list_id is not null;
$$;

-- Lists I may change: my own and my groups'.
create function private.my_tracker_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select t.id from public.trackers t where t.owner_id = auth.uid()
  union all
  select t.id from public.trackers t where t.group_id in (select private.my_group_ids());
$$;

create function private.my_collection_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select t.collection_id from public.trackers t where t.id in (select private.my_tracker_ids());
$$;

grant execute on function
  private.my_friend_ids(), private.blocked_ids(), private.my_group_ids(),
  private.my_invited_group_ids(), private.my_owned_group_ids(),
  private.sharing_friend_ids(), private.my_tracker_ids(), private.my_collection_ids(),
  private.my_reported_comment_ids(), private.my_reported_list_ids()
to authenticated;

-- Clear anything a project's older defaults may have granted, then grant.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema private from anon, authenticated;
grant all on all tables in schema public to service_role;

-- People ---------------------------------------------------------------------

grant select on public.profiles to authenticated;
grant update (display_name, avatar_id, title_id, bio, profile_visibility)
  on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or (
    id not in (select private.blocked_ids())
    and (
      profile_visibility = 'public'
      or (profile_visibility = 'friends' and id in (select private.my_friend_ids()))
    )
  )
);
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.account_private to authenticated;
grant update (share_activity, notification_settings) on public.account_private to authenticated;
create policy account_private_select on public.account_private for select to authenticated
  using (user_id = (select auth.uid()));
create policy account_private_update on public.account_private for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.interests to authenticated;
create policy interests_select on public.interests for select to authenticated using (true);

grant select, delete on public.profile_interests to authenticated;
grant insert (interest_id) on public.profile_interests to authenticated;
create policy profile_interests_select on public.profile_interests for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = user_id));
create policy profile_interests_insert on public.profile_interests for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy profile_interests_delete on public.profile_interests for delete to authenticated
  using (user_id = (select auth.uid()));

-- Requests are sent and accepted through functions (0006). Either person may
-- delete the row: that cancels, declines or unfriends.
grant select, delete on public.friendships to authenticated;
create policy friendships_select on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
create policy friendships_delete on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

-- Only the person who blocked can see the block.
grant select, delete on public.blocks to authenticated;
create policy blocks_select on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy blocks_delete on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- Groups ---------------------------------------------------------------------

grant select, delete on public.groups to authenticated;
grant update (name) on public.groups to authenticated;
create policy groups_select on public.groups for select to authenticated using (
  id in (select private.my_group_ids()) or id in (select private.my_invited_group_ids())
);
create policy groups_update on public.groups for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy groups_delete on public.groups for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.group_members to authenticated;
create policy group_members_select on public.group_members for select to authenticated using (
  group_id in (select private.my_group_ids())
  and user_id not in (select private.blocked_ids())
);

grant select, delete on public.group_invites to authenticated;
create policy group_invites_select on public.group_invites for select to authenticated using (
  invitee_id = (select auth.uid())
  or (
    group_id in (select private.my_group_ids())
    and invitee_id not in (select private.blocked_ids())
  )
);
-- Turned down by the person invited; withdrawn by the inviter or the owner.
create policy group_invites_delete on public.group_invites for delete to authenticated using (
  (select auth.uid()) in (invitee_id, invited_by)
  or group_id in (select private.my_owned_group_ids())
);

-- Lists ----------------------------------------------------------------------

grant select, delete on public.trackers to authenticated;
grant update (visibility, target_on, target_set_on, rounds) on public.trackers to authenticated;
create policy trackers_select on public.trackers for select to authenticated using (
  owner_id = (select auth.uid())
  or group_id in (select private.my_group_ids())
  or (visibility = 'public' and owner_id not in (select private.blocked_ids()))
  or (
    visibility = 'friends'
    and owner_id in (select private.my_friend_ids())
    and owner_id not in (select private.blocked_ids())
  )
);
create policy trackers_update on public.trackers for update to authenticated
  using (owner_id = (select auth.uid()) or group_id in (select private.my_group_ids()))
  with check (owner_id = (select auth.uid()) or group_id in (select private.my_group_ids()));
-- A group's list can be deleted only by the group's owner.
create policy trackers_delete on public.trackers for delete to authenticated
  using (owner_id = (select auth.uid()) or group_id in (select private.my_owned_group_ids()));

grant select, delete on public.collections to authenticated;
grant update (title, description, kind, form_id, ranked, wording_done, wording_todo, wording_noun)
  on public.collections to authenticated;
create policy collections_select on public.collections for select to authenticated using (
  (
    scope = 'community' and published_at is not null and hidden_at is null
    and (author_id is null or author_id not in (select private.blocked_ids()))
    and id not in (select private.my_reported_list_ids())
  )
  or author_id = (select auth.uid())
  or (scope = 'personal' and exists (
    select 1 from public.trackers t where t.collection_id = collections.id
  ))
);
create policy collections_update on public.collections for update to authenticated
  using (scope = 'personal' and id in (select private.my_collection_ids()))
  with check (scope = 'personal' and id in (select private.my_collection_ids()));
create policy collections_delete on public.collections for delete to authenticated
  using (scope = 'community' and author_id = (select auth.uid()) and hidden_at is null);

grant select on public.collection_interests to authenticated;
create policy collection_interests_select on public.collection_interests for select to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id));

-- Only a personal list's items can be changed; my_collection_ids() never
-- includes a community list.
grant select, delete on public.items to authenticated;
grant insert (collection_id, id, title, subtitle, section, tags, facts, lat, lng, sort_order)
  on public.items to authenticated;
grant update (collection_id, id, title, subtitle, section, tags, facts, lat, lng, sort_order)
  on public.items to authenticated;
create policy items_select on public.items for select to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id));
create policy items_insert on public.items for insert to authenticated with check (
  collection_id in (select private.my_collection_ids()) and added_by = (select auth.uid())
);
create policy items_update on public.items for update to authenticated
  using (collection_id in (select private.my_collection_ids()))
  with check (collection_id in (select private.my_collection_ids()));
create policy items_delete on public.items for delete to authenticated
  using (collection_id in (select private.my_collection_ids()));

-- The key columns are updatable only because the Supabase client's "upsert"
-- re-sends them; the entries_guard trigger refuses any change to them.
grant select, delete on public.entries to authenticated;
grant insert (tracker_id, item_id, status, done_at, due_on, due_at, sentiment, rating_position, queue_position)
  on public.entries to authenticated;
grant update (tracker_id, item_id, status, done_at, due_on, due_at, sentiment, rating_position, queue_position)
  on public.entries to authenticated;
-- Viewers of a shared list see what is done. What is still to do, with its due
-- dates and order, stays with the people whose list it is.
create policy entries_select on public.entries for select to authenticated using (
  tracker_id in (select private.my_tracker_ids())
  or (status = 'done' and exists (select 1 from public.trackers t where t.id = tracker_id))
);
create policy entries_insert on public.entries for insert to authenticated with check (
  tracker_id in (select private.my_tracker_ids())
  and (done_by is null or done_by = (select auth.uid()))
);
create policy entries_update on public.entries for update to authenticated
  using (tracker_id in (select private.my_tracker_ids()))
  with check (tracker_id in (select private.my_tracker_ids()));
create policy entries_delete on public.entries for delete to authenticated
  using (tracker_id in (select private.my_tracker_ids()));

grant select, delete on public.entry_notes to authenticated;
grant insert (tracker_id, item_id, body) on public.entry_notes to authenticated;
grant update (tracker_id, item_id, body) on public.entry_notes to authenticated;
create policy entry_notes_select on public.entry_notes for select to authenticated
  using (author_id = (select auth.uid()));
create policy entry_notes_insert on public.entry_notes for insert to authenticated with check (
  author_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids())
);
create policy entry_notes_update on public.entry_notes for update to authenticated
  using (author_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids()))
  with check (author_id = (select auth.uid()) and tracker_id in (select private.my_tracker_ids()));
create policy entry_notes_delete on public.entry_notes for delete to authenticated
  using (author_id = (select auth.uid()));

-- Social ---------------------------------------------------------------------

-- A friend's save shows if the copy they made is visible to me ("friends doing
-- this list"). Nobody else's does, or counting the rows would show how popular
-- a list is.
grant select on public.community_saves to authenticated;
create policy community_saves_select on public.community_saves for select to authenticated using (
  user_id = (select auth.uid())
  or (
    user_id in (select private.my_friend_ids())
    and exists (select 1 from public.trackers t where t.id = tracker_id)
  )
);

grant select, delete on public.comments to authenticated;
grant insert (tracker_id, item_id, community_list_id, body) on public.comments to authenticated;
create policy comments_select on public.comments for select to authenticated using (
  author_id = (select auth.uid())
  or (
    hidden_at is null
    and author_id not in (select private.blocked_ids())
    and id not in (select private.my_reported_comment_ids())
    and (
      exists (select 1 from public.trackers t where t.id = tracker_id)
      or exists (select 1 from public.collections c where c.id = community_list_id)
    )
  )
);
create policy comments_insert on public.comments for insert to authenticated with check (
  author_id = (select auth.uid())
  and (
    exists (select 1 from public.trackers t where t.id = tracker_id)
    or exists (
      select 1 from public.collections c
      where c.id = community_list_id and c.scope = 'community'
        and c.published_at is not null and c.hidden_at is null
    )
  )
);
-- The author, or the person whose list it is on.
create policy comments_delete on public.comments for delete to authenticated using (
  author_id = (select auth.uid())
  or exists (
    select 1 from public.trackers t where t.id = tracker_id
      and (t.owner_id = (select auth.uid()) or t.group_id in (select private.my_owned_group_ids()))
  )
  or exists (
    select 1 from public.collections c
    where c.id = community_list_id and c.author_id = (select auth.uid())
  )
);

grant select, delete on public.activity to authenticated;
create policy activity_select on public.activity for select to authenticated using (
  actor_id = (select auth.uid())
  or (
    actor_id not in (select private.blocked_ids())
    and actor_id in (select private.sharing_friend_ids())
    and (tracker_id is null or exists (select 1 from public.trackers t where t.id = tracker_id))
    and (community_list_id is null
      or exists (select 1 from public.collections c where c.id = community_list_id))
  )
);
create policy activity_delete on public.activity for delete to authenticated
  using (actor_id = (select auth.uid()));

-- The reporter sees their own report but not the evidence, nor who the
-- reported person turned out to be.
grant select (id, reporter_id, comment_id, community_list_id, tracker_id, target_kind,
  reason, details, status, created_at) on public.reports to authenticated;
grant insert (comment_id, community_list_id, tracker_id, reported_user_id, reason, details)
  on public.reports to authenticated;
create policy reports_select on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));
create policy reports_insert on public.reports for insert to authenticated with check (
  reporter_id = (select auth.uid())
  and reported_user_id is distinct from (select auth.uid())
  and case target_kind
    when 'comment' then exists (select 1 from public.comments c where c.id = comment_id)
    when 'community_list' then exists (select 1 from public.collections c where c.id = community_list_id)
    when 'list' then exists (select 1 from public.trackers t where t.id = tracker_id)
    else reported_user_id is not null
  end
);

grant select on public.reward_events to authenticated;
grant insert (kind, ref, points) on public.reward_events to authenticated;
create policy reward_events_select on public.reward_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy reward_events_insert on public.reward_events for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Internal: nobody but the database itself.
create policy rate_events_nobody on private.rate_events for all to authenticated
  using (false) with check (false);
