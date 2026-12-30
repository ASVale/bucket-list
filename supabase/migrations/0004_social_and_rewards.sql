-- 0004 Saved community lists, comments, activity, reports, reward events.

create table public.community_saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  -- The copy that was made. Deleting the copy removes the save.
  tracker_id uuid not null references public.trackers (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, collection_id)
);
create index community_saves_collection_idx on public.community_saves (collection_id);
create index community_saves_tracker_idx on public.community_saves (tracker_id);
alter table public.community_saves enable row level security;

-- No total is stored anywhere. How often a list has been taken is told to its
-- author only (my_published_lists, 0006), and lists are never ranked by it.

-- A comment is on one item of a shared list, or on a community list.
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tracker_id uuid,
  item_id text,
  item_collection_id uuid,
  community_list_id uuid references public.collections (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500 and body ~ '\S'),
  created_at timestamptz not null default now(),
  -- Set by a moderator (service role).
  hidden_at timestamptz,
  foreign key (tracker_id, item_collection_id)
    references public.trackers (id, collection_id) on delete cascade,
  foreign key (item_collection_id, item_id)
    references public.items (collection_id, id) on delete cascade,
  check (num_nonnulls(tracker_id, community_list_id) = 1),
  check (num_nonnulls(tracker_id, item_id, item_collection_id) in (0, 3))
);
create index comments_tracker_idx on public.comments (tracker_id, item_id, created_at);
create index comments_tracker_collection_idx on public.comments (tracker_id, item_collection_id);
create index comments_item_idx on public.comments (item_collection_id, item_id);
create index comments_community_idx on public.comments (community_list_id, created_at desc);
create index comments_author_idx on public.comments (author_id);
alter table public.comments enable row level security;

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('ticked', 'completed', 'published', 'earned')),
  tracker_id uuid references public.trackers (id) on delete cascade,
  item_id text,
  community_list_id uuid references public.collections (id) on delete cascade,
  -- For "earned": which badge, award or title.
  reward_ref text check (char_length(reward_ref) <= 100),
  created_at timestamptz not null default now(),
  foreign key (tracker_id, item_id)
    references public.entries (tracker_id, item_id) on delete cascade
);
create index activity_actor_idx on public.activity (actor_id, created_at desc);
create index activity_tracker_idx on public.activity (tracker_id, item_id);
create index activity_community_idx on public.activity (community_list_id);
create index activity_created_idx on public.activity (created_at desc);
create unique index activity_once_idx on public.activity
  (actor_id, kind, tracker_id, coalesce(item_id, ''))
  where kind in ('ticked', 'completed');
alter table public.activity enable row level security;

-- Written by the database, so nobody can invent an activity for somebody else.
-- A tick is recorded only if the person shares activity at that moment, so
-- turning sharing on later does not reveal what was done before.
create function private.record_tick() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'todo' then
    if tg_op = 'UPDATE' and old.status = 'done' then
      delete from public.activity a
      where a.tracker_id = new.tracker_id
        and ((a.kind = 'ticked' and a.item_id = new.item_id) or a.kind = 'completed');
    end if;
    return null;
  end if;
  if new.done_by is null or (tg_op = 'UPDATE' and old.status = 'done') then
    return null;
  end if;

  if not exists (
    select 1 from public.account_private p where p.user_id = new.done_by and p.share_activity
  ) then
    return null;
  end if;

  insert into public.activity (actor_id, kind, tracker_id, item_id)
  values (new.done_by, 'ticked', new.tracker_id, new.item_id)
  on conflict do nothing;

  if not exists (
    select 1 from public.items i
    where i.collection_id = new.collection_id and not exists (
      select 1 from public.entries e
      where e.tracker_id = new.tracker_id and e.item_id = i.id and e.status = 'done'
    )
  ) then
    insert into public.activity (actor_id, kind, tracker_id)
    values (new.done_by, 'completed', new.tracker_id)
    on conflict do nothing;
  end if;
  return null;
end;
$$;
create trigger entries_record_tick after insert or update of status on public.entries
  for each row execute function private.record_tick();

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references public.profiles (id) on delete set null,
  -- The sender fills in exactly one of these four; the rest is worked out.
  comment_id uuid references public.comments (id) on delete set null,
  community_list_id uuid references public.collections (id) on delete set null,
  tracker_id uuid references public.trackers (id) on delete set null,
  reported_user_id uuid references public.profiles (id) on delete set null,
  target_kind text not null check (target_kind in ('comment', 'community_list', 'list', 'user')),
  reason text not null check (reason in
    ('spam', 'unkind', 'hateful', 'sexual', 'dangerous', 'impersonation',
     'private-information', 'something-else')),
  details text check (char_length(details) <= 500),
  -- What was reported, as it read at the time, for the moderator only.
  evidence text check (char_length(evidence) <= 1000),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  -- One report per person per thing.
  unique (reporter_id, comment_id),
  unique (reporter_id, community_list_id),
  unique (reporter_id, tracker_id)
);
create unique index reports_user_once_idx on public.reports (reporter_id, reported_user_id)
  where target_kind = 'user';
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_reported_idx on public.reports (reported_user_id);
create index reports_comment_idx on public.reports (comment_id);
create index reports_community_idx on public.reports (community_list_id);
create index reports_tracker_idx on public.reports (tracker_id);
create index reports_open_idx on public.reports (created_at) where status = 'open';
alter table public.reports enable row level security;

create function private.fill_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if num_nonnulls(new.comment_id, new.community_list_id, new.tracker_id, new.reported_user_id) <> 1 then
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
create trigger reports_fill before insert on public.reports
  for each row execute function private.fill_report();

create table public.reward_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('points', 'badge', 'award', 'title', 'avatar')),
  -- What it was for ("groundhopper", or a list and item id). Once only each.
  ref text not null check (char_length(ref) between 1 and 200),
  points integer not null default 0 check (points between 0 and 1000),
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index reward_events_user_idx on public.reward_events (user_id, created_at desc);
alter table public.reward_events enable row level security;

create function private.record_reward() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind in ('badge', 'award', 'title') and exists (
    select 1 from public.account_private p where p.user_id = new.user_id and p.share_activity
  ) then
    insert into public.activity (actor_id, kind, reward_ref)
    values (new.user_id, 'earned', left(new.ref, 100));
  end if;
  return null;
end;
$$;
create trigger reward_events_record after insert on public.reward_events
  for each row execute function private.record_reward();
