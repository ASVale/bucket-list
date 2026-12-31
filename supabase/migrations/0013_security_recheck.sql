-- 0013 What the second recheck of the security review found (docs/security-review-2026-12-30.md).
-- Functions made again here are those of 0012, with the change described and nothing else.

-- A list that is over its size can always be made smaller -----------------------------
--
-- What a member adds and what the owner wrote for themselves count together for the
-- owner, so a list can go over without the owner doing anything. A change is refused
-- only if it adds to what is there.

-- The words in one row of items, notes or visits: what list_text_bytes counts, bar the
-- fixed amount for each visit.
create function private.row_text_bytes(p_row jsonb) returns bigint
language sql immutable set search_path = '' as $$
  select octet_length(concat(p_row ->> 'title', p_row ->> 'subtitle', p_row ->> 'section', p_row ->> 'body',
      p_row ->> 'facts', p_row ->> 'details'))
    + coalesce((select sum(octet_length(t.tag)) from jsonb_array_elements_text(p_row -> 'tags') t(tag)), 0);
$$;

create or replace function private.limit_list_text() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  list uuid;
  before bigint;
begin
  for list in select distinct c.collection_id from changed c order by 1 loop
    -- One at a time for each list, so that two at once cannot both slip under.
    perform pg_advisory_xact_lock(hashtextextended(list::text || 'list_text', 0));
    if private.list_text_bytes(list, auth.uid()) > private.cap('list_bytes') then
      if tg_op = 'INSERT' then raise exception 'list_too_big'; end if;
      select sum(private.row_text_bytes(to_jsonb(w))) into before from was w where w.collection_id = list;
      if (select sum(private.row_text_bytes(to_jsonb(c))) from changed c where c.collection_id = list) > before then
        raise exception 'list_too_big';
      end if;
    end if;
  end loop;
  return null;
end;
$$;
drop trigger items_text_changed on public.items;
create trigger items_text_changed after update on public.items
  referencing old table as was new table as changed for each statement execute function private.limit_list_text();
drop trigger entry_notes_text_changed on public.entry_notes;
create trigger entry_notes_text_changed after update on public.entry_notes
  referencing old table as was new table as changed for each statement execute function private.limit_list_text();
drop trigger entry_visits_text_changed on public.entry_visits;
create trigger entry_visits_text_changed after update on public.entry_visits
  referencing old table as was new table as changed for each statement execute function private.limit_list_text();

-- What counts as a web address, exactly as in the app -----------------------------------
--
-- Each part of the small print stands on a line of its own, so that two of them never
-- read as one, and facts and recipes are looked at as they are written and not as jsonb
-- prints them. Spaces are named one by one: \s means different ones here and in the app.

create or replace function private.is_unsafe_print(p_main text, p_small text) returns boolean
language sql immutable set search_path = '' as $$
  select p_main || p_small ~ '[\u202A-\u202E\u2066-\u2069]'
    or p_small ~* '([a-z]://|www\.)[^\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]'
    or p_small ~* '[a-z0-9]\.(com|net|org|info|biz|edu|gov|co|uk|eu|ie|de|fr|nl|pl|ru|cn|jp|br|ca|au|nz|io|ai|gg|ly|tv|xyz|dev|app)(?![a-z0-9\u00C0-\u024F]| (?:stadium|arena|park|theatre|hall|oval))'
    or p_small ~* '[a-z0-9]\.(me|us|to|be|it|es|se|no|at|is|in|so|my|am|ch|st|sh|gl|gle|link|live|club|top|shop|store|site|online|space|fun|icu|zip|mov|page|blog|news)/[^\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]';
$$;

create or replace function private.small_print(p_item public.items) returns text
language sql stable set search_path = '' as $$
  select concat_ws(E'\n', p_item.subtitle, p_item.section, array_to_string(p_item.tags, E'\n'),
    (select string_agg(concat_ws(E'\n', f.key, f.value), E'\n') from jsonb_each_text(p_item.facts) f),
    (select string_agg(d.value #>> '{}', E'\n')
      from jsonb_path_query(private.public_details(p_item.details), 'strict $.** ? (@.type() == "string")') d(value)));
$$;

create or replace function private.has_unsafe_text(p_collection uuid, p_title text, p_description text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.items i
    where i.collection_id = p_collection and private.is_unsafe_print(i.title, private.small_print(i))
  ) or exists (
    select 1 from public.collections c
    where c.id = p_collection and private.is_unsafe_print(
      concat_ws(' ', coalesce(p_title, c.title), p_description),
      concat_ws(E'\n', c.wording_done, c.wording_todo, c.wording_noun))
  );
$$;

create or replace function private.check_public_wording() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_unsafe_print(concat_ws(' ', new.title, new.description),
      concat_ws(E'\n', new.wording_done, new.wording_todo, new.wording_noun))
    and exists (select 1 from public.trackers t where t.collection_id = new.id and t.visibility = 'public') then
    raise exception 'unsafe_text';
  end if;
  return new;
end;
$$;

revoke execute on function
  private.row_text_bytes(jsonb)
from public, anon, authenticated;
