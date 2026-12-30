-- 0009 Seeing a changed privacy notice.
--
-- 0002 records which wording was accepted at sign-up. This lets the person record
-- that they have seen a newer one. It needs no special powers: row-level security
-- already limits account_private to the person's own row. They may write the
-- version and nothing else. The time is the database's own, set by a trigger, so
-- that it can never be made up.

grant update (privacy_version) on public.account_private to authenticated;

create function private.privacy_notice_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  -- What it is called, which draft, and the date it ends in.
  shape constant text := '^(.*?)([0-9]*)-([0-9]{4}-[0-9]{2}-[0-9]{2})$';
  was text[] := regexp_match(old.privacy_version, shape);
  is_now text[] := regexp_match(new.privacy_version, shape);
begin
  if new.privacy_version is null or new.privacy_version !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$' then
    raise exception 'invalid_version';
  end if;
  -- Never back to an earlier version, where that can be told: an old copy of the
  -- app must not undo what a newer one recorded. The same rule as
  -- isEarlierVersion in src/core/social/legal.ts.
  if (is_now[3] collate "C") < was[3]
    or (is_now[3] = was[3] and is_now[1] = was[1]
      and coalesce(nullif(is_now[2], ''), '1')::numeric < coalesce(nullif(was[2], ''), '1')::numeric) then
    new.privacy_version := old.privacy_version;
  end if;
  -- Seeing the same one twice keeps the first time.
  new.privacy_accepted_at := case when new.privacy_version = old.privacy_version
    then old.privacy_accepted_at else now() end;
  return new;
end;
$$;
create trigger account_private_privacy_notice before update of privacy_version on public.account_private
  for each row execute function private.privacy_notice_guard();

-- "I've seen it." Only for somebody who has finished signing up.
create function public.acknowledge_privacy_notice(p_privacy_version text) returns void
language plpgsql set search_path = '' as $$
begin
  update public.account_private set privacy_version = p_privacy_version
  where user_id = (select auth.uid());
  if not found then raise exception 'not_signed_in' using errcode = '42501'; end if;
end;
$$;

revoke execute on function private.privacy_notice_guard(), public.acknowledge_privacy_notice(text)
  from public, anon, authenticated;
grant execute on function public.acknowledge_privacy_notice(text) to authenticated;
