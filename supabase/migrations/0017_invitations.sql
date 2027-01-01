-- 0017 Invitations: nobody has an account without one.
--
-- A member makes a link. Its code has 160 random bits, is shown once and is kept here
-- only as a hash. It works once, for 14 days, and can be withdrawn. Whoever uses it
-- becomes the member's friend and, if the link was made from a group, is also asked into
-- that group. Signing in with Google by itself opens nothing: `complete_sign_up` refuses
-- without a code, and until it has succeeded there is no profile, which every other rule
-- here asks for.

create table private.invitations (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  -- Null only on a founder's: see make_founder_invitation.
  inviter_id uuid references public.profiles (id) on delete cascade,
  founder boolean not null default false,
  -- The friend's part of it outlives the group.
  group_id uuid references public.groups (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  -- When somebody holding it last pressed "Continue with Google". Only for the hook below.
  begun_at timestamptz,
  used_at timestamptz,
  used_by uuid references public.profiles (id) on delete set null,
  check (founder = (inviter_id is null))
);
create index invitations_inviter_idx on private.invitations (inviter_id);
create index invitations_group_idx on private.invitations (group_id);
create index invitations_used_by_idx on private.invitations (used_by);
alter table private.invitations enable row level security;
revoke all on private.invitations from public, anon, authenticated;
create policy invitations_nobody on private.invitations for all to authenticated
  using (false) with check (false);

-- Internal helpers ------------------------------------------------------------------

create function private.hash_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_code, 'UTF8')), 'hex');
$$;

-- 40 hexadecimal digits. Each gen_random_uuid() has 122 bits from the system's own
-- source of randomness; the hash folds two of them into 160.
create function private.new_code() returns text
language sql volatile set search_path = '' as $$
  select substr(encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'), 1, 40);
$$;

-- The invitation behind a code, if it can still be used. One answer for a code that was
-- made up, used, withdrawn or has run out. With p_lock, a second person using it at the
-- same moment waits here, and then finds it used.
create function private.open_invitation(p_code text, p_lock boolean) returns private.invitations
language plpgsql volatile security definer set search_path = '' as $$
declare
  found_one private.invitations%rowtype;
begin
  if p_code is null or p_code !~ '^[0-9a-f]{40}$' then return null; end if;
  if p_lock then
    select * into found_one from private.invitations i
    where i.code_hash = private.hash_code(p_code) and i.used_at is null and i.expires_at > now()
    for update;
  else
    select * into found_one from private.invitations i
    where i.code_hash = private.hash_code(p_code) and i.used_at is null and i.expires_at > now();
  end if;
  return found_one;
end;
$$;

-- What using one does, once it has been found to be good: friends, asked into the group,
-- and the invitation spent.
create function private.use_invitation(p_invitation private.invitations, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.invitations set used_at = now(), used_by = p_user where id = p_invitation.id;
  if p_invitation.inviter_id is null then return; end if;
  insert into public.friendships (requester_id, addressee_id, status, accepted_at)
  values (p_invitation.inviter_id, p_user, 'accepted', now())
  on conflict (least(requester_id, addressee_id), greatest(requester_id, addressee_id))
  do update set status = 'accepted', accepted_at = coalesce(public.friendships.accepted_at, now());
  -- Both have now said yes, whatever was said before.
  delete from private.declined_requests d
  where (d.requester_id = p_user and d.addressee_id = p_invitation.inviter_id)
     or (d.requester_id = p_invitation.inviter_id and d.addressee_id = p_user);
  delete from private.withdrawn_requests w
  where (w.requester_id = p_user and w.addressee_id = p_invitation.inviter_id)
     or (w.requester_id = p_invitation.inviter_id and w.addressee_id = p_user);
  if private.asks_into_group(p_invitation, p_user) then
    insert into public.group_invites (group_id, invitee_id, invited_by)
    values (p_invitation.group_id, p_user, p_invitation.inviter_id) on conflict do nothing;
  end if;
end;
$$;

-- Whether it would ask this person into a group: not if whoever made it has left the
-- group since, or if the person is in it already.
create function private.asks_into_group(p_invitation private.invitations, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_invitation.group_id is not null
    and exists (select 1 from public.group_members m
      where m.group_id = p_invitation.group_id and m.user_id = p_invitation.inviter_id)
    and not exists (select 1 from public.group_members m
      where m.group_id = p_invitation.group_id and m.user_id = p_user);
$$;

-- Before signing in -------------------------------------------------------------------
--
-- These two are the only things in the database that somebody who is not signed in can
-- call. Both do nothing at all without a code that is good.

-- Who invites you: a name and nothing else, or no row. No name on a founder's. `to_group`
-- says that there is a group as well, not which.
create function private.look_at_invitation(p_code text)
returns table (invited_by text, to_group boolean, yours boolean)
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  one private.invitations%rowtype := private.open_invitation(p_code, false);
begin
  if one.id is null or (me is not null and one.inviter_id is not null
    and private.is_blocked_between(me, one.inviter_id)) then
    return;
  end if;
  return query select (select p.display_name from public.profiles p where p.id = one.inviter_id),
    private.asks_into_group(one, me), coalesce(one.inviter_id = me, false);
end;
$$;

-- "Continue with Google" has been pressed by somebody holding it: see only_invited.
create function private.begin_sign_up(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  one private.invitations%rowtype := private.open_invitation(p_code, false);
begin
  if one.id is null then return false; end if;
  update private.invitations set begun_at = now() where id = one.id;
  return true;
end;
$$;

-- A Supabase "Before User Created" hook. Optional: nothing else relies on it. Without it a
-- stranger who signs in with Google leaves an email address behind for up to 30 days, and
-- has no account. The hook is not told which link somebody came by, only that Google has
-- vouched for them, so it asks whether anybody holding a good code has set off for Google
-- in the last quarter of an hour. That turns away almost every stranger before anything
-- about them is kept, and nobody who was invited.
create function private.only_invited(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.invitations i
    where i.begun_at > now() - interval '15 minutes' and i.used_at is null and i.expires_at > now()) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'invitation_needed'));
end;
$$;

-- Making and withdrawing them ------------------------------------------------------------

-- The code is in the answer and nowhere else.
create function private.make_invitation(p_group uuid)
returns table (id uuid, code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  new_code text := private.new_code();
begin
  if p_group is not null and p_group not in (select private.my_group_ids()) then
    raise exception 'group_not_found';
  end if;
  -- Also makes two at once wait for each other, so that both cannot be the tenth.
  perform private.rate_limit(me, 'invitation', 30, interval '1 day');
  if (select count(*) from private.invitations i
    where i.inviter_id = me and i.used_at is null and i.expires_at > now()) >= 10 then
    raise exception 'too_many_invitations';
  end if;
  return query
    insert into private.invitations as i (code_hash, inviter_id, group_id)
    values (private.hash_code(new_code), me, p_group)
    returning i.id, new_code, i.expires_at;
end;
$$;

-- Mine that nobody has used yet. Not the codes: they are not kept.
create function private.my_invitations()
returns table (id uuid, group_id uuid, group_name text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, g.id, g.name, i.created_at, i.expires_at
  from private.invitations i
  left join public.groups g on g.id = i.group_id and g.id in (select private.my_group_ids())
  where i.inviter_id = auth.uid() and i.used_at is null and i.expires_at > now()
  order by i.created_at desc, i.id;
$$;

-- Nothing is kept of it. Somebody else's, or one used already, is the same as none.
create function private.withdraw_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  delete from private.invitations i where i.id = p_id and i.inviter_id = me and i.used_at is null;
  if not found then raise exception 'invitation_not_found'; end if;
end;
$$;

-- The first member has nobody to ask them. From the SQL editor in the dashboard, and from
-- nowhere else: no role the app uses may run it. A new one replaces one not used yet.
create function private.make_founder_invitation() returns text
language plpgsql security definer set search_path = '' as $$
declare
  new_code text := private.new_code();
begin
  delete from private.invitations i where i.founder and i.used_at is null;
  insert into private.invitations (code_hash, founder) values (private.hash_code(new_code), true);
  return new_code;
end;
$$;

-- For somebody who has an account already. Uses nothing up if it would change nothing.
-- One from a person who has blocked them, or whom they have blocked, is the same as one
-- that was made up.
create function private.accept_invitation(p_code text) returns table (friend_id uuid, group_id uuid)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  one private.invitations%rowtype := private.open_invitation(p_code, true);
  into_group boolean;
begin
  if one.id is null or one.inviter_id is null or private.is_blocked_between(me, one.inviter_id) then
    raise exception 'invitation_not_valid';
  end if;
  if one.inviter_id = me then raise exception 'own_invitation'; end if;
  into_group := private.asks_into_group(one, me);
  if into_group or not exists (
    select 1 from public.friendships f where f.status = 'accepted'
      and least(f.requester_id, f.addressee_id) = least(me, one.inviter_id)
      and greatest(f.requester_id, f.addressee_id) = greatest(me, one.inviter_id)
  ) then
    perform private.use_invitation(one, me);
  end if;
  return query select one.inviter_id, case when into_group then one.group_id end;
end;
$$;

-- Signing up ----------------------------------------------------------------------------

-- As 0006, and somebody who has not finished signing up must hold an invitation to ask.
drop function public.username_available(text);
drop function private.username_available(text);
create function private.username_available(p_username text, p_invitation text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or p_username is null then return false; end if;
  if not private.has_signed_up() and (private.open_invitation(p_invitation, false)).id is null then
    raise exception 'invitation_needed';
  end if;
  perform private.rate_limit(me, 'search', 60, interval '1 minute');
  return private.is_username_free(p_username);
end;
$$;

-- As 0006, with an invitation, which is spent only if everything else is right. It is
-- looked at before the username is, so that an error still says nothing about the name.
drop function public.complete_sign_up(text, text, text, boolean, text, text);
drop function private.complete_sign_up(text, text, text, boolean, text, text);
create function private.complete_sign_up(p_username text, p_display_name text, p_avatar_id text,
  p_age_confirmed boolean, p_terms_version text, p_privacy_version text, p_invitation text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  one private.invitations%rowtype;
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
  if p_invitation is null then raise exception 'invitation_needed'; end if;
  one := private.open_invitation(p_invitation, true);
  if one.id is null then raise exception 'invitation_not_valid'; end if;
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
  perform private.use_invitation(one, me);
  return 'ok';
end;
$$;

-- Signing in with Google by itself opens nothing. Community lists and the list of topics
-- were open to anybody signed in; now every table asks for a finished account first, on top
-- of its own rules, whatever those say. The app has its own copy of the topics to sign up
-- with. A table made later needs the same line: supabase/tests/invitations.dbtest.ts.
alter policy interests_select on public.interests using ((select private.has_signed_up()));

do $$
declare
  one regclass;
begin
  for one in select c.oid from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by c.relname
  loop
    execute format('create policy members_only on %s as restrictive for all to authenticated
      using ((select private.has_signed_up())) with check ((select private.has_signed_up()))', one);
  end loop;
end;
$$;

-- Export and retention ---------------------------------------------------------------------

-- What Google passed on with the sign-in, and the invitations. Added to the rest in the
-- wrapper, so that `private.export_my_data` can be made again without copying this.
create function private.export_way_in() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
begin
  return jsonb_build_object(
    'passed_on_by_google', (select u.raw_user_meta_data from auth.users u where u.id = me),
    'invitations_i_made', coalesce((
      select jsonb_agg(jsonb_build_object('created_at', i.created_at, 'expires_at', i.expires_at,
        'used_at', i.used_at, 'for_group', g.name) order by i.created_at)
      from private.invitations i left join public.groups g on g.id = i.group_id
      where i.inviter_id = me), '[]'),
    'invitation_i_used', (
      select jsonb_build_object('used_at', max(i.used_at))
      from private.invitations i where i.used_by = me having count(*) > 0)
  );
end;
$$;

create or replace function public.export_my_data() returns jsonb
language sql set search_path = '' as $$ select private.export_my_data() || private.export_way_in() $$;

-- As 0012, with invitations: 30 days after they were used or ran out.
create or replace function private.run_retention() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.rate_events where created_at < now() - interval '31 days';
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

-- What the app calls -----------------------------------------------------------------------

create function public.look_at_invitation(p_code text)
returns table (invited_by text, to_group boolean, yours boolean)
language sql set search_path = '' as $$ select * from private.look_at_invitation(p_code) $$;

create function public.begin_sign_up(p_code text) returns boolean
language sql set search_path = '' as $$ select private.begin_sign_up(p_code) $$;

create function public.make_invitation(p_group uuid default null)
returns table (id uuid, code text, expires_at timestamptz)
language sql set search_path = '' as $$ select * from private.make_invitation(p_group) $$;

create function public.my_invitations()
returns table (id uuid, group_id uuid, group_name text, created_at timestamptz, expires_at timestamptz)
language sql stable set search_path = '' as $$ select * from private.my_invitations() $$;

create function public.withdraw_invitation(p_id uuid) returns void
language sql set search_path = '' as $$ select private.withdraw_invitation(p_id) $$;

create function public.accept_invitation(p_code text) returns table (friend_id uuid, group_id uuid)
language sql set search_path = '' as $$ select * from private.accept_invitation(p_code) $$;

create function public.username_available(p_username text, p_invitation text default null) returns boolean
language sql set search_path = '' as $$ select private.username_available(p_username, p_invitation) $$;

create function public.complete_sign_up(p_username text, p_display_name text, p_avatar_id text,
  p_age_confirmed boolean, p_terms_version text, p_privacy_version text, p_invitation text default null)
returns text language sql set search_path = '' as $$
  select private.complete_sign_up(p_username, p_display_name, p_avatar_id, p_age_confirmed,
    p_terms_version, p_privacy_version, p_invitation)
$$;

revoke execute on function
  private.hash_code(text), private.new_code(), private.open_invitation(text, boolean),
  private.use_invitation(private.invitations, uuid), private.asks_into_group(private.invitations, uuid),
  private.look_at_invitation(text), private.begin_sign_up(text), private.only_invited(jsonb),
  private.make_invitation(uuid), private.my_invitations(), private.withdraw_invitation(uuid),
  private.make_founder_invitation(), private.accept_invitation(text),
  private.username_available(text, text),
  private.complete_sign_up(text, text, text, boolean, text, text, text), private.export_way_in(),
  public.look_at_invitation(text), public.begin_sign_up(text), public.make_invitation(uuid),
  public.my_invitations(), public.withdraw_invitation(uuid), public.accept_invitation(text),
  public.username_available(text, text),
  public.complete_sign_up(text, text, text, boolean, text, text, text)
from public, anon, authenticated, service_role;

grant execute on function
  private.look_at_invitation(text), private.begin_sign_up(text),
  private.make_invitation(uuid), private.my_invitations(), private.withdraw_invitation(uuid),
  private.accept_invitation(text), private.username_available(text, text),
  private.complete_sign_up(text, text, text, boolean, text, text, text), private.export_way_in(),
  public.look_at_invitation(text), public.begin_sign_up(text), public.make_invitation(uuid),
  public.my_invitations(), public.withdraw_invitation(uuid), public.accept_invitation(text),
  public.username_available(text, text),
  public.complete_sign_up(text, text, text, boolean, text, text, text)
to authenticated;

-- Opening a link comes before signing in. To reach the two functions, and only those,
-- somebody who is not signed in may look inside the private schema, which the API does not
-- offer; they may run nothing else in it and read no table (supabase/tests/structure.dbtest.ts).
grant usage on schema private to anon;
grant execute on function
  private.look_at_invitation(text), private.begin_sign_up(text),
  public.look_at_invitation(text), public.begin_sign_up(text)
to anon;

-- The sign-in system runs the hook, if it is switched on in the dashboard.
grant usage on schema private to supabase_auth_admin;
grant execute on function private.only_invited(jsonb) to supabase_auth_admin;
