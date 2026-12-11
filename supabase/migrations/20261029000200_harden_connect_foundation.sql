begin;

-- CONNECT-2.1: organization-scoped roles and fail-closed Foundation helpers.
-- No existing global EfetivaOS role is converted into CONNECT_ADMIN.

do $$
begin
  create type public.connect_membership_role as enum (
    'CONNECT_ADMIN',
    'SUPERVISOR',
    'ATENDENTE',
    'GESTOR'
  );
exception
  when duplicate_object then null;
end;
$$;

alter table public.connect_organization_members
  add column if not exists connect_role public.connect_membership_role
    not null default 'ATENDENTE',
  add column if not exists is_default boolean not null default false;

alter table public.connect_profile_sectors
  add column if not exists can_respond boolean not null default false,
  add column if not exists can_view_sensitive boolean not null default false;

create unique index if not exists uq_connect_default_membership
  on public.connect_organization_members (profile_id)
  where active = true and is_default = true;

create table if not exists public.connect_admin_grant_audits (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  target_profile_id uuid not null references public.profiles(id) on delete restrict,
  authorized_by uuid not null references public.profiles(id) on delete restrict,
  performed_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null,
  granted_at timestamptz not null default now(),
  constraint connect_admin_grant_reason_chk
    check (char_length(btrim(reason)) between 10 and 500),
  unique (organization_id, target_profile_id)
);

alter table public.connect_admin_grant_audits enable row level security;
alter table public.connect_admin_grant_audits force row level security;

create index if not exists idx_connect_members_org_role
  on public.connect_organization_members (organization_id, connect_role, active);

create or replace function public.connect_is_org_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.connect_organization_members m
    join public.connect_organizations o on o.id = m.organization_id
    join public.profiles p on p.id = m.profile_id
    where m.organization_id = p_organization_id
      and m.profile_id = (select auth.uid())
      and m.active = true
      and o.active = true
      and p.active = true
  );
$$;

create or replace function public.connect_has_membership_role(
  p_organization_id uuid,
  p_role public.connect_membership_role
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.connect_organization_members m
    join public.connect_organizations o on o.id = m.organization_id
    join public.profiles p on p.id = m.profile_id
    where m.organization_id = p_organization_id
      and m.profile_id = (select auth.uid())
      and m.active = true
      and o.active = true
      and p.active = true
      and m.connect_role = p_role
  );
$$;

create or replace function public.connect_is_org_admin(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.connect_has_membership_role(
    p_organization_id,
    'CONNECT_ADMIN'::public.connect_membership_role
  );
$$;

create or replace function public.connect_has_sector_permission(
  p_sector_id uuid,
  p_permission text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.connect_sectors s
    join public.connect_organizations o on o.id = s.organization_id
    join public.connect_organization_members m
      on m.organization_id = s.organization_id
     and m.profile_id = (select auth.uid())
    join public.profiles p on p.id = m.profile_id
    left join public.connect_profile_sectors ps
      on ps.organization_id = s.organization_id
     and ps.profile_id = m.profile_id
     and ps.sector_id = s.id
    where s.id = p_sector_id
      and s.active = true
      and o.active = true
      and m.active = true
      and p.active = true
      and (
        m.connect_role = 'CONNECT_ADMIN'::public.connect_membership_role
        or (
          case p_permission
            when 'can_view' then coalesce(ps.can_view, false)
            when 'can_respond' then coalesce(ps.can_respond, false)
            when 'can_assign' then coalesce(ps.can_assign, false)
            when 'can_transfer' then coalesce(ps.can_transfer, false)
            when 'can_manage' then coalesce(ps.can_manage, false)
            when 'can_view_sensitive' then coalesce(ps.can_view_sensitive, false)
            else false
          end
          and (
            s.data_classification <> 'SENSITIVE'
            or coalesce(ps.can_view_sensitive, false)
          )
        )
      )
  );
$$;

create or replace function public.connect_can_view_sector(p_sector_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.connect_has_sector_permission(p_sector_id, 'can_view');
$$;

create or replace function public.connect_can_manage_sector(p_sector_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.connect_has_sector_permission(p_sector_id, 'can_manage');
$$;

revoke all on function public.connect_has_membership_role(uuid, public.connect_membership_role) from public, anon;
revoke all on function public.connect_has_sector_permission(uuid, text) from public, anon;
grant execute on function public.connect_has_membership_role(uuid, public.connect_membership_role) to authenticated;
grant execute on function public.connect_has_sector_permission(uuid, text) to authenticated;

drop policy if exists connect_organizations_select_member on public.connect_organizations;
create policy connect_organizations_select_member on public.connect_organizations
for select to authenticated using (public.connect_is_org_member(id));

drop policy if exists connect_organizations_update_admin on public.connect_organizations;
create policy connect_organizations_update_admin on public.connect_organizations
for update to authenticated
using (public.connect_is_org_admin(id))
with check (public.connect_is_org_admin(id));

drop policy if exists connect_members_select_self_or_admin on public.connect_organization_members;
create policy connect_members_select_self_or_admin on public.connect_organization_members
for select to authenticated using (
  public.connect_is_org_member(organization_id)
  and (profile_id = (select auth.uid()) or public.connect_is_org_admin(organization_id))
);

drop policy if exists connect_members_insert_admin on public.connect_organization_members;
create policy connect_members_insert_admin on public.connect_organization_members
for insert to authenticated with check (public.connect_is_org_admin(organization_id));

drop policy if exists connect_members_update_admin on public.connect_organization_members;
create policy connect_members_update_admin on public.connect_organization_members
for update to authenticated
using (public.connect_is_org_admin(organization_id))
with check (public.connect_is_org_admin(organization_id));

drop policy if exists connect_members_delete_admin on public.connect_organization_members;
create policy connect_members_delete_admin on public.connect_organization_members
for delete to authenticated using (public.connect_is_org_admin(organization_id));

drop policy if exists connect_sectors_select_allowed on public.connect_sectors;
create policy connect_sectors_select_allowed on public.connect_sectors
for select to authenticated using (public.connect_can_view_sector(id));

drop policy if exists connect_sectors_insert_manager on public.connect_sectors;
create policy connect_sectors_insert_manager on public.connect_sectors
for insert to authenticated with check (public.connect_is_org_admin(organization_id));

drop policy if exists connect_sectors_update_manager on public.connect_sectors;
create policy connect_sectors_update_manager on public.connect_sectors
for update to authenticated
using (public.connect_can_manage_sector(id))
with check (public.connect_can_manage_sector(id));

drop policy if exists connect_profile_sectors_select_self_or_admin on public.connect_profile_sectors;
create policy connect_profile_sectors_select_self_or_admin on public.connect_profile_sectors
for select to authenticated using (
  public.connect_is_org_member(organization_id)
  and (profile_id = (select auth.uid()) or public.connect_is_org_admin(organization_id))
);

drop policy if exists connect_profile_sectors_insert_manager on public.connect_profile_sectors;
create policy connect_profile_sectors_insert_manager on public.connect_profile_sectors
for insert to authenticated with check (public.connect_can_manage_sector(sector_id));

drop policy if exists connect_profile_sectors_update_manager on public.connect_profile_sectors;
create policy connect_profile_sectors_update_manager on public.connect_profile_sectors
for update to authenticated
using (public.connect_can_manage_sector(sector_id))
with check (public.connect_can_manage_sector(sector_id));

drop policy if exists connect_profile_sectors_delete_manager on public.connect_profile_sectors;
create policy connect_profile_sectors_delete_manager on public.connect_profile_sectors
for delete to authenticated using (public.connect_can_manage_sector(sector_id));

drop policy if exists connect_audit_select_member on public.connect_audit_logs;
create policy connect_audit_select_member on public.connect_audit_logs
for select to authenticated using (public.connect_is_org_member(organization_id));

drop policy if exists connect_contacts_select_member on public.connect_contacts;
create policy connect_contacts_select_member on public.connect_contacts
for select to authenticated using (public.connect_is_org_member(organization_id));

drop policy if exists connect_contacts_insert_member on public.connect_contacts;
create policy connect_contacts_insert_member on public.connect_contacts
for insert to authenticated with check (public.connect_is_org_member(organization_id));

drop policy if exists connect_contacts_update_member on public.connect_contacts;
create policy connect_contacts_update_member on public.connect_contacts
for update to authenticated
using (public.connect_is_org_member(organization_id))
with check (public.connect_is_org_member(organization_id));

drop policy if exists connect_contact_channels_select_member on public.connect_contact_channels;
create policy connect_contact_channels_select_member on public.connect_contact_channels
for select to authenticated using (public.connect_is_org_member(organization_id));

drop policy if exists connect_contact_channels_insert_member on public.connect_contact_channels;
create policy connect_contact_channels_insert_member on public.connect_contact_channels
for insert to authenticated with check (public.connect_is_org_member(organization_id));

drop policy if exists connect_contact_channels_update_member on public.connect_contact_channels;
create policy connect_contact_channels_update_member on public.connect_contact_channels
for update to authenticated
using (public.connect_is_org_member(organization_id))
with check (public.connect_is_org_member(organization_id));

drop policy if exists connect_integration_links_select_member on public.connect_integration_links;
create policy connect_integration_links_select_member on public.connect_integration_links
for select to authenticated using (public.connect_is_org_member(organization_id));

drop policy if exists connect_integration_links_insert_admin on public.connect_integration_links;
create policy connect_integration_links_insert_admin on public.connect_integration_links
for insert to authenticated with check (public.connect_is_org_admin(organization_id));

drop policy if exists connect_integration_links_update_admin on public.connect_integration_links;
create policy connect_integration_links_update_admin on public.connect_integration_links
for update to authenticated
using (public.connect_is_org_admin(organization_id))
with check (public.connect_is_org_admin(organization_id));

create policy connect_admin_grant_audits_select_admin on public.connect_admin_grant_audits
for select to authenticated using (public.connect_is_org_admin(organization_id));

revoke all on table public.connect_admin_grant_audits from public, anon, authenticated;
grant select on table public.connect_admin_grant_audits to authenticated;

create or replace function public.connect_bootstrap_connect_admin(
  p_organization_id uuid,
  p_target_profile_id uuid,
  p_authorized_by uuid,
  p_performed_by uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_membership public.connect_organization_members%rowtype;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'Connect admin bootstrap requires the trusted backend role' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.connect_organizations
    where id = p_organization_id and active = true
  ) then
    raise exception 'Organization is not active' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_target_profile_id and active = true
  ) then
    raise exception 'Target profile is not active' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_authorized_by and active = true and role = 'admin'
  ) then
    raise exception 'Authorizer must be an active EfetivaOS admin' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_performed_by and active = true
  ) then
    raise exception 'Performer profile is not active' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.connect_organization_members m
    where m.organization_id = p_organization_id
      and m.profile_id = p_performed_by
      and m.active = true
  ) then
    raise exception 'Performer is not an active organization member' using errcode = '42501';
  end if;

  select * into v_membership
  from public.connect_organization_members
  where organization_id = p_organization_id
    and profile_id = p_target_profile_id
    and active = true
  for update;

  if not found then
    raise exception 'Target profile is not an active organization member' using errcode = 'P0002';
  end if;

  if v_membership.connect_role = 'CONNECT_ADMIN' then
    raise exception 'Connect admin grant already exists' using errcode = '23505';
  end if;

  insert into public.connect_admin_grant_audits (
    organization_id, target_profile_id, authorized_by, performed_by, reason
  ) values (
    p_organization_id, p_target_profile_id, p_authorized_by, p_performed_by, btrim(p_reason)
  );

  update public.connect_organization_members
  set connect_role = 'CONNECT_ADMIN'
  where organization_id = p_organization_id
    and profile_id = p_target_profile_id;

  insert into public.connect_audit_logs (
    organization_id, actor_profile_id, action, entity_type, entity_id, metadata
  ) values (
    p_organization_id,
    p_performed_by,
    'CONNECT_ADMIN_GRANTED',
    'ORGANIZATION_MEMBER',
    p_target_profile_id,
    jsonb_build_object(
      'authorized_by', p_authorized_by,
      'performed_by', p_performed_by,
      'reason', btrim(p_reason)
    )
  );
end;
$$;

revoke all on function public.connect_bootstrap_connect_admin(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.connect_bootstrap_connect_admin(uuid, uuid, uuid, uuid, text) to service_role;

comment on column public.connect_organization_members.connect_role is
  'Organization-scoped Connect role; never inferred from profiles.role.';
comment on column public.connect_organization_members.is_default is
  'UX preference only; never an authorization source.';
comment on table public.connect_admin_grant_audits is
  'Explicit, idempotent administrative bootstrap grants; no automatic backfill.';

commit;
