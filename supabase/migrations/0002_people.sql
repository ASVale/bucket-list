-- 0002 People: profiles, private account data, interests, friendships, blocks.
-- The email address is NOT here: it stays in auth.users only.

-- Is this fit to be shown as somebody's name, or a group's? The app cleans names
-- (src/core/social/text.ts); this refuses what it would have removed, because
-- the app can be bypassed: characters that show as nothing or reorder text,
-- joiners and variation selectors where they do nothing, piles of accents, and
-- names with nothing to see in them. Used in checks, so everyone may run it.
create function private.is_clean_name(p_name text) returns boolean
language sql immutable set search_path = '' as $$
  select t !~ '[[:cntrl:]]'
    and t !~ '[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0\uFFF9-\uFFFB\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]'
    and t !~ '(^|[\u0001-\u02FF\u0370-\u0482\u048A-\u058F\s])[\u200C\u200D]'
    and t !~ '[\u200C\u200D]($|[\u0001-\u058F\s\u200C\u200D])'
    and t !~ '(^|[\u0001-\u00A8\u00AA-\u00AD\u00AF-\u02FF\u0370-\u0482\u048A-\u1FFF])[\uFE00-\uFE0F]'
    and t !~ '[\u0300-\u036F\u0483-\u0489\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0EB1\u0EB4-\u0EBC\u0EC8-\u0ECE\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]{4,}'
    and t ~ '[^\s\u00A0\u1680\u2000-\u200D\u2028\u2029\u202F\u205F\u3000\uFE00-\uFE0F\u0300-\u036F\u0483-\u0489\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0EB1\u0EB4-\u0EBC\u0EC8-\u0ECE\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]'
  -- The flags of England, Scotland and Wales, and keycaps such as 1️⃣, are the
  -- two proper uses of characters refused above.
  from regexp_replace(p_name,
    '\U0001F3F4[\U000E0030-\U000E0039\U000E0061-\U000E007A]{3,6}\U000E007F|[0-9#*]\uFE0F\u20E3', '⚑', 'g') as t;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$' and username ~ '[a-z]'),
  display_name text not null check (
    char_length(display_name) between 1 and 40 and private.is_clean_name(display_name)
  ),
  avatar_id text check (avatar_id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$'),
  title_id text check (title_id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$'),
  bio text check (char_length(bio) <= 160),
  profile_visibility text not null default 'private'
    check (profile_visibility in ('private', 'friends', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Prefix search ("rac" finds "rachel") needs this operator class to use an index.
create index profiles_username_prefix_idx on public.profiles (username text_pattern_ops);
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
alter table public.profiles enable row level security;

-- Names that pretend to be the app or its staff ("supp0rt", "Official Dan") are
-- refused. The same rules as src/core/social/names.ts, enforced here as well
-- because the app's own checks can be bypassed.
create function private.skeleton(p_text text) returns text
language sql immutable set search_path = '' as $$
  -- Lower case, no accents, and look-alike digits and letters made equal.
  select replace(replace(
    translate(
      lower(regexp_replace(normalize(p_text, NFKD), '[\u0300-\u036f]', '', 'g')),
      '0134578@$!|iıавезіјкмнорсѕтухαβεικνορτυχ',
      'oleastbasllllabeeljkmhopcstyxabelkvoptux'),
    'rn', 'm'), 'vv', 'w');
$$;

create function private.looks_official(p_name text) returns boolean
language sql immutable set search_path = '' as $$
  with words as (
    select w from regexp_split_to_table(private.skeleton(p_name),
      '[^a-z0-9\u00c0-\u1fff\u2c00-\ud7ff\uf900-\uffef]+') as w
  )
  select coalesce(string_agg(w, ''), '') like '%' || private.skeleton('bucketlist') || '%'
    or coalesce(bool_or(w in (
      select private.skeleton(a) from unnest(array[
        'admin', 'administrator', 'moderator', 'official', 'staff', 'support']) as a)), false)
  from words;
$$;

create function private.is_reserved_username(p_username text) returns boolean
language sql immutable set search_path = '' as $$
  select private.looks_official(p_username)
    or replace(private.skeleton(p_username), '_', '') in (
      select replace(private.skeleton(r), '_', '') from unnest(array[
        'about', 'abuse', 'account', 'admin', 'administrator', 'anonymous', 'api', 'app',
        'billing', 'blog', 'bucket', 'bucketlist', 'bucket_list', 'community', 'contact',
        'deleted', 'developer', 'everyone', 'friends', 'guest', 'help', 'helpdesk', 'info',
        'legal', 'login', 'logout', 'mail', 'me', 'moderator', 'moderation', 'mods',
        'news', 'null', 'official', 'owner', 'postmaster', 'premium', 'press', 'privacy',
        'root', 'safety', 'security', 'settings', 'signup', 'staff', 'support', 'system',
        'team', 'terms', 'test', 'trust', 'undefined', 'unknown', 'user', 'username',
        'webmaster', 'www', 'you']) as r);
$$;

create function private.profiles_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' or new.username <> old.username)
    and private.is_reserved_username(new.username) then
    raise exception 'username_unavailable';
  end if;
  if (tg_op = 'INSERT' or new.display_name <> old.display_name)
    and private.looks_official(new.display_name) then
    raise exception 'name_looks_official';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function private.profiles_guard();

-- Readable by its owner only. share_activity lives here, not on the profile,
-- so that friends cannot see how somebody has set their privacy choices.
create table public.account_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  age_confirmed boolean not null check (age_confirmed),
  age_confirmed_at timestamptz not null default now(),
  terms_version text not null check (char_length(terms_version) between 1 and 40),
  terms_accepted_at timestamptz not null default now(),
  -- Which wording of the privacy notice was accepted, and when.
  privacy_version text not null check (char_length(privacy_version) between 1 and 40),
  privacy_accepted_at timestamptz not null default now(),
  share_activity boolean not null default false,
  notification_settings jsonb not null default '{}'::jsonb check (
    jsonb_typeof(notification_settings) = 'object'
    and octet_length(notification_settings::text) <= 4000
  ),
  updated_at timestamptz not null default now()
);
create trigger account_private_touch before update on public.account_private
  for each row execute function private.touch_updated_at();
alter table public.account_private enable row level security;

-- Reference list of interests. Filled by the seed pipeline (service role).
create table public.interests (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  label text not null check (char_length(label) between 1 and 40),
  sort_order integer not null default 0
);
alter table public.interests enable row level security;

create table public.profile_interests (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  interest_id text not null references public.interests (id) on delete cascade,
  primary key (user_id, interest_id)
);
create index profile_interests_interest_idx on public.profile_interests (interest_id);
alter table public.profile_interests enable row level security;

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester_id <> addressee_id),
  check ((status = 'accepted') = (accepted_at is not null))
);
-- One row per pair of people, whichever way round.
create unique index friendships_pair_idx on public.friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_requester_idx on public.friendships (requester_id, status);
create index friendships_addressee_idx on public.friendships (addressee_id, status);
alter table public.friendships enable row level security;

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);
alter table public.blocks enable row level security;

-- Counts recent actions for the rate limits. Internal; purged after 31 days. It
-- points at the sign-in, not the profile: somebody choosing a username has no
-- profile yet, and is limited too.
create table private.rate_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now()
);
create index rate_events_lookup_idx on private.rate_events (user_id, action, created_at desc);
alter table private.rate_events enable row level security;
