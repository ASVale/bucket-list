-- 0010 Recipes.
--
-- An item can have details of its topic's own: for something to cook, what goes
-- into it and how it is made. They are part of the item, in one jsonb column, so
-- the item's row-level security, its deletion with the list or the account, and
-- its place in the data export all cover them without anything more. The shape
-- and the limits are those of src/core/recipes/clean.ts. Another topic later
-- means another `kind` in private.valid_details, not another table.

create function private.is_plain_line(p_line jsonb, p_max integer) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    jsonb_typeof(p_line) = 'string'
      and char_length(p_line #>> '{}') between 1 and p_max
      and p_line #>> '{}' ~ '\S'
      and p_line #>> '{}' !~ '[[:cntrl:]\u202A-\u202E\u2066-\u2069]',
    false);
$$;

create function private.is_whole_number(p_number jsonb, p_max integer) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_number) = 'number'
    then (p_number #>> '{}')::numeric between 1 and p_max and (p_number #>> '{}')::numeric % 1 = 0
    else false end;
$$;

-- plpgsql, so that each check is made only once the one before it has passed.
-- Security definer, so that whoever writes a row (the app, or the server putting
-- an official list in) needs this one function and not the private schema. It
-- looks at nothing but what it is given.
create function private.valid_details(p_details jsonb) returns boolean
language plpgsql immutable security definer set search_path = '' as $$
begin
  if p_details is null then return true; end if;
  if jsonb_typeof(p_details) <> 'object' or octet_length(p_details::text) > 100000 then return false; end if;
  if p_details ->> 'kind' is distinct from 'recipe' then return false; end if;
  if p_details - array['kind', 'serves', 'prepMinutes', 'cookMinutes', 'ingredients', 'method', 'source', 'sourceUrl']
    <> '{}'::jsonb then return false; end if;
  if jsonb_typeof(p_details -> 'ingredients') is distinct from 'array'
    or jsonb_typeof(p_details -> 'method') is distinct from 'array' then return false; end if;
  if jsonb_array_length(p_details -> 'ingredients') > 40 or jsonb_array_length(p_details -> 'method') > 30 then
    return false;
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_details -> 'ingredients') as x (line)
    where jsonb_typeof(x.line) <> 'object'
  ) then return false; end if;
  if exists (
    select 1 from jsonb_array_elements(p_details -> 'ingredients') as x (line)
    where x.line - array['quantity', 'name'] <> '{}'::jsonb
      or not private.is_plain_line(x.line -> 'name', 120)
      or (x.line ? 'quantity' and not private.is_plain_line(x.line -> 'quantity', 30))
  ) then return false; end if;
  if exists (
    select 1 from jsonb_array_elements(p_details -> 'method') as x (step)
    where not private.is_plain_line(x.step, 500)
  ) then return false; end if;
  if p_details ? 'serves' and not private.is_whole_number(p_details -> 'serves', 99) then return false; end if;
  if p_details ? 'prepMinutes' and not private.is_whole_number(p_details -> 'prepMinutes', 2880) then return false; end if;
  if p_details ? 'cookMinutes' and not private.is_whole_number(p_details -> 'cookMinutes', 2880) then return false; end if;
  if p_details ? 'source' and not private.is_plain_line(p_details -> 'source', 200) then return false; end if;
  -- Only https, only an ordinary host name, and no name or password in it.
  if p_details ? 'sourceUrl' and not (
    private.is_plain_line(p_details -> 'sourceUrl', 300)
    and p_details ->> 'sourceUrl' ~* '^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:[0-9]{1,5})?([/?#][^[:space:]<>"''`\\]*)?$'
  ) then return false; end if;
  return true;
end;
$$;

alter table public.items add column details jsonb check (private.valid_details(details));

-- Column by column, like the rest of the table (0005).
grant insert (details), update (details) on public.items to authenticated;

-- What goes out to everybody when a list is published: how to cook it, not
-- where the person got it. A source is often somebody's name, and nobody should
-- follow a link a stranger has put there. Null when nothing else is left.
create function private.public_details(p_details jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when p_details - array['source', 'sourceUrl'] - 'kind' = '{"ingredients": [], "method": []}'::jsonb
    then null else p_details - array['source', 'sourceUrl'] end;
$$;

-- The functions below are those of 0006 with `details` added and nothing else changed.

create or replace function private.insert_items(p_collection uuid, p_items jsonb, p_added_by uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_items is null then return; end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'invalid_items'; end if;
  if jsonb_array_length(p_items) > 2000 then raise exception 'too_many_items'; end if;
  insert into public.items
    (collection_id, id, title, subtitle, section, tags, facts, details, lat, lng, sort_order, is_custom, added_by)
  select p_collection,
    coalesce(x.item ->> 'id', gen_random_uuid()::text),
    x.item ->> 'title',
    x.item ->> 'subtitle',
    x.item ->> 'group',
    case when jsonb_typeof(x.item -> 'tags') = 'array'
      then array(select jsonb_array_elements_text(x.item -> 'tags')) else '{}'::text[] end,
    case when jsonb_typeof(x.item -> 'facts') = 'object' then x.item -> 'facts' else '{}'::jsonb end,
    case when jsonb_typeof(x.item -> 'details') = 'object' then x.item -> 'details' end,
    (x.item ->> 'lat')::double precision,
    (x.item ->> 'lng')::double precision,
    x.position::integer,
    true,
    p_added_by
  from jsonb_array_elements(p_items) with ordinality as x (item, position);
end;
$$;

-- Copies items only: never ticks, notes, dates or who added what. Into a
-- community list, recipes go without where they came from.
create or replace function private.copy_items(p_from uuid, p_to uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.items
    (collection_id, id, title, subtitle, section, tags, facts, details, lat, lng, sort_order, is_custom, added_by)
  select p_to, i.id, i.title, i.subtitle, i.section, i.tags, i.facts,
    case when (select c.scope from public.collections c where c.id = p_to) = 'community'
      then private.public_details(i.details) else i.details end,
    i.lat, i.lng, i.sort_order, false, null
  from public.items i where i.collection_id = p_from;
$$;

create or replace function private.share_list_with_group(p_tracker uuid, p_group uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.require_user();
  mine public.collections%rowtype;
  target uuid;
  target_collection uuid;
begin
  if p_group is null or p_group not in (select private.my_group_ids()) then
    raise exception 'group_not_found';
  end if;
  select c.* into mine from public.trackers t join public.collections c on c.id = t.collection_id
  where t.id = p_tracker and t.owner_id = me;
  if not found then raise exception 'list_not_found'; end if;
  perform private.rate_limit(me, 'create_list', 100, interval '1 hour');
  -- Locked so that two members sharing at once make one group list, not two.
  perform 1 from public.groups g where g.id = p_group for update;

  select t.id, t.collection_id into target, target_collection
  from public.trackers t join public.collections c on c.id = t.collection_id
  where t.group_id = p_group and c.origin_id = mine.origin_id
  order by t.created_at limit 1;
  if target is null then
    target_collection := private.copy_as_personal(mine.id);
    insert into public.trackers (collection_id, group_id, visibility)
    values (target_collection, p_group, 'group') returning id into target;
  end if;

  insert into public.items (collection_id, id, title, subtitle, section, tags, facts, details, lat, lng,
    sort_order, is_custom, added_by)
  select target_collection, i.id, i.title, i.subtitle, i.section, i.tags, i.facts, i.details, i.lat, i.lng,
    i.sort_order, true, me
  from public.items i where i.collection_id = mine.id
  on conflict do nothing;

  insert into public.entries (tracker_id, item_id, status, done_at)
  select target, e.item_id, 'done', e.done_at
  from public.entries e where e.tracker_id = p_tracker and e.status = 'done'
  on conflict (tracker_id, item_id) do update set status = 'done', done_at = excluded.done_at
  where entries.status = 'todo';
  return target;
end;
$$;

create or replace function private.has_unsafe_text(p_collection uuid, p_title text, p_description text)
returns boolean language sql stable security definer set search_path = '' as $$
  with print as (
    select i.title as main,
      concat_ws(' ', i.subtitle, i.section, array_to_string(i.tags, ' '), i.facts::text,
        private.public_details(i.details)::text) as small
    from public.items i where i.collection_id = p_collection
    union all
    select concat_ws(' ', coalesce(p_title, c.title), p_description),
      concat_ws(' ', c.wording_done, c.wording_todo, c.wording_noun)
    from public.collections c where c.id = p_collection
  )
  select exists (
    select 1 from print
    where main || small ~ '[\u202A-\u202E\u2066-\u2069]' or small ~* '(https?://|www\.)\S'
  );
$$;

-- The check is made by whoever writes the row, so they must be able to run it.
revoke execute on function private.is_plain_line(jsonb, integer), private.is_whole_number(jsonb, integer),
  private.valid_details(jsonb), private.public_details(jsonb) from public, anon, authenticated;
grant execute on function private.valid_details(jsonb) to authenticated, service_role;
