-- 0001 Foundation: the private schema, safe default privileges, shared triggers.
--
-- Two schemas are used:
--   public   what the app can reach through Supabase's API. Every table has
--            row-level security and explicit grants.
--   private  helpers and internal records. NEVER add it to "Exposed schemas"
--            in the Supabase dashboard.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- New objects start with no access for anybody; each grant below is deliberate.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
-- Postgres lets everybody run new functions unless this global default is removed.
alter default privileges revoke execute on functions from public;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
