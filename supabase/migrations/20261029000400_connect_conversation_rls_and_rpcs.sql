begin;

-- CONNECT-2.1: centralized authorization, RLS and transactional operations.

create or replace function public.connect_has_sensitive_access(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.connect_is_org_admin(p_organization_id)
    or exists (
      select 1
      from public.connect_profile_sectors ps
      join public.connect_sectors s
        on s.organization_id = ps.organization_id
       and s.id = ps.sector_id
      where ps.organization_id = p_organization_id
        and ps.profile_id = (select auth.uid())
        and ps.can_view_sensitive = true
        and s.data_classification = 'SENSITIVE'
        and s.active = true
    );
$$;

create or replace function public.connect_can_view_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.connect_conversations c
    where c.id = p_conversation_id
      and public.connect_has_sector_permission(c.sector_id, 'can_view')
      and (
        c.security_classification = 'STANDARD'
        or public.connect_has_sensitive_access(c.organization_id)
      )
      and (
        c.assigned_profile_id = (select auth.uid())
        or c.queue_id is null
        or exists (
          select 1
          from public.connect_queue_members qm
          where qm.organization_id = c.organization_id
            and qm.queue_id = c.queue_id
            and qm.profile_id = (select auth.uid())
            and qm.active = true
        )
        or public.connect_is_org_admin(c.organization_id)
      )
  );
$$;

create or replace function public.connect_profile_has_sector_permission_internal(
  p_organization_id uuid,
  p_profile_id uuid,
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
     and m.profile_id = p_profile_id
    join public.profiles p on p.id = m.profile_id
    left join public.connect_profile_sectors ps
      on ps.organization_id = s.organization_id
     and ps.profile_id = m.profile_id
     and ps.sector_id = s.id
    where s.organization_id = p_organization_id
      and s.id = p_sector_id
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
          and (s.data_classification <> 'SENSITIVE' or coalesce(ps.can_view_sensitive, false))
        )
      )
  );
$$;

-- Public probing is bound to the caller. Target-profile checks remain private
-- and are callable only from the security-definer operational RPCs below.
create or replace function public.connect_profile_has_sector_permission(
  p_organization_id uuid,
  p_profile_id uuid,
  p_sector_id uuid,
  p_permission text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_profile_id = (select auth.uid())
    and public.connect_profile_has_sector_permission_internal(
      p_organization_id, p_profile_id, p_sector_id, p_permission
    );
$$;

create or replace function public.connect_can_respond_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.connect_conversations c
    where c.id = p_conversation_id
      and c.status <> 'CLOSED'
      and public.connect_has_sector_permission(c.sector_id, 'can_respond')
      and public.connect_can_view_conversation(c.id)
  );
$$;

create or replace function public.connect_can_assign_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.connect_conversations c
    where c.id = p_conversation_id
      and c.status <> 'CLOSED'
      and public.connect_has_sector_permission(c.sector_id, 'can_assign')
  );
$$;

create or replace function public.connect_can_transfer_conversation(
  p_conversation_id uuid,
  p_target_sector_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.connect_conversations c
    where c.id = p_conversation_id
      and c.status <> 'CLOSED'
      and public.connect_has_sector_permission(c.sector_id, 'can_transfer')
      and public.connect_has_sector_permission(p_target_sector_id, 'can_view')
  );
$$;

create or replace function public.connect_can_change_conversation_status(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.connect_conversations c
    where c.id = p_conversation_id
      and public.connect_has_sector_permission(c.sector_id, 'can_manage')
  );
$$;

revoke all on function public.connect_can_view_conversation(uuid) from public, anon;
revoke all on function public.connect_can_respond_conversation(uuid) from public, anon;
revoke all on function public.connect_can_assign_conversation(uuid) from public, anon;
revoke all on function public.connect_can_transfer_conversation(uuid, uuid) from public, anon;
revoke all on function public.connect_can_change_conversation_status(uuid) from public, anon;
revoke all on function public.connect_has_sensitive_access(uuid) from public, anon, authenticated;
revoke all on function public.connect_profile_has_sector_permission_internal(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.connect_profile_has_sector_permission(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.connect_can_view_conversation(uuid) to authenticated;
grant execute on function public.connect_can_respond_conversation(uuid) to authenticated;
grant execute on function public.connect_can_assign_conversation(uuid) to authenticated;
grant execute on function public.connect_can_transfer_conversation(uuid, uuid) to authenticated;
grant execute on function public.connect_can_change_conversation_status(uuid) to authenticated;
grant execute on function public.connect_profile_has_sector_permission(uuid, uuid, uuid, text) to authenticated;

alter table public.connect_queues enable row level security;
alter table public.connect_queues force row level security;
alter table public.connect_queue_members enable row level security;
alter table public.connect_queue_members force row level security;
alter table public.connect_conversations enable row level security;
alter table public.connect_conversations force row level security;
alter table public.connect_conversation_participants enable row level security;
alter table public.connect_conversation_participants force row level security;
alter table public.connect_messages enable row level security;
alter table public.connect_messages force row level security;
alter table public.connect_conversation_assignments enable row level security;
alter table public.connect_conversation_assignments force row level security;
alter table public.connect_conversation_events enable row level security;
alter table public.connect_conversation_events force row level security;
alter table public.connect_attachments enable row level security;
alter table public.connect_attachments force row level security;
alter table public.connect_retention_policies enable row level security;
alter table public.connect_retention_policies force row level security;
alter table public.connect_legal_holds enable row level security;
alter table public.connect_legal_holds force row level security;

create policy connect_queues_select_allowed on public.connect_queues
for select to authenticated using (public.connect_can_view_sector(sector_id));

create policy connect_queue_members_select_allowed on public.connect_queue_members
for select to authenticated using (
  profile_id = (select auth.uid())
  or public.connect_is_org_admin(organization_id)
  or exists (
    select 1 from public.connect_queues q
    where q.organization_id = public.connect_queue_members.organization_id
      and q.id = queue_id
      and public.connect_has_sector_permission(q.sector_id, 'can_manage')
  )
);

create policy connect_conversations_select_allowed on public.connect_conversations
for select to authenticated using (public.connect_can_view_conversation(id));

create policy connect_participants_select_allowed on public.connect_conversation_participants
for select to authenticated using (public.connect_can_view_conversation(conversation_id));

create policy connect_messages_select_allowed on public.connect_messages
for select to authenticated using (public.connect_can_view_conversation(conversation_id));

create policy connect_assignments_select_allowed on public.connect_conversation_assignments
for select to authenticated using (public.connect_can_view_conversation(conversation_id));

create policy connect_events_select_allowed on public.connect_conversation_events
for select to authenticated using (public.connect_can_view_conversation(conversation_id));

create policy connect_attachments_select_allowed on public.connect_attachments
for select to authenticated using (public.connect_can_view_conversation(conversation_id));

create policy connect_retention_select_admin on public.connect_retention_policies
for select to authenticated using (public.connect_is_org_admin(organization_id));

create policy connect_legal_holds_select_admin on public.connect_legal_holds
for select to authenticated using (public.connect_is_org_admin(organization_id));

create or replace function public.connect_set_conversation_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce((select auth.uid()), new.updated_by);
  return new;
end;
$$;

create trigger connect_conversations_set_updated_at
before update on public.connect_conversations
for each row execute function public.connect_set_conversation_updated_at();

create or replace function public.connect_create_conversation(
  p_organization_id uuid,
  p_contact_id uuid,
  p_sector_id uuid,
  p_subject text default null,
  p_priority text default 'NORMAL'
)
returns public.connect_conversations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.connect_conversations;
begin
  if not public.connect_has_sector_permission(p_sector_id, 'can_respond') then
    raise exception 'Conversation creation is not authorized' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.connect_contacts
    where organization_id = p_organization_id and id = p_contact_id
  ) then
    raise exception 'Contact does not belong to organization' using errcode = '23503';
  end if;

  insert into public.connect_conversations (
    organization_id, contact_id, sector_id, subject, priority, created_by, updated_by
  ) values (
    p_organization_id, p_contact_id, p_sector_id, nullif(btrim(p_subject), ''), p_priority, auth.uid(), auth.uid()
  ) returning * into v_row;

  insert into public.connect_conversation_events (
    organization_id, conversation_id, event_type, actor_profile_id, sector_id, payload
  ) values (
    v_row.organization_id, v_row.id, 'CONVERSATION_CREATED', auth.uid(), v_row.sector_id, '{}'::jsonb
  );

  return v_row;
end;
$$;

create or replace function public.connect_assign_conversation(
  p_conversation_id uuid,
  p_queue_id uuid default null,
  p_profile_id uuid default null,
  p_expected_version bigint default null,
  p_reason text default null
)
returns public.connect_conversations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old public.connect_conversations;
  v_row public.connect_conversations;
begin
  select * into v_old from public.connect_conversations
  where id = p_conversation_id for update;
  if not found then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  if p_expected_version is not null and v_old.version <> p_expected_version then
    raise exception 'Conversation version conflict' using errcode = '40001';
  end if;
  if not public.connect_can_assign_conversation(v_old.id) then
    raise exception 'Conversation assignment is not authorized' using errcode = '42501';
  end if;
  if p_queue_id is not null and not exists (
    select 1 from public.connect_queues
    where organization_id = v_old.organization_id and id = p_queue_id and sector_id = v_old.sector_id and active = true
  ) then raise exception 'Queue is not valid for conversation sector' using errcode = '23503'; end if;
  if p_profile_id is not null and not exists (
    select 1 from public.connect_organization_members m
    where m.organization_id = v_old.organization_id and m.profile_id = p_profile_id and m.active = true
      and public.connect_profile_has_sector_permission_internal(v_old.organization_id, p_profile_id, v_old.sector_id, 'can_view')
  ) then raise exception 'Assignee is not valid for organization sector' using errcode = '23503'; end if;

  update public.connect_conversations
  set queue_id = p_queue_id, assigned_profile_id = p_profile_id, version = version + 1
  where id = v_old.id and version = v_old.version
  returning * into v_row;
  if not found then raise exception 'Conversation version conflict' using errcode = '40001'; end if;

  insert into public.connect_conversation_assignments (
    organization_id, conversation_id, from_sector_id, to_sector_id, from_queue_id, to_queue_id,
    from_profile_id, to_profile_id, reason, actor_profile_id
  ) values (
    v_old.organization_id, v_old.id, v_old.sector_id, v_row.sector_id, v_old.queue_id, v_row.queue_id,
    v_old.assigned_profile_id, v_row.assigned_profile_id, p_reason, auth.uid()
  );
  insert into public.connect_conversation_events (
    organization_id, conversation_id, event_type, actor_profile_id, sector_id, payload
  ) values (
    v_row.organization_id, v_row.id, 'CONVERSATION_ASSIGNED', auth.uid(), v_row.sector_id,
    jsonb_build_object('queue_id', v_row.queue_id, 'profile_id', v_row.assigned_profile_id)
  );
  return v_row;
end;
$$;

create or replace function public.connect_transfer_conversation(
  p_conversation_id uuid,
  p_target_sector_id uuid,
  p_target_queue_id uuid default null,
  p_target_profile_id uuid default null,
  p_reason text default null,
  p_expected_version bigint default null
)
returns public.connect_conversations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old public.connect_conversations;
  v_row public.connect_conversations;
begin
  select * into v_old from public.connect_conversations
  where id = p_conversation_id for update;
  if not found then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  if p_expected_version is not null and v_old.version <> p_expected_version then
    raise exception 'Conversation version conflict' using errcode = '40001';
  end if;
  if not public.connect_can_transfer_conversation(v_old.id, p_target_sector_id) then
    raise exception 'Conversation transfer is not authorized' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.connect_sectors
    where organization_id = v_old.organization_id and id = p_target_sector_id and active = true
  ) then raise exception 'Target sector is invalid' using errcode = '23503'; end if;
  if p_target_queue_id is not null and not exists (
    select 1 from public.connect_queues
    where organization_id = v_old.organization_id and id = p_target_queue_id and sector_id = p_target_sector_id and active = true
  ) then raise exception 'Target queue is invalid' using errcode = '23503'; end if;
  if p_target_profile_id is not null and not exists (
    select 1 from public.connect_organization_members m
    where m.organization_id = v_old.organization_id and m.profile_id = p_target_profile_id and m.active = true
      and public.connect_profile_has_sector_permission_internal(v_old.organization_id, p_target_profile_id, p_target_sector_id, 'can_view')
  ) then raise exception 'Target profile is invalid' using errcode = '23503'; end if;

  update public.connect_conversations
  set sector_id = p_target_sector_id, queue_id = p_target_queue_id,
      assigned_profile_id = p_target_profile_id, version = version + 1
  where id = v_old.id and version = v_old.version
  returning * into v_row;
  if not found then raise exception 'Conversation version conflict' using errcode = '40001'; end if;

  insert into public.connect_conversation_assignments (
    organization_id, conversation_id, from_sector_id, to_sector_id, from_queue_id, to_queue_id,
    from_profile_id, to_profile_id, reason, actor_profile_id
  ) values (
    v_old.organization_id, v_old.id, v_old.sector_id, v_row.sector_id, v_old.queue_id, v_row.queue_id,
    v_old.assigned_profile_id, v_row.assigned_profile_id, p_reason, auth.uid()
  );
  insert into public.connect_conversation_events (
    organization_id, conversation_id, event_type, actor_profile_id, sector_id, payload
  ) values (
    v_row.organization_id, v_row.id, 'CONVERSATION_TRANSFERRED', auth.uid(), v_row.sector_id,
    jsonb_build_object('from_sector_id', v_old.sector_id, 'to_sector_id', v_row.sector_id)
  );
  return v_row;
end;
$$;

create or replace function public.connect_change_conversation_status(
  p_conversation_id uuid,
  p_status text,
  p_expected_version bigint default null
)
returns public.connect_conversations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old public.connect_conversations;
  v_row public.connect_conversations;
begin
  select * into v_old from public.connect_conversations
  where id = p_conversation_id for update;
  if not found then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  if p_expected_version is not null and v_old.version <> p_expected_version then
    raise exception 'Conversation version conflict' using errcode = '40001';
  end if;
  if not public.connect_can_change_conversation_status(v_old.id) then
    raise exception 'Conversation status change is not authorized' using errcode = '42501';
  end if;
  if p_status not in ('OPEN', 'PENDING', 'RESOLVED', 'CLOSED') then
    raise exception 'Invalid conversation status' using errcode = '23514';
  end if;

  update public.connect_conversations
  set status = p_status,
      closed_at = case when p_status = 'CLOSED' then coalesce(closed_at, now()) else null end,
      closed_by = case when p_status = 'CLOSED' then auth.uid() else null end,
      version = version + 1
  where id = v_old.id and version = v_old.version
  returning * into v_row;
  if not found then raise exception 'Conversation version conflict' using errcode = '40001'; end if;

  insert into public.connect_conversation_events (
    organization_id, conversation_id, event_type, actor_profile_id, sector_id, payload
  ) values (
    v_row.organization_id, v_row.id, 'CONVERSATION_STATUS_CHANGED', auth.uid(), v_row.sector_id,
    jsonb_build_object('from', v_old.status, 'to', v_row.status)
  );
  return v_row;
end;
$$;

create or replace function public.connect_register_message(
  p_conversation_id uuid,
  p_sender_type text,
  p_direction text,
  p_message_type text,
  p_body text default null,
  p_idempotency_key text default null,
  p_provider_message_id text default null
)
returns public.connect_messages
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_conversation public.connect_conversations;
  v_row public.connect_messages;
begin
  select * into v_conversation from public.connect_conversations
  where id = p_conversation_id for update;
  if not found then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  if not public.connect_can_respond_conversation(v_conversation.id) then
    raise exception 'Message registration is not authorized' using errcode = '42501';
  end if;
  if p_sender_type <> 'USER' or p_direction not in ('OUTBOUND', 'INTERNAL') then
    raise exception 'Authenticated clients may only register user outbound or internal messages' using errcode = '42501';
  end if;
  if p_idempotency_key is not null then
    select * into v_row from public.connect_messages
    where organization_id = v_conversation.organization_id and idempotency_key = p_idempotency_key;
    if found then return v_row; end if;
  end if;

  insert into public.connect_messages (
    organization_id, conversation_id, sender_type, sender_profile_id, direction,
    message_type, body, idempotency_key, provider_message_id, created_by
  ) values (
    v_conversation.organization_id, v_conversation.id, p_sender_type, auth.uid(), p_direction,
    p_message_type, p_body, p_idempotency_key, p_provider_message_id, auth.uid()
  ) returning * into v_row;

  update public.connect_conversations
  set last_message_at = v_row.created_at, version = version + 1
  where id = v_conversation.id;

  insert into public.connect_conversation_events (
    organization_id, conversation_id, event_type, actor_profile_id, sector_id, payload
  ) values (
    v_row.organization_id, v_row.conversation_id, 'MESSAGE_REGISTERED', auth.uid(), v_conversation.sector_id,
    jsonb_build_object('message_id', v_row.id, 'direction', v_row.direction)
  );
  return v_row;
end;
$$;

create or replace function public.connect_set_retention_policy(
  p_organization_id uuid,
  p_data_category text,
  p_data_classification text,
  p_retention_days integer,
  p_legal_hold_required boolean default false
)
returns public.connect_retention_policies
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.connect_retention_policies;
begin
  if not public.connect_is_org_admin(p_organization_id) then
    raise exception 'Retention policy change is not authorized' using errcode = '42501';
  end if;
  if p_data_category not in ('CONVERSATIONS', 'MESSAGES', 'ATTACHMENTS', 'EVENTS', 'AUDIT_LOGS') then
    raise exception 'Invalid retention category' using errcode = '23514';
  end if;
  if p_data_classification not in ('STANDARD', 'SENSITIVE') then
    raise exception 'Invalid data classification' using errcode = '23514';
  end if;
  if p_retention_days is not null and p_retention_days <= 0 then
    raise exception 'Retention days must be positive' using errcode = '23514';
  end if;

  insert into public.connect_retention_policies (
    organization_id, data_category, data_classification, retention_days,
    automatic_discard_enabled, legal_hold_required, created_by, updated_by
  ) values (
    p_organization_id, p_data_category, p_data_classification, p_retention_days,
    false, p_legal_hold_required, auth.uid(), auth.uid()
  )
  on conflict (organization_id, data_category, data_classification)
  do update set
    retention_days = excluded.retention_days,
    automatic_discard_enabled = false,
    legal_hold_required = excluded.legal_hold_required,
    updated_at = now(),
    updated_by = auth.uid()
  returning * into v_row;

  insert into public.connect_audit_logs (
    organization_id, actor_profile_id, action, entity_type, entity_id, metadata
  ) values (
    p_organization_id, auth.uid(), 'RETENTION_POLICY_UPDATED', 'RETENTION_POLICY', v_row.id,
    jsonb_build_object('data_category', p_data_category, 'data_classification', p_data_classification)
  );
  return v_row;
end;
$$;

create or replace function public.connect_create_legal_hold(
  p_organization_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_reason text
)
returns public.connect_legal_holds
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.connect_legal_holds;
begin
  if not public.connect_is_org_admin(p_organization_id) then
    raise exception 'Legal hold change is not authorized' using errcode = '42501';
  end if;
  insert into public.connect_legal_holds (organization_id, entity_type, entity_id, reason, created_by)
  values (p_organization_id, btrim(p_entity_type), p_entity_id, btrim(p_reason), auth.uid())
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.connect_release_legal_hold(p_hold_id uuid)
returns public.connect_legal_holds
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.connect_legal_holds;
begin
  update public.connect_legal_holds h
  set active = false, released_by = auth.uid(), released_at = now()
  where h.id = p_hold_id
    and h.active = true
    and public.connect_is_org_admin(h.organization_id)
  returning h.* into v_row;
  if not found then
    raise exception 'Legal hold not found or not authorized' using errcode = '42501';
  end if;
  return v_row;
end;
$$;

revoke all on function public.connect_create_conversation(uuid, uuid, uuid, text, text) from public, anon;
revoke all on function public.connect_assign_conversation(uuid, uuid, uuid, bigint, text) from public, anon;
revoke all on function public.connect_transfer_conversation(uuid, uuid, uuid, uuid, text, bigint) from public, anon;
revoke all on function public.connect_change_conversation_status(uuid, text, bigint) from public, anon;
revoke all on function public.connect_register_message(uuid, text, text, text, text, text, text) from public, anon;
revoke all on function public.connect_set_retention_policy(uuid, text, text, integer, boolean) from public, anon;
revoke all on function public.connect_create_legal_hold(uuid, text, uuid, text) from public, anon;
revoke all on function public.connect_release_legal_hold(uuid) from public, anon;
grant execute on function public.connect_create_conversation(uuid, uuid, uuid, text, text) to authenticated;
grant execute on function public.connect_assign_conversation(uuid, uuid, uuid, bigint, text) to authenticated;
grant execute on function public.connect_transfer_conversation(uuid, uuid, uuid, uuid, text, bigint) to authenticated;
grant execute on function public.connect_change_conversation_status(uuid, text, bigint) to authenticated;
grant execute on function public.connect_register_message(uuid, text, text, text, text, text, text) to authenticated;
grant execute on function public.connect_set_retention_policy(uuid, text, text, integer, boolean) to authenticated;
grant execute on function public.connect_create_legal_hold(uuid, text, uuid, text) to authenticated;
grant execute on function public.connect_release_legal_hold(uuid) to authenticated;

comment on function public.connect_create_conversation(uuid, uuid, uuid, text, text) is 'Authorized atomic conversation creation; classification is derived by trigger.';
comment on function public.connect_assign_conversation(uuid, uuid, uuid, bigint, text) is 'Authorized optimistic-concurrency assignment operation.';
comment on function public.connect_transfer_conversation(uuid, uuid, uuid, uuid, text, bigint) is 'Authorized atomic transfer operation with immutable history.';
comment on function public.connect_change_conversation_status(uuid, text, bigint) is 'Authorized status transition; no direct client update.';
comment on function public.connect_register_message(uuid, text, text, text, text, text, text) is 'Authorized append-oriented message operation with idempotency.';
comment on function public.connect_set_retention_policy(uuid, text, text, integer, boolean) is 'Admin-configurable retention metadata; automatic discard is permanently disabled in this gate.';
comment on function public.connect_create_legal_hold(uuid, text, uuid, text) is 'Creates an admin-authorized legal hold; no disposal operation is exposed.';
comment on function public.connect_release_legal_hold(uuid) is 'Releases a legal hold; disposal remains disabled.';

commit;
