-- ENG-CATALOG-01: Admin-only catalog RPCs, revision CAS and audit events.
-- Prepared for local review only. This migration is intentionally not applied.
begin;

-- A monotonic integer is the authoritative CAS token; updated_at remains
-- presentation/audit metadata and is not used as a concurrency token.
alter table public.engineering_service_categories
  add column revision bigint not null default 1,
  add constraint engineering_service_categories_revision_chk check (revision > 0);

alter table public.engineering_services
  add column revision bigint not null default 1,
  add constraint engineering_services_revision_chk check (revision > 0);

create table public.engineering_catalog_audit_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  operation text not null,
  actor_id uuid not null,
  occurred_at timestamptz not null default clock_timestamp(),
  changed_fields text[] not null,
  before_data jsonb,
  after_data jsonb not null,
  constraint engineering_catalog_audit_entity_chk
    check (entity_type in ('category', 'service')),
  constraint engineering_catalog_audit_operation_chk
    check (operation in ('created', 'updated', 'activated', 'deactivated')),
  constraint engineering_catalog_audit_fields_chk
    check (cardinality(changed_fields) > 0)
);

create index engineering_catalog_audit_entity_history_idx
  on public.engineering_catalog_audit_events (entity_type, entity_id, occurred_at desc, id desc);

alter table public.engineering_catalog_audit_events enable row level security;
alter table public.engineering_catalog_audit_events force row level security;

create policy engineering_catalog_audit_admin_select
  on public.engineering_catalog_audit_events
  for select to authenticated
  using (coalesce(public.is_internal_user(), false) and coalesce(public.is_admin(), false));

revoke all on table public.engineering_catalog_audit_events from public, anon, authenticated;
grant select on table public.engineering_catalog_audit_events to authenticated;

create or replace function public.engineering_catalog_changed_fields(
  p_before jsonb,
  p_after jsonb
) returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    array_agg(coalesce(b.key, a.key) order by coalesce(b.key, a.key)),
    array[]::text[]
  )
  from jsonb_each(coalesce(p_before, '{}'::jsonb)) b
  full join jsonb_each(coalesce(p_after, '{}'::jsonb)) a using (key)
  where b.value is distinct from a.value
    and coalesce(b.key, a.key) not in (
      'id', 'created_at', 'created_by', 'updated_at', 'updated_by', 'revision'
    );
$$;

create or replace function public.engineering_catalog_audit_snapshot(p_row jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  -- Free-form descriptions are deliberately not copied into the audit trail.
  -- Their field names still appear in changed_fields.
  select coalesce(p_row, '{}'::jsonb)
    - 'description'
    - 'short_description'
    - 'technical_description'
    - 'created_at'
    - 'created_by'
    - 'updated_at'
    - 'updated_by'
    - 'revision';
$$;

create or replace function public.prevent_engineering_catalog_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Historico do catalogo e somente leitura.'
    using errcode = '42501';
end;
$$;

create trigger trg_engineering_catalog_audit_append_only
  before update or delete on public.engineering_catalog_audit_events
  for each row execute function public.prevent_engineering_catalog_audit_mutation();

-- The category row lock taken by this trigger serializes category deactivation
-- with creation, reassignment and activation of services.
create or replace function public.guard_engineering_catalog_category_deactivation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.active and not new.active
    and exists (
      select 1
      from public.engineering_services s
      where s.category_id = old.id and s.active
    ) then
    raise exception 'engineering_category_has_active_services'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger trg_engineering_catalog_category_deactivation
  before update of active on public.engineering_service_categories
  for each row execute function public.guard_engineering_catalog_category_deactivation();

-- FOR SHARE on the category conflicts with deactivation's row update lock.
-- This makes "active service => active category" hold under concurrent writes.
create or replace function public.guard_engineering_catalog_active_service_category()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_category_active boolean;
begin
  if new.active then
    select c.active
      into v_category_active
      from public.engineering_service_categories c
      where c.id = new.category_id
      for share;

    if not found then
      raise exception 'engineering_service_category_not_found'
        using errcode = '23503';
    end if;
    if not v_category_active then
      raise exception 'engineering_active_service_requires_active_category'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_engineering_catalog_active_service_category_insert
  before insert on public.engineering_services
  for each row execute function public.guard_engineering_catalog_active_service_category();

create trigger trg_engineering_catalog_active_service_category_update
  before update of category_id, active on public.engineering_services
  for each row execute function public.guard_engineering_catalog_active_service_category();

create or replace function public.prevent_engineering_catalog_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Exclusao fisica do catalogo de Engenharia nao permitida.'
    using errcode = '42501';
end;
$$;

create trigger trg_engineering_service_categories_no_delete
  before delete on public.engineering_service_categories
  for each row execute function public.prevent_engineering_catalog_delete();

create trigger trg_engineering_services_no_delete
  before delete on public.engineering_services
  for each row execute function public.prevent_engineering_catalog_delete();

create or replace function public.engineering_catalog_require_admin()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null
    or not coalesce(public.is_internal_user(), false)
    or not coalesce(public.is_admin(), false) then
    raise exception 'Usuario Admin interno ativo obrigatorio.'
      using errcode = '42501';
  end if;
  return v_actor;
end;
$$;

create or replace function public.engineering_catalog_save_category(
  p_category_id uuid,
  p_expected_revision bigint,
  p_code text,
  p_name text,
  p_description text,
  p_sort_order integer
) returns public.engineering_service_categories
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_before public.engineering_service_categories;
  v_after public.engineering_service_categories;
  v_before_json jsonb;
  v_after_json jsonb;
  v_operation text;
begin
  v_actor := public.engineering_catalog_require_admin();
  -- Serialize all catalog mutations so category deactivation cannot race with
  -- service creation, reassignment or activation.
  perform pg_catalog.pg_advisory_xact_lock(1936028270, 1);

  if p_code is null or p_code !~ '^[a-z0-9][a-z0-9_-]{1,79}$'
    or p_name is null or char_length(btrim(p_name)) not between 2 and 160
    or p_sort_order is null or p_sort_order < 0
    or (p_description is not null and char_length(p_description) > 5000) then
    raise exception 'engineering_category_invalid_input'
      using errcode = '22023';
  end if;

  if p_category_id is null then
    if p_expected_revision is not null then
      raise exception 'engineering_category_create_must_not_have_revision'
        using errcode = '22023';
    end if;

    insert into public.engineering_service_categories (
      code, name, description, sort_order, active, revision, created_by, updated_by
    ) values (
      btrim(p_code), btrim(p_name), nullif(btrim(p_description), ''),
      p_sort_order, true, 1, v_actor, v_actor
    )
    returning * into v_after;
    v_operation := 'created';
    v_before_json := null;
    v_after_json := to_jsonb(v_after);
  else
    if p_expected_revision is null or p_expected_revision < 1 then
      raise exception 'engineering_category_expected_revision_required'
        using errcode = '22023';
    end if;
    select * into v_before
      from public.engineering_service_categories
      where id = p_category_id
      for update;
    if not found then
      raise exception 'engineering_category_not_found' using errcode = 'P0002';
    end if;
    if v_before.revision <> p_expected_revision then
      raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
    end if;

    v_before_json := to_jsonb(v_before);
    update public.engineering_service_categories
      set code = btrim(p_code),
          name = btrim(p_name),
          description = nullif(btrim(p_description), ''),
          sort_order = p_sort_order,
          revision = revision + 1,
          updated_by = v_actor
      where id = p_category_id and revision = p_expected_revision
      returning * into v_after;
    if not found then
      raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
    end if;
    v_operation := 'updated';
    v_after_json := to_jsonb(v_after);
  end if;

  insert into public.engineering_catalog_audit_events (
    entity_type, entity_id, operation, actor_id, changed_fields, before_data, after_data
  ) values (
    'category', v_after.id, v_operation, v_actor,
    public.engineering_catalog_changed_fields(v_before_json, v_after_json),
    case when v_before_json is null then null
      else public.engineering_catalog_audit_snapshot(v_before_json) end,
    public.engineering_catalog_audit_snapshot(v_after_json)
  );
  return v_after;
end;
$$;

create or replace function public.engineering_catalog_set_category_active(
  p_category_id uuid,
  p_active boolean,
  p_expected_revision bigint
) returns public.engineering_service_categories
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_before public.engineering_service_categories;
  v_after public.engineering_service_categories;
  v_before_json jsonb;
  v_after_json jsonb;
begin
  v_actor := public.engineering_catalog_require_admin();
  perform pg_catalog.pg_advisory_xact_lock(1936028270, 1);

  if p_category_id is null or p_active is null
    or p_expected_revision is null or p_expected_revision < 1 then
    raise exception 'engineering_category_status_invalid_input'
      using errcode = '22023';
  end if;

  select * into v_before
    from public.engineering_service_categories
    where id = p_category_id
    for update;
  if not found then
    raise exception 'engineering_category_not_found' using errcode = 'P0002';
  end if;
  if v_before.revision <> p_expected_revision then
    raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
  end if;
  if v_before.active = p_active then
    return v_before;
  end if;

  v_before_json := to_jsonb(v_before);
  update public.engineering_service_categories
    set active = p_active, revision = revision + 1, updated_by = v_actor
    where id = p_category_id and revision = p_expected_revision
    returning * into v_after;
  if not found then
    raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
  end if;
  v_after_json := to_jsonb(v_after);

  insert into public.engineering_catalog_audit_events (
    entity_type, entity_id, operation, actor_id, changed_fields, before_data, after_data
  ) values (
    'category', v_after.id,
    case when p_active then 'activated' else 'deactivated' end,
    v_actor,
    public.engineering_catalog_changed_fields(v_before_json, v_after_json),
    public.engineering_catalog_audit_snapshot(v_before_json),
    public.engineering_catalog_audit_snapshot(v_after_json)
  );
  return v_after;
end;
$$;

create or replace function public.engineering_catalog_save_service(
  p_service_id uuid,
  p_expected_revision bigint,
  p_category_id uuid,
  p_code text,
  p_name text,
  p_short_description text,
  p_technical_description text,
  p_default_unit text,
  p_default_pricing_mode text,
  p_sort_order integer
) returns public.engineering_services
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_category_active boolean;
  v_before public.engineering_services;
  v_after public.engineering_services;
  v_before_json jsonb;
  v_after_json jsonb;
  v_operation text;
begin
  v_actor := public.engineering_catalog_require_admin();
  perform pg_catalog.pg_advisory_xact_lock(1936028270, 1);

  if p_category_id is null or p_code is null
    or p_code !~ '^[A-Z0-9][A-Z0-9_-]{1,39}$'
    or p_name is null or char_length(btrim(p_name)) not between 2 and 160
    or p_default_unit is null
    or char_length(btrim(p_default_unit)) not between 1 and 80
    or p_default_pricing_mode is null
    or p_default_pricing_mode not in (
      'fixed', 'quantity_unit', 'per_participant', 'per_group',
      'project_global', 'implementation_recurring'
    )
    or p_sort_order is null or p_sort_order < 0
    or (p_short_description is not null and char_length(p_short_description) > 5000)
    or (p_technical_description is not null and char_length(p_technical_description) > 5000) then
    raise exception 'engineering_service_invalid_input'
      using errcode = '22023';
  end if;

  if p_service_id is null then
    if p_expected_revision is not null then
      raise exception 'engineering_service_create_must_not_have_revision'
        using errcode = '22023';
    end if;
  else
    if p_expected_revision is null or p_expected_revision < 1 then
      raise exception 'engineering_service_expected_revision_required'
        using errcode = '22023';
    end if;
    select * into v_before
      from public.engineering_services
      where id = p_service_id
      for update;
    if not found then
      raise exception 'engineering_service_not_found' using errcode = 'P0002';
    end if;
    if v_before.revision <> p_expected_revision then
      raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
    end if;
  end if;

  select c.active into v_category_active
    from public.engineering_service_categories c
    where c.id = p_category_id
    for share;
  if not found then
    raise exception 'engineering_service_category_not_found' using errcode = '23503';
  end if;

  if not v_category_active
    and (
      p_service_id is null
      or v_before.active
      or v_before.category_id <> p_category_id
    ) then
    raise exception 'engineering_active_service_requires_active_category'
      using errcode = 'P0001';
  end if;

  if p_service_id is null then
    insert into public.engineering_services (
      category_id, code, name, short_description, technical_description,
      default_unit, default_pricing_mode, sort_order, active, revision,
      created_by, updated_by
    ) values (
      p_category_id, btrim(p_code), btrim(p_name),
      nullif(btrim(p_short_description), ''), nullif(btrim(p_technical_description), ''),
      btrim(p_default_unit), p_default_pricing_mode, p_sort_order, true, 1,
      v_actor, v_actor
    )
    returning * into v_after;
    v_operation := 'created';
    v_before_json := null;
    v_after_json := to_jsonb(v_after);
  else
    v_before_json := to_jsonb(v_before);
    update public.engineering_services
      set category_id = p_category_id,
          code = btrim(p_code),
          name = btrim(p_name),
          short_description = nullif(btrim(p_short_description), ''),
          technical_description = nullif(btrim(p_technical_description), ''),
          default_unit = btrim(p_default_unit),
          default_pricing_mode = p_default_pricing_mode,
          sort_order = p_sort_order,
          revision = revision + 1,
          updated_by = v_actor
      where id = p_service_id and revision = p_expected_revision
      returning * into v_after;
    if not found then
      raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
    end if;
    v_operation := 'updated';
    v_after_json := to_jsonb(v_after);
  end if;

  insert into public.engineering_catalog_audit_events (
    entity_type, entity_id, operation, actor_id, changed_fields, before_data, after_data
  ) values (
    'service', v_after.id, v_operation, v_actor,
    public.engineering_catalog_changed_fields(v_before_json, v_after_json),
    case when v_before_json is null then null
      else public.engineering_catalog_audit_snapshot(v_before_json) end,
    public.engineering_catalog_audit_snapshot(v_after_json)
  );
  return v_after;
end;
$$;

create or replace function public.engineering_catalog_set_service_active(
  p_service_id uuid,
  p_active boolean,
  p_expected_revision bigint
) returns public.engineering_services
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_category_active boolean;
  v_before public.engineering_services;
  v_after public.engineering_services;
  v_before_json jsonb;
  v_after_json jsonb;
begin
  v_actor := public.engineering_catalog_require_admin();
  perform pg_catalog.pg_advisory_xact_lock(1936028270, 1);

  if p_service_id is null or p_active is null
    or p_expected_revision is null or p_expected_revision < 1 then
    raise exception 'engineering_service_status_invalid_input'
      using errcode = '22023';
  end if;

  select * into v_before
    from public.engineering_services
    where id = p_service_id
    for update;
  if not found then
    raise exception 'engineering_service_not_found' using errcode = 'P0002';
  end if;
  if v_before.revision <> p_expected_revision then
    raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
  end if;
  if v_before.active = p_active then
    return v_before;
  end if;

  if p_active then
    select c.active into v_category_active
      from public.engineering_service_categories c
      where c.id = v_before.category_id
      for share;
    if not found then
      raise exception 'engineering_service_category_not_found' using errcode = '23503';
    end if;
    if not v_category_active then
      raise exception 'engineering_active_service_requires_active_category'
        using errcode = 'P0001';
    end if;
  end if;

  v_before_json := to_jsonb(v_before);
  update public.engineering_services
    set active = p_active, revision = revision + 1, updated_by = v_actor
    where id = p_service_id and revision = p_expected_revision
    returning * into v_after;
  if not found then
    raise exception 'engineering_catalog_revision_conflict' using errcode = '40001';
  end if;
  v_after_json := to_jsonb(v_after);

  insert into public.engineering_catalog_audit_events (
    entity_type, entity_id, operation, actor_id, changed_fields, before_data, after_data
  ) values (
    'service', v_after.id,
    case when p_active then 'activated' else 'deactivated' end,
    v_actor,
    public.engineering_catalog_changed_fields(v_before_json, v_after_json),
    public.engineering_catalog_audit_snapshot(v_before_json),
    public.engineering_catalog_audit_snapshot(v_after_json)
  );
  return v_after;
end;
$$;

-- RPCs only: preserve existing SELECT grants and keep direct table DML revoked.
revoke all on function public.engineering_catalog_changed_fields(jsonb, jsonb)
  from public, anon, authenticated;
revoke all on function public.engineering_catalog_audit_snapshot(jsonb)
  from public, anon, authenticated;
revoke all on function public.prevent_engineering_catalog_audit_mutation()
  from public, anon, authenticated;
revoke all on function public.guard_engineering_catalog_category_deactivation()
  from public, anon, authenticated;
revoke all on function public.guard_engineering_catalog_active_service_category()
  from public, anon, authenticated;
revoke all on function public.prevent_engineering_catalog_delete()
  from public, anon, authenticated;
revoke all on function public.engineering_catalog_require_admin()
  from public, anon, authenticated;

revoke all on function public.engineering_catalog_save_category(uuid, bigint, text, text, text, integer)
  from public, anon, authenticated;
revoke all on function public.engineering_catalog_set_category_active(uuid, boolean, bigint)
  from public, anon, authenticated;
revoke all on function public.engineering_catalog_save_service(uuid, bigint, uuid, text, text, text, text, text, text, integer)
  from public, anon, authenticated;
revoke all on function public.engineering_catalog_set_service_active(uuid, boolean, bigint)
  from public, anon, authenticated;

grant execute on function public.engineering_catalog_save_category(uuid, bigint, text, text, text, integer)
  to authenticated;
grant execute on function public.engineering_catalog_set_category_active(uuid, boolean, bigint)
  to authenticated;
grant execute on function public.engineering_catalog_save_service(uuid, bigint, uuid, text, text, text, text, text, text, integer)
  to authenticated;
grant execute on function public.engineering_catalog_set_service_active(uuid, boolean, bigint)
  to authenticated;

revoke insert, update, delete, truncate, references, trigger
  on public.engineering_catalog_audit_events from public, anon, authenticated;

comment on column public.engineering_service_categories.revision is
  'Monotonic CAS revision for administrative catalog mutations.';
comment on column public.engineering_services.revision is
  'Monotonic CAS revision for administrative catalog mutations.';
comment on table public.engineering_catalog_audit_events is
  'Append-only audit trail for Engineering catalog RPC mutations; free-form descriptions are not copied into before/after snapshots.';

commit;
