-- 0003 Groups and lists.
--
-- A list on somebody's shelf is a `trackers` row (owner, visibility, target)
-- plus its own `collections` row (title, form, items). Saving or publishing a
-- list COPIES the collection, so editing a private list never changes, or
-- leaks into, a public one.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40 and private.is_clean_name(name)),
  -- "restrict": a trigger (0007) hands the group over before its owner goes.
  owner_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);
create index groups_owner_idx on public.groups (owner_id);
alter table public.groups enable row level security;

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);
alter table public.group_members enable row level security;

create table public.group_invites (
  group_id uuid not null references public.groups (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, invitee_id)
);
create index group_invites_invitee_idx on public.group_invites (invitee_id);
create index group_invites_invited_by_idx on public.group_invites (invited_by);
alter table public.group_invites enable row level security;

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'personal' check (scope in ('personal', 'community')),
  title text not null check (char_length(title) between 1 and 60 and title ~ '\S' and title !~ '[[:cntrl:]]'),
  description text check (char_length(description) <= 280),
  kind text not null check (kind in ('set', 'queue', 'record', 'journey', 'checklist')),
  form_id text not null check (form_id ~ '^[a-z0-9-]{1,60}$'),
  ranked boolean not null default false,
  wording_done text not null default 'done' check (char_length(wording_done) between 1 and 40),
  wording_todo text not null default 'to do' check (char_length(wording_todo) between 1 and 40),
  wording_noun text not null default 'thing' check (char_length(wording_noun) between 1 and 40),
  -- Community lists only: who published it. Null for official lists. A
  -- personal list's owner is on its tracker.
  author_id uuid references public.profiles (id) on delete cascade,
  is_official boolean not null default false,
  -- Where the data came from. Copied along with the items, so that a licence
  -- needing attribution keeps it.
  source_name text check (char_length(source_name) <= 200),
  source_url text check (char_length(source_url) <= 500 and source_url ~ '^https://'),
  licence text check (char_length(licence) <= 100),
  source_retrieved_on date,
  -- Which list this started from: shared by every copy, so that friends can
  -- compare progress on "the same" list. Not a foreign key: it outlives the
  -- original. New lists get their own id (trigger below).
  origin_id uuid not null,
  published_at timestamptz,
  -- Set by a moderator (service role) to take a community list down.
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- For searching, without accents: "amelie" finds "Amélie".
  search tsvector generated always as (
    to_tsvector('simple'::regconfig, regexp_replace(
      normalize(title || ' ' || coalesce(description, ''), NFKD), '[\u0300-\u036f]', '', 'g'))
  ) stored,
  check (scope = 'community'
    or (author_id is null and not is_official and published_at is null and hidden_at is null)),
  check (scope = 'personal' or is_official or author_id is not null),
  check (not is_official
    or (author_id is null and source_name is not null and licence is not null))
);
create index collections_newest_idx on public.collections (published_at desc, id)
  where scope = 'community' and published_at is not null and hidden_at is null;
create index collections_a_to_z_idx on public.collections (lower(title), id)
  where scope = 'community' and published_at is not null and hidden_at is null;
create index collections_search_idx on public.collections using gin (search)
  where scope = 'community';
create index collections_author_idx on public.collections (author_id);
create index collections_origin_idx on public.collections (origin_id);
create trigger collections_touch before update on public.collections
  for each row execute function private.touch_updated_at();
alter table public.collections enable row level security;

create function private.set_origin() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.origin_id := coalesce(new.origin_id, new.id);
  return new;
end;
$$;
create trigger collections_origin before insert on public.collections
  for each row execute function private.set_origin();

create table public.collection_interests (
  collection_id uuid not null references public.collections (id) on delete cascade,
  interest_id text not null references public.interests (id) on delete cascade,
  primary key (interest_id, collection_id)
);
create index collection_interests_collection_idx on public.collection_interests (collection_id);
alter table public.collection_interests enable row level security;

create table public.items (
  collection_id uuid not null references public.collections (id) on delete cascade,
  -- The app's own item id ("paddington-2"), unique within the list.
  id text not null check (id ~ '^[A-Za-z0-9._:-]{1,100}$'),
  title text not null check (char_length(title) between 1 and 120 and title ~ '\S' and title !~ '[[:cntrl:]]'),
  subtitle text check (char_length(subtitle) <= 160),
  section text check (char_length(section) <= 80),
  tags text[] not null default '{}' check (
    cardinality(tags) <= 20 and char_length(array_to_string(tags, '')) <= 800
  ),
  facts jsonb not null default '{}'::jsonb check (
    jsonb_typeof(facts) = 'object' and octet_length(facts::text) <= 4000
  ),
  -- The position of a PLACE on the list. Never a person's location.
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  sort_order integer not null default 0,
  -- True for items typed in by hand rather than copied from a ready-made list.
  is_custom boolean not null default true,
  added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (collection_id, id),
  check ((lat is null) = (lng is null))
);
create index items_added_by_idx on public.items (added_by);
alter table public.items enable row level security;

create function private.limit_items() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.items i
    where i.collection_id in (select a.collection_id from added a)
    group by i.collection_id having count(*) > 2000
  ) then
    raise exception 'too_many_items';
  end if;
  return null;
end;
$$;
create trigger items_limit after insert on public.items
  referencing new table as added
  for each statement execute function private.limit_items();

create table public.trackers (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null unique references public.collections (id) on delete cascade,
  owner_id uuid references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete cascade,
  visibility text not null default 'private'
    check (visibility in ('private', 'friends', 'group', 'public')),
  -- "Finish by", and the day that was decided (progress is paced from there).
  target_on date,
  target_set_on date,
  -- Checklists that start again: how many rounds, and what was left over.
  rounds jsonb check (jsonb_typeof(rounds) = 'object' and octet_length(rounds::text) <= 100000),
  published_collection_id uuid references public.collections (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, collection_id),
  -- Belongs to one person or one group, never both and never neither.
  check (num_nonnulls(owner_id, group_id) = 1),
  -- A group's list is for the group; a person's list is never "group".
  check ((group_id is not null) = (visibility = 'group')),
  check ((target_on is null) = (target_set_on is null))
);
create index trackers_owner_idx on public.trackers (owner_id);
create index trackers_group_idx on public.trackers (group_id);
create index trackers_published_idx on public.trackers (published_collection_id);
create trigger trackers_touch before update on public.trackers
  for each row execute function private.touch_updated_at();
alter table public.trackers enable row level security;

-- Deleting a list removes its items too, however the deletion came about.
create function private.drop_collection_of_tracker() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.collections where id = old.collection_id and scope = 'personal';
  return null;
end;
$$;
create trigger trackers_drop_collection after delete on public.trackers
  for each row execute function private.drop_collection_of_tracker();

create table public.entries (
  tracker_id uuid not null,
  item_id text not null,
  -- Filled in by a trigger. Ties the entry to an item that is on this list.
  collection_id uuid not null,
  status text not null default 'todo' check (status in ('todo', 'done')),
  done_at timestamptz check (done_at >= '1900-01-01'),
  -- Filled in by a trigger from the signed-in user. The app cannot set it.
  done_by uuid references public.profiles (id) on delete set null,
  -- Kept when the item is ticked, so that undoing the tick brings it back.
  due_on date,
  due_at time,
  sentiment text check (sentiment in ('loved', 'liked', 'meh')),
  -- Position within its sentiment band, best first.
  rating_position integer check (rating_position >= 0),
  -- Position in the "do next" queue.
  queue_position integer check (queue_position >= 0),
  updated_at timestamptz not null default now(),
  primary key (tracker_id, item_id),
  foreign key (tracker_id, collection_id)
    references public.trackers (id, collection_id) on delete cascade,
  foreign key (collection_id, item_id)
    references public.items (collection_id, id) on delete cascade,
  check ((status = 'done') = (done_at is not null)),
  check (status = 'done' or done_by is null),
  check (due_at is null or due_on is not null)
);
create index entries_item_idx on public.entries (collection_id, item_id);
create index entries_tracker_collection_idx on public.entries (tracker_id, collection_id);
create index entries_done_by_idx on public.entries (done_by);
create index entries_due_idx on public.entries (tracker_id, due_on)
  where status = 'todo' and due_on is not null;
alter table public.entries enable row level security;

create function private.entries_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    new.collection_id := (select t.collection_id from public.trackers t where t.id = new.tracker_id);
  else
    if new.tracker_id <> old.tracker_id or new.item_id <> old.item_id then
      raise exception 'entry_cannot_move';
    end if;
    new.collection_id := old.collection_id;
  end if;

  if new.status = 'done' then
    if new.done_at > now() + interval '1 day' then
      raise exception 'done_at_in_future';
    end if;
    if tg_op = 'INSERT' or old.status = 'todo' then
      -- Newly ticked: it was done by whoever is signed in, whatever was sent.
      new.done_by := coalesce(me, new.done_by);
      new.done_at := coalesce(new.done_at, now());
    elsif new.done_by is distinct from old.done_by and new.done_by is not null then
      -- Already ticked: the name on it cannot be swapped. (It may become
      -- null, which is what deleting that person's account does.)
      new.done_by := old.done_by;
    end if;
  else
    new.done_by := null;
    new.done_at := null;
  end if;

  new.updated_at := now();
  return new;
end;
$$;
create trigger entries_guard before insert or update on public.entries
  for each row execute function private.entries_guard();

-- Notes are only ever read by whoever wrote them. They are a separate table
-- because Postgres hides rows, not single cells: a friend may read the tick.
create table public.entry_notes (
  tracker_id uuid not null,
  item_id text not null,
  collection_id uuid not null,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  updated_at timestamptz not null default now(),
  primary key (tracker_id, item_id, author_id),
  foreign key (tracker_id, collection_id)
    references public.trackers (id, collection_id) on delete cascade,
  foreign key (collection_id, item_id)
    references public.items (collection_id, id) on delete cascade
);
create index entry_notes_item_idx on public.entry_notes (collection_id, item_id);
create index entry_notes_tracker_collection_idx on public.entry_notes (tracker_id, collection_id);
create index entry_notes_author_idx on public.entry_notes (author_id);
alter table public.entry_notes enable row level security;

create function private.entry_notes_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (
    new.tracker_id <> old.tracker_id or new.item_id <> old.item_id or new.author_id <> old.author_id
  ) then
    raise exception 'note_cannot_move';
  end if;
  new.collection_id := (select t.collection_id from public.trackers t where t.id = new.tracker_id);
  new.updated_at := now();
  return new;
end;
$$;
create trigger entry_notes_guard before insert or update on public.entry_notes
  for each row execute function private.entry_notes_guard();
