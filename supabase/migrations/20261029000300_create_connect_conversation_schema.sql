begin;

-- CONNECT-2.1: additive relational foundation for conversations and operations.
-- Direct client writes are intentionally withheld until the authorization RPCs
-- in the following migration are installed.

create table public.connect_queues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  sector_id uuid not null,
  name text not null,
  slug text not null,
  active boolean not null default true,
  assignment_mode text not null default 'MANUAL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  unique (organization_id, slug),
  constraint connect_queues_name_chk check (char_length(btrim(name)) between 2 and 160),
  constraint connect_queues_slug_chk check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint connect_queues_assignment_mode_chk check (assignment_mode in ('MANUAL', 'ROUND_ROBIN')),
  constraint connect_queues_sector_fk
    foreign key (organization_id, sector_id)
    references public.connect_sectors (organization_id, id)
    on delete restrict
);

create table public.connect_queue_members (
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  queue_id uuid not null,
  profile_id uuid not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  primary key (organization_id, queue_id, profile_id),
  constraint connect_queue_members_queue_fk
    foreign key (organization_id, queue_id)
    references public.connect_queues (organization_id, id)
    on delete cascade,
  constraint connect_queue_members_profile_fk
    foreign key (organization_id, profile_id)
    references public.connect_organization_members (organization_id, profile_id)
    on delete restrict
);

create table public.connect_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  contact_id uuid not null,
  sector_id uuid not null,
  queue_id uuid,
  assigned_profile_id uuid,
  status text not null default 'OPEN',
  priority text not null default 'NORMAL',
  subject text,
  security_classification text not null default 'STANDARD',
  last_message_at timestamptz,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  constraint connect_conversations_contact_fk
    foreign key (organization_id, contact_id)
    references public.connect_contacts (organization_id, id)
    on delete restrict,
  constraint connect_conversations_sector_fk
    foreign key (organization_id, sector_id)
    references public.connect_sectors (organization_id, id)
    on delete restrict,
  constraint connect_conversations_queue_fk
    foreign key (organization_id, queue_id)
    references public.connect_queues (organization_id, id)
    on delete restrict,
  constraint connect_conversations_assigned_profile_fk
    foreign key (organization_id, assigned_profile_id)
    references public.connect_organization_members (organization_id, profile_id)
    on delete restrict,
  constraint connect_conversations_status_chk check (status in ('OPEN', 'PENDING', 'RESOLVED', 'CLOSED')),
  constraint connect_conversations_priority_chk check (priority in ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  constraint connect_conversations_security_chk check (security_classification in ('STANDARD', 'SENSITIVE')),
  constraint connect_conversations_version_chk check (version > 0),
  constraint connect_conversations_subject_chk check (subject is null or char_length(subject) <= 240)
);

-- Composite foreign keys below use the tenant boundary as part of the key.
-- The foundation table already has id as PK, but also needs this composite
-- candidate key for PostgreSQL to accept organization-scoped references.
alter table public.connect_contact_channels
  add constraint connect_contact_channels_organization_id_id_key
  unique (organization_id, id);

create table public.connect_conversation_participants (
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  conversation_id uuid not null,
  profile_id uuid not null,
  participant_type text not null default 'OBSERVER',
  active boolean not null default true,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (organization_id, conversation_id, profile_id),
  constraint connect_participants_conversation_fk
    foreign key (organization_id, conversation_id)
    references public.connect_conversations (organization_id, id)
    on delete restrict,
  constraint connect_participants_profile_fk
    foreign key (organization_id, profile_id)
    references public.connect_organization_members (organization_id, profile_id)
    on delete restrict,
  constraint connect_participants_type_chk check (participant_type in ('ASSIGNEE', 'OBSERVER', 'SUPERVISOR'))
);

create table public.connect_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  conversation_id uuid not null,
  sender_type text not null,
  sender_profile_id uuid,
  contact_channel_id uuid,
  direction text not null,
  message_type text not null default 'TEXT',
  body text,
  provider_message_id text,
  idempotency_key text,
  status text not null default 'ACCEPTED',
  security_classification text not null default 'STANDARD',
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  unique (organization_id, id),
  constraint connect_messages_conversation_fk
    foreign key (organization_id, conversation_id)
    references public.connect_conversations (organization_id, id)
    on delete restrict,
  constraint connect_messages_sender_profile_fk
    foreign key (organization_id, sender_profile_id)
    references public.connect_organization_members (organization_id, profile_id)
    on delete restrict,
  constraint connect_messages_channel_fk
    foreign key (organization_id, contact_channel_id)
    references public.connect_contact_channels (organization_id, id)
    on delete restrict,
  constraint connect_messages_sender_chk check (sender_type in ('CONTACT', 'USER', 'SYSTEM', 'INTEGRATION')),
  constraint connect_messages_direction_chk check (direction in ('INBOUND', 'OUTBOUND', 'INTERNAL')),
  constraint connect_messages_type_chk check (message_type in ('TEXT', 'IMAGE', 'DOCUMENT', 'SYSTEM')),
  constraint connect_messages_status_chk check (status in ('ACCEPTED', 'PENDING', 'FAILED', 'REDACTED')),
  constraint connect_messages_security_chk check (security_classification in ('STANDARD', 'SENSITIVE')),
  constraint connect_messages_content_chk check (body is not null or message_type <> 'TEXT')
);

create unique index uq_connect_messages_provider_id
  on public.connect_messages (organization_id, provider_message_id)
  where provider_message_id is not null;
create unique index uq_connect_messages_idempotency
  on public.connect_messages (organization_id, idempotency_key)
  where idempotency_key is not null;

create table public.connect_conversation_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  conversation_id uuid not null,
  from_sector_id uuid,
  to_sector_id uuid,
  from_queue_id uuid,
  to_queue_id uuid,
  from_profile_id uuid,
  to_profile_id uuid,
  reason text,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint connect_assignments_conversation_fk
    foreign key (organization_id, conversation_id)
    references public.connect_conversations (organization_id, id)
    on delete restrict,
  constraint connect_assignments_from_sector_fk
    foreign key (organization_id, from_sector_id)
    references public.connect_sectors (organization_id, id)
    on delete restrict,
  constraint connect_assignments_to_sector_fk
    foreign key (organization_id, to_sector_id)
    references public.connect_sectors (organization_id, id)
    on delete restrict,
  constraint connect_assignments_from_queue_fk
    foreign key (organization_id, from_queue_id)
    references public.connect_queues (organization_id, id)
    on delete restrict,
  constraint connect_assignments_to_queue_fk
    foreign key (organization_id, to_queue_id)
    references public.connect_queues (organization_id, id)
    on delete restrict,
  constraint connect_assignments_from_profile_fk
    foreign key (organization_id, from_profile_id)
    references public.connect_organization_members (organization_id, profile_id)
    on delete restrict,
  constraint connect_assignments_to_profile_fk
    foreign key (organization_id, to_profile_id)
    references public.connect_organization_members (organization_id, profile_id)
    on delete restrict,
  constraint connect_assignments_reason_chk check (reason is null or char_length(btrim(reason)) between 2 and 500)
);

create table public.connect_conversation_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  conversation_id uuid not null,
  event_type text not null,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  sector_id uuid,
  security_classification text not null default 'STANDARD',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint connect_events_conversation_fk
    foreign key (organization_id, conversation_id)
    references public.connect_conversations (organization_id, id)
    on delete restrict,
  constraint connect_events_sector_fk
    foreign key (organization_id, sector_id)
    references public.connect_sectors (organization_id, id)
    on delete restrict,
  constraint connect_events_security_chk check (security_classification in ('STANDARD', 'SENSITIVE')),
  constraint connect_events_type_chk check (char_length(btrim(event_type)) between 2 and 100)
);

create table public.connect_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  conversation_id uuid not null,
  message_id uuid,
  storage_bucket text not null default 'connect-private',
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  byte_size bigint not null,
  checksum text,
  status text not null default 'PENDING',
  security_classification text not null default 'STANDARD',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint connect_attachments_conversation_fk
    foreign key (organization_id, conversation_id)
    references public.connect_conversations (organization_id, id)
    on delete restrict,
  constraint connect_attachments_message_fk
    foreign key (organization_id, message_id)
    references public.connect_messages (organization_id, id)
    on delete restrict,
  constraint connect_attachments_size_chk check (byte_size > 0 and byte_size <= 10485760),
  constraint connect_attachments_status_chk check (status in ('PENDING', 'AVAILABLE', 'REJECTED', 'REDACTED')),
  constraint connect_attachments_security_chk check (security_classification in ('STANDARD', 'SENSITIVE')),
  unique (organization_id, storage_path)
);

create table public.connect_retention_policies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  data_category text not null,
  data_classification text not null,
  retention_days integer,
  automatic_discard_enabled boolean not null default false,
  legal_hold_required boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  unique (organization_id, data_category, data_classification),
  constraint connect_retention_category_chk check (data_category in ('CONVERSATIONS', 'MESSAGES', 'ATTACHMENTS', 'EVENTS', 'AUDIT_LOGS')),
  constraint connect_retention_classification_chk check (data_classification in ('STANDARD', 'SENSITIVE')),
  constraint connect_retention_days_chk check (retention_days is null or retention_days > 0),
  constraint connect_retention_discard_disabled_chk check (automatic_discard_enabled = false)
);

create table public.connect_legal_holds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.connect_organizations(id) on delete restrict,
  entity_type text not null,
  entity_id uuid not null,
  reason text not null,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  released_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  released_at timestamptz,
  constraint connect_legal_holds_reason_chk check (char_length(btrim(reason)) between 10 and 500),
  unique (organization_id, entity_type, entity_id, active)
);

create index idx_connect_queues_org_sector_active on public.connect_queues(organization_id, sector_id, active);
create index idx_connect_queue_members_org_profile on public.connect_queue_members(organization_id, profile_id, active);
create index idx_connect_conversations_org_sector_status on public.connect_conversations(organization_id, sector_id, status, updated_at desc);
create index idx_connect_conversations_org_queue_status on public.connect_conversations(organization_id, queue_id, status, updated_at desc);
create index idx_connect_conversations_org_assignee_status on public.connect_conversations(organization_id, assigned_profile_id, status, updated_at desc);
create index idx_connect_messages_org_conversation_created on public.connect_messages(organization_id, conversation_id, created_at);
create index idx_connect_assignments_org_conversation_created on public.connect_conversation_assignments(organization_id, conversation_id, created_at desc);
create index idx_connect_events_org_conversation_created on public.connect_conversation_events(organization_id, conversation_id, created_at);
create index idx_connect_attachments_org_conversation on public.connect_attachments(organization_id, conversation_id, created_at);
create index idx_connect_legal_holds_org_entity on public.connect_legal_holds(organization_id, entity_type, entity_id) where active = true;

create or replace function public.connect_conversation_security_floor()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' and old.security_classification = 'SENSITIVE' then
    new.security_classification := 'SENSITIVE';
  end if;

  if exists (
    select 1 from public.connect_sectors
    where id = new.sector_id and data_classification = 'SENSITIVE'
  ) then
    new.security_classification := 'SENSITIVE';
  end if;

  return new;
end;
$$;

create trigger connect_conversations_security_floor
before insert or update of sector_id, security_classification on public.connect_conversations
for each row execute function public.connect_conversation_security_floor();

create or replace function public.connect_message_security_snapshot()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  select c.security_classification
  into new.security_classification
  from public.connect_conversations c
  where c.organization_id = new.organization_id
    and c.id = new.conversation_id;

  return new;
end;
$$;

create trigger connect_messages_security_snapshot
before insert on public.connect_messages
for each row execute function public.connect_message_security_snapshot();

create or replace function public.connect_event_security_snapshot()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  select c.security_classification
  into new.security_classification
  from public.connect_conversations c
  where c.organization_id = new.organization_id
    and c.id = new.conversation_id;

  return new;
end;
$$;

create trigger connect_events_security_snapshot
before insert on public.connect_conversation_events
for each row execute function public.connect_event_security_snapshot();

create or replace function public.connect_attachment_security_snapshot()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  select c.security_classification
  into new.security_classification
  from public.connect_conversations c
  where c.organization_id = new.organization_id
    and c.id = new.conversation_id;

  return new;
end;
$$;

create trigger connect_attachments_security_snapshot
before insert on public.connect_attachments
for each row execute function public.connect_attachment_security_snapshot();

revoke all on table public.connect_queues, public.connect_queue_members,
  public.connect_conversations, public.connect_conversation_participants,
  public.connect_messages, public.connect_conversation_assignments,
  public.connect_conversation_events, public.connect_attachments,
  public.connect_retention_policies, public.connect_legal_holds
from public, anon, authenticated;

grant select on public.connect_queues, public.connect_queue_members,
  public.connect_conversations, public.connect_conversation_participants,
  public.connect_messages, public.connect_conversation_assignments,
  public.connect_conversation_events, public.connect_attachments,
  public.connect_retention_policies, public.connect_legal_holds
to authenticated;

revoke all on function public.connect_conversation_security_floor() from public, anon, authenticated;
revoke all on function public.connect_message_security_snapshot() from public, anon, authenticated;
revoke all on function public.connect_event_security_snapshot() from public, anon, authenticated;
revoke all on function public.connect_attachment_security_snapshot() from public, anon, authenticated;

comment on table public.connect_conversations is 'Tenant-scoped conversation projection; writes must use authorized RPCs.';
comment on table public.connect_messages is 'Append-oriented message history with immutable security snapshot.';
comment on table public.connect_conversation_events is 'Operational conversation timeline, distinct from Foundation audit logs.';
comment on table public.connect_attachments is 'Private attachment metadata; no public Storage bucket is created here.';
comment on table public.connect_retention_policies is 'Configurable retention metadata; automatic discard is intentionally disabled.';
comment on table public.connect_legal_holds is 'Legal hold metadata that blocks future authorized disposal.';

commit;
