-- EFETIVAOS ORCAMENTOS-EXAMES-01 / 03
-- Migration preparada para homologacao. NAO aplicar automaticamente em producao.
--
-- Modelo de seguranca (etapa 03):
--   * Toda escrita em orcamentos, itens, programas e revisoes passa por RPC
--     SECURITY DEFINER com autorizacao explicita (is_internal_user()).
--   * Nao existe GUC transacional de bypass para motivo, revisao ou numeracao.
--   * O cliente autenticado recebe apenas SELECT nessas tabelas. INSERT,
--     UPDATE e DELETE sao revogados; as guardas de trigger bloqueiam qualquer
--     escrita direta feita por authenticated/anon, mesmo que um grant futuro
--     seja concedido por engano.
--   * Numeracao e versao sao geradas no servidor. O numero nunca vem do cliente.
--   * Revisao de proposta emitida e uma RPC transacional que grava o snapshot
--     da versao anterior antes de substituir os dados comerciais.
begin;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.exam_quote_status as enum ('draft', 'issued', 'approved', 'rejected', 'cancelled');
create type public.exam_quote_pricing_mode as enum ('unit_table', 'quantitative');
create type public.exam_quote_payment_method as enum ('cash', 'pix', 'invoice');
create type public.exam_category as enum (
  'clinico', 'audiometria', 'oftalmologia', 'psicossocial', 'espirometria',
  'laboratorio', 'imagem', 'cardiologia', 'neurologia', 'outros'
);

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------

create table public.exam_catalog_items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null,
  category public.exam_category not null default 'outros',
  unit_price_cents bigint not null,
  delivery_days integer not null default 0,
  active boolean not null default true,
  sort_order integer not null default 100,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint exam_catalog_code_chk check (code = upper(btrim(code)) and char_length(code) between 2 and 40),
  constraint exam_catalog_description_chk check (char_length(btrim(description)) between 2 and 240),
  constraint exam_catalog_price_chk check (unit_price_cents >= 0 and unit_price_cents <= 10000000000),
  constraint exam_catalog_delivery_chk check (delivery_days between 0 and 365),
  constraint exam_catalog_sort_chk check (sort_order between 0 and 100000)
);

create index idx_exam_catalog_active on public.exam_catalog_items(active, sort_order, description);

create trigger trg_exam_catalog_audit before insert or update on public.exam_catalog_items
for each row execute function public.set_audit_fields();

alter table public.exam_catalog_items enable row level security;
alter table public.exam_catalog_items force row level security;

create policy exam_catalog_select_internal on public.exam_catalog_items
for select to authenticated using (public.is_internal_user());
create policy exam_catalog_insert_internal on public.exam_catalog_items
for insert to authenticated with check (public.is_internal_user());
create policy exam_catalog_update_internal on public.exam_catalog_items
for update to authenticated using (public.is_internal_user()) with check (public.is_internal_user());

revoke all on public.exam_catalog_items from public, anon, authenticated;
grant select, insert, update on public.exam_catalog_items to authenticated;

-- ---------------------------------------------------------------------------
-- Institutional settings (singleton) and images
--
-- Logo and clinic images are stored as data URLs in the database. This matches
-- the current application model and avoids an empty Storage bucket. A future
-- private-bucket strategy is documented in docs/61; no bucket is created here.
-- ---------------------------------------------------------------------------

create table public.exam_quote_settings (
  id text primary key default 'default',
  company_name text not null,
  legal_name text,
  tax_id text,
  address text,
  phone text,
  email text,
  scheduling_phone text,
  scheduling_email text,
  business_hours text,
  institutional_text text,
  default_intro_text text,
  default_notes text,
  default_payment_terms text,
  default_special_conditions text,
  default_validity_days integer not null default 30,
  number_pattern text not null default 'ORC-EX-{YYYY}-{SEQ:4}',
  logo_data_url text,
  include_institutional_page_default boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint exam_quote_settings_singleton_chk check (id = 'default'),
  constraint exam_quote_settings_validity_chk check (default_validity_days between 1 and 365),
  constraint exam_quote_settings_logo_chk check (logo_data_url is null or char_length(logo_data_url) <= 2500000),
  -- Exactamente um token {SEQ} ou {SEQ:n}. A contagem usa a diferenca de
  -- comprimento de '{SEQ' para impedir dois tokens de sequencia no padrao.
  constraint exam_quote_settings_pattern_chk check (
    number_pattern ~ '\{SEQ(:[1-6])?\}'
    and (char_length(number_pattern) - char_length(replace(number_pattern, '{SEQ', ''))) = 4
  ),
  constraint exam_quote_settings_name_chk check (char_length(btrim(company_name)) between 2 and 160)
);

create table public.exam_quote_images (
  id uuid primary key default gen_random_uuid(),
  settings_id text not null default 'default' references public.exam_quote_settings(id) on delete cascade,
  data_url text not null,
  caption text,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  constraint exam_quote_images_data_chk check (char_length(data_url) between 1 and 2500000),
  constraint exam_quote_images_caption_chk check (caption is null or char_length(caption) <= 160),
  constraint exam_quote_images_sort_chk check (sort_order between 0 and 10000)
);

create index idx_exam_quote_images_settings on public.exam_quote_images(settings_id, sort_order);

create trigger trg_exam_quote_settings_audit before insert or update on public.exam_quote_settings
for each row execute function public.set_audit_fields();

alter table public.exam_quote_settings enable row level security;
alter table public.exam_quote_settings force row level security;
alter table public.exam_quote_images enable row level security;
alter table public.exam_quote_images force row level security;

create policy exam_quote_settings_select_internal on public.exam_quote_settings
for select to authenticated using (public.is_internal_user());
create policy exam_quote_settings_update_admin on public.exam_quote_settings
for update to authenticated using (public.is_internal_user() and public.is_admin())
with check (public.is_internal_user() and public.is_admin());
create policy exam_quote_images_select_internal on public.exam_quote_images
for select to authenticated using (public.is_internal_user());
create policy exam_quote_images_write_admin on public.exam_quote_images
for all to authenticated using (public.is_internal_user() and public.is_admin())
with check (public.is_internal_user() and public.is_admin());

revoke all on public.exam_quote_settings, public.exam_quote_images from public, anon, authenticated;
grant select on public.exam_quote_settings, public.exam_quote_images to authenticated;
grant update on public.exam_quote_settings to authenticated;
grant insert, update, delete on public.exam_quote_images to authenticated;

-- ---------------------------------------------------------------------------
-- Duplicate-safe sequential numbering
-- ---------------------------------------------------------------------------

create table public.exam_quote_counters (
  number_year integer primary key,
  last_sequence bigint not null default 0,
  updated_at timestamptz not null default now(),
  constraint exam_quote_counters_year_chk check (number_year between 2000 and 9999),
  constraint exam_quote_counters_sequence_chk check (last_sequence >= 0)
);

revoke all on public.exam_quote_counters from public, anon, authenticated;
alter table public.exam_quote_counters enable row level security;
-- Nao usar FORCE aqui: apenas funcoes SECURITY DEFINER tocam no contador e o
-- owner da tabela precisa continuar com acesso mesmo sem policy.

create or replace function public.next_exam_quote_sequence(p_year integer)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sequence bigint;
begin
  if not coalesce(public.is_internal_user(), false) then
    raise exception 'Usuario interno ativo obrigatorio.' using errcode = '42501';
  end if;
  if p_year < 2000 or p_year > 9999 then
    raise exception 'Ano invalido para numeracao.' using errcode = '22007';
  end if;

  insert into public.exam_quote_counters(number_year, last_sequence)
  values (p_year, 1)
  on conflict (number_year) do update
    set last_sequence = public.exam_quote_counters.last_sequence + 1,
        updated_at = now()
  returning last_sequence into v_sequence;

  return v_sequence;
end;
$$;

-- Somente o trigger assign_exam_quote_number() e as RPCs internas chamam esta
-- funcao. Execucao direta por authenticated permitiria queimar numeros.
revoke all on function public.next_exam_quote_sequence(integer) from public, anon, authenticated;

create or replace function public.render_exam_quote_number(
  p_pattern text,
  p_year integer,
  p_month integer,
  p_sequence bigint
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_number text := coalesce(p_pattern, 'ORC-EX-{YYYY}-{SEQ:4}');
  v_width integer;
begin
  v_number := replace(v_number, '{YYYY}', lpad(p_year::text, 4, '0'));
  v_number := replace(v_number, '{YY}', lpad((p_year % 100)::text, 2, '0'));
  v_number := replace(v_number, '{MM}', lpad(greatest(1, least(12, coalesce(p_month, 1)))::text, 2, '0'));
  for v_width in 1..6 loop
    v_number := replace(v_number, '{SEQ:' || v_width || '}', lpad(p_sequence::text, v_width, '0'));
  end loop;
  v_number := replace(v_number, '{SEQ}', p_sequence::text);
  return v_number;
end;
$$;

revoke all on function public.render_exam_quote_number(text, integer, integer, bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Quotes, items, programs and revisions
-- ---------------------------------------------------------------------------

create table public.exam_quotes (
  id uuid primary key default gen_random_uuid(),
  number text not null,
  number_pattern text not null default 'ORC-EX-{YYYY}-{SEQ:4}',
  number_year integer not null,
  number_sequence bigint not null,
  version integer not null default 1,
  status public.exam_quote_status not null default 'draft',
  pricing_mode public.exam_quote_pricing_mode not null default 'quantitative',
  client_id uuid references public.clients(id) on delete set null,
  client_legal_name text not null,
  client_tax_id text,
  client_email text,
  client_phone text,
  client_address text,
  issue_date date not null,
  validity_days integer not null default 30,
  due_date date not null,
  commercial_owner text not null,
  title text not null,
  intro_text text,
  notes text,
  discount_cents bigint not null default 0,
  addition_cents bigint not null default 0,
  discount_reason text,
  payment_methods public.exam_quote_payment_method[] not null default array['cash','pix','invoice']::public.exam_quote_payment_method[],
  billing_terms text,
  special_conditions text,
  service_hours text,
  scheduling_phone text,
  scheduling_email text,
  additional_notes text,
  include_institutional_page boolean not null default false,
  issued_at timestamptz,
  approved_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint exam_quotes_number_chk check (char_length(btrim(number)) between 3 and 80),
  constraint exam_quotes_year_chk check (number_year between 2000 and 9999),
  constraint exam_quotes_sequence_chk check (number_sequence > 0),
  constraint exam_quotes_version_chk check (version >= 1),
  constraint exam_quotes_client_chk check (char_length(btrim(client_legal_name)) between 2 and 160),
  constraint exam_quotes_owner_chk check (char_length(btrim(commercial_owner)) between 2 and 120),
  constraint exam_quotes_title_chk check (char_length(btrim(title)) between 3 and 200),
  constraint exam_quotes_validity_chk check (validity_days between 1 and 365),
  constraint exam_quotes_discount_chk check (discount_cents >= 0 and addition_cents >= 0),
  constraint exam_quotes_unit_mode_chk check (pricing_mode <> 'unit_table' or (discount_cents = 0 and addition_cents = 0)),
  constraint exam_quotes_due_date_chk check (due_date >= issue_date),
  constraint exam_quotes_unique_sequence unique (number_year, number_sequence)
);

create unique index idx_exam_quotes_number on public.exam_quotes(number);
create index idx_exam_quotes_list on public.exam_quotes(status, issue_date desc, number);
create index idx_exam_quotes_client on public.exam_quotes(client_id, issue_date desc);

create table public.exam_quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.exam_quotes(id) on delete cascade,
  catalog_item_id uuid references public.exam_catalog_items(id) on delete set null,
  code text not null,
  description text not null,
  category public.exam_category not null default 'outros',
  unit_price_cents bigint not null,
  quantity integer not null default 1,
  discount_cents bigint not null default 0,
  delivery_days integer not null default 0,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  constraint exam_quote_items_code_chk check (char_length(btrim(code)) between 1 and 40),
  constraint exam_quote_items_description_chk check (char_length(btrim(description)) between 2 and 240),
  constraint exam_quote_items_price_chk check (unit_price_cents >= 0 and unit_price_cents <= 10000000000),
  constraint exam_quote_items_quantity_chk check (quantity between 1 and 100000),
  constraint exam_quote_items_discount_chk check (discount_cents >= 0 and discount_cents <= unit_price_cents * quantity),
  constraint exam_quote_items_delivery_chk check (delivery_days between 0 and 365)
);

create index idx_exam_quote_items_quote on public.exam_quote_items(quote_id, sort_order);

create table public.exam_quote_programs (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.exam_quotes(id) on delete cascade,
  description text not null,
  price_cents bigint,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  constraint exam_quote_programs_description_chk check (char_length(btrim(description)) between 2 and 240),
  constraint exam_quote_programs_price_chk check (price_cents is null or (price_cents >= 0 and price_cents <= 10000000000))
);

create index idx_exam_quote_programs_quote on public.exam_quote_programs(quote_id, sort_order);

create table public.exam_quote_revisions (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.exam_quotes(id) on delete cascade,
  version integer not null,
  reason text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  constraint exam_quote_revisions_version_chk check (version >= 1),
  constraint exam_quote_revisions_reason_chk check (char_length(btrim(reason)) between 5 and 500),
  constraint exam_quote_revisions_unique unique (quote_id, version)
);

create index idx_exam_quote_revisions_quote on public.exam_quote_revisions(quote_id, version desc);

-- ---------------------------------------------------------------------------
-- Role guard helpers
-- ---------------------------------------------------------------------------

-- Invoker-rights on purpose: it must observe the role of the statement caller,
-- not the owner of a SECURITY DEFINER trigger/RPC.
create or replace function public.exam_quote_is_client_role()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('authenticated', 'anon');
$$;

-- Conteudo comercial canonico de um orcamento existente. Usado pela RPC de
-- submissao para detectar alteracao real de dados (nao de status/auditoria).
create or replace function public.exam_quote_content_signature(p_quote public.exam_quotes)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'pricingMode', p_quote.pricing_mode::text,
    'client', jsonb_build_object(
      'clientId', p_quote.client_id::text,
      'legalName', p_quote.client_legal_name,
      'taxId', p_quote.client_tax_id,
      'email', p_quote.client_email,
      'phone', p_quote.client_phone,
      'address', p_quote.client_address
    ),
    'issueDate', p_quote.issue_date::text,
    'validityDays', p_quote.validity_days,
    'commercialOwner', p_quote.commercial_owner,
    'title', p_quote.title,
    'introText', p_quote.intro_text,
    'notes', p_quote.notes,
    'discountCents', p_quote.discount_cents,
    'additionCents', p_quote.addition_cents,
    'discountReason', p_quote.discount_reason,
    'paymentMethods', coalesce(
      (select jsonb_agg(m::text order by m::text) from unnest(p_quote.payment_methods) m),
      '[]'::jsonb
    ),
    'billingTerms', p_quote.billing_terms,
    'specialConditions', p_quote.special_conditions,
    'serviceHours', p_quote.service_hours,
    'schedulingPhone', p_quote.scheduling_phone,
    'schedulingEmail', p_quote.scheduling_email,
    'additionalNotes', p_quote.additional_notes,
    'includeInstitutionalPage', p_quote.include_institutional_page,
    'items', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'catalogItemId', i.catalog_item_id::text,
        'code', i.code,
        'description', i.description,
        'category', i.category::text,
        'unitPriceCents', i.unit_price_cents,
        'quantity', i.quantity,
        'discountCents', i.discount_cents,
        'deliveryDays', i.delivery_days,
        'sortOrder', i.sort_order
      ) order by i.sort_order, i.code)
      from public.exam_quote_items i where i.quote_id = p_quote.id),
      '[]'::jsonb
    ),
    'programs', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'description', pr.description,
        'priceCents', pr.price_cents,
        'sortOrder', pr.sort_order
      ) order by pr.sort_order, pr.description)
      from public.exam_quote_programs pr where pr.quote_id = p_quote.id),
      '[]'::jsonb
    )
  );
$$;

-- Mesma assinatura canonica, agora a partir do payload camelCase da aplicacao.
create or replace function public.exam_quote_payload_signature(p_payload jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'pricingMode', p_payload->>'pricingMode',
    'client', jsonb_build_object(
      'clientId', nullif(p_payload->'client'->>'clientId', ''),
      'legalName', nullif(p_payload->'client'->>'legalName', ''),
      'taxId', nullif(p_payload->'client'->>'taxId', ''),
      'email', nullif(p_payload->'client'->>'email', ''),
      'phone', nullif(p_payload->'client'->>'phone', ''),
      'address', nullif(p_payload->'client'->>'address', '')
    ),
    'issueDate', p_payload->>'issueDate',
    'validityDays', (p_payload->>'validityDays')::integer,
    'commercialOwner', nullif(p_payload->>'commercialOwner', ''),
    'title', nullif(p_payload->>'title', ''),
    'introText', nullif(p_payload->>'introText', ''),
    'notes', nullif(p_payload->>'notes', ''),
    'discountCents', coalesce((p_payload->>'discountCents')::bigint, 0),
    'additionCents', coalesce((p_payload->>'additionCents')::bigint, 0),
    'discountReason', nullif(p_payload->>'discountReason', ''),
    'paymentMethods', coalesce(
      (select jsonb_agg(m order by m) from jsonb_array_elements_text(coalesce(p_payload->'paymentMethods', '[]'::jsonb)) m),
      '[]'::jsonb
    ),
    'billingTerms', nullif(p_payload->>'billingTerms', ''),
    'specialConditions', nullif(p_payload->>'specialConditions', ''),
    'serviceHours', nullif(p_payload->>'serviceHours', ''),
    'schedulingPhone', nullif(p_payload->>'schedulingPhone', ''),
    'schedulingEmail', nullif(p_payload->>'schedulingEmail', ''),
    'additionalNotes', nullif(p_payload->>'additionalNotes', ''),
    'includeInstitutionalPage', coalesce((p_payload->>'includeInstitutionalPage')::boolean, false),
    'items', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'catalogItemId', case
          when x->>'catalogItemId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then lower(x->>'catalogItemId')
          else null
        end,
        'code', x->>'code',
        'description', x->>'description',
        'category', x->>'category',
        'unitPriceCents', coalesce((x->>'unitPriceCents')::bigint, 0),
        'quantity', coalesce((x->>'quantity')::integer, 1),
        'discountCents', coalesce((x->>'discountCents')::bigint, 0),
        'deliveryDays', coalesce((x->>'deliveryDays')::integer, 0),
        'sortOrder', coalesce((x->>'sortOrder')::integer, 100)
      ) order by coalesce((x->>'sortOrder')::integer, 100), x->>'code')
      from jsonb_array_elements(coalesce(p_payload->'items', '[]'::jsonb)) x),
      '[]'::jsonb
    ),
    'programs', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'description', x->>'description',
        'priceCents', nullif(x->>'priceCents', '')::bigint,
        'sortOrder', coalesce((x->>'sortOrder')::integer, 100)
      ) order by coalesce((x->>'sortOrder')::integer, 100), x->>'description')
      from jsonb_array_elements(coalesce(p_payload->'programs', '[]'::jsonb)) x),
      '[]'::jsonb
    )
  );
$$;

-- Snapshot imutavel da versao atual (colunas + filhos). O jsonb resultante e
-- copiado para exam_quote_revisions.snapshot e nunca recalculado depois.
create or replace function public.exam_quote_snapshot(p_quote public.exam_quotes)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p_quote) || jsonb_build_object(
    'items', coalesce(
      (select jsonb_agg(to_jsonb(i) order by i.sort_order, i.created_at)
       from public.exam_quote_items i where i.quote_id = p_quote.id),
      '[]'::jsonb
    ),
    'programs', coalesce(
      (select jsonb_agg(to_jsonb(pr) order by pr.sort_order, pr.created_at)
       from public.exam_quote_programs pr where pr.quote_id = p_quote.id),
      '[]'::jsonb
    )
  );
$$;

create or replace function public.replace_exam_quote_children(p_quote_id uuid, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.exam_quote_items where quote_id = p_quote_id;

  insert into public.exam_quote_items(
    quote_id, catalog_item_id, code, description, category,
    unit_price_cents, quantity, discount_cents, delivery_days, sort_order
  )
  select
    p_quote_id,
    case
      when x->>'catalogItemId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (x->>'catalogItemId')::uuid
      else null
    end,
    x->>'code',
    x->>'description',
    coalesce((x->>'category')::public.exam_category, 'outros'),
    coalesce((x->>'unitPriceCents')::bigint, 0),
    coalesce((x->>'quantity')::integer, 1),
    coalesce((x->>'discountCents')::bigint, 0),
    coalesce((x->>'deliveryDays')::integer, 0),
    coalesce((x->>'sortOrder')::integer, 100)
  from jsonb_array_elements(coalesce(p_payload->'items', '[]'::jsonb)) x;

  delete from public.exam_quote_programs where quote_id = p_quote_id;

  insert into public.exam_quote_programs(quote_id, description, price_cents, sort_order)
  select
    p_quote_id,
    x->>'description',
    nullif(x->>'priceCents', '')::bigint,
    coalesce((x->>'sortOrder')::integer, 100)
  from jsonb_array_elements(coalesce(p_payload->'programs', '[]'::jsonb)) x;
end;
$$;

-- ---------------------------------------------------------------------------
-- Server-side numbering
-- ---------------------------------------------------------------------------

create or replace function public.assign_exam_quote_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pattern text;
  v_sequence bigint;
begin
  -- O numero definitivo e sempre gerado no servidor. Qualquer valor de
  -- number/number_sequence enviado pelo cliente e ignorado.
  select coalesce(s.number_pattern, 'ORC-EX-{YYYY}-{SEQ:4}')
    into v_pattern
    from public.exam_quote_settings s
   where s.id = 'default';
  v_pattern := coalesce(v_pattern, 'ORC-EX-{YYYY}-{SEQ:4}');

  new.number_year := extract(year from new.issue_date)::integer;
  new.version := 1;
  new.number_pattern := v_pattern;
  v_sequence := public.next_exam_quote_sequence(new.number_year);
  new.number_sequence := v_sequence;
  new.number := public.render_exam_quote_number(
    v_pattern,
    new.number_year,
    extract(month from new.issue_date)::integer,
    v_sequence
  );
  return new;
end;
$$;

revoke all on function public.assign_exam_quote_number() from public, anon, authenticated;
create trigger trg_exam_quotes_assign_number before insert on public.exam_quotes
for each row execute function public.assign_exam_quote_number();

-- ---------------------------------------------------------------------------
-- Defense-in-depth guards
--
-- Escrita direta do cliente e proibida por ACL (sem grants de INSERT/UPDATE/
-- DELETE) e tambem barrada aqui. As RPCs SECURITY DEFINER rodam como o owner e
-- passam pelas guardas.
-- ---------------------------------------------------------------------------

create or replace function public.guard_exam_quote_client_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.exam_quote_is_client_role() then
    raise exception 'Escritas em orcamentos devem usar as RPCs oficiais.'
      using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger trg_exam_quotes_guard_client before insert or update or delete on public.exam_quotes
for each row execute function public.guard_exam_quote_client_write();

create or replace function public.guard_exam_quote_number_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.number is distinct from old.number
     or new.number_sequence is distinct from old.number_sequence
     or new.number_year is distinct from old.number_year
     or new.number_pattern is distinct from old.number_pattern
     or new.version is distinct from old.version then
    if public.exam_quote_is_client_role() then
      raise exception 'Numeracao e versao do orcamento sao imutaveis.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_exam_quotes_guard_number before update on public.exam_quotes
for each row execute function public.guard_exam_quote_number_update();

create or replace function public.guard_exam_quote_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;
  if (old.status = 'draft' and new.status in ('issued', 'cancelled'))
     or (old.status = 'issued' and new.status in ('approved', 'rejected', 'cancelled'))
     or (old.status = 'approved' and new.status = 'cancelled')
     or (old.status = 'rejected' and new.status = 'cancelled') then
    return new;
  end if;
  raise exception 'Transicao de status nao permitida (% -> %).', old.status, new.status
    using errcode = '42501';
end;
$$;

create trigger trg_exam_quotes_guard_status before update on public.exam_quotes
for each row execute function public.guard_exam_quote_status_transition();

create or replace function public.guard_exam_quote_child_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.exam_quote_is_client_role() then
    raise exception 'Itens e programas so podem mudar pelas RPCs oficiais.'
      using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger trg_exam_quote_items_guard before insert or update or delete on public.exam_quote_items
for each row execute function public.guard_exam_quote_child_write();
create trigger trg_exam_quote_programs_guard before insert or update or delete on public.exam_quote_programs
for each row execute function public.guard_exam_quote_child_write();

create or replace function public.guard_exam_quote_revision_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Revisoes sao registradas somente pelo servidor.' using errcode = '42501';
end;
$$;

create trigger trg_exam_quote_revisions_guard before update or delete on public.exam_quote_revisions
for each row execute function public.guard_exam_quote_revision_write();

-- ---------------------------------------------------------------------------
-- Official RPCs
-- ---------------------------------------------------------------------------

create or replace function public.submit_exam_quote(
  p_quote_id uuid,
  p_expected_version integer,
  p_status public.exam_quote_status,
  p_revision_reason text,
  p_payload jsonb
)
returns public.exam_quotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.exam_quotes;
  v_existing public.exam_quotes;
  v_reason text := nullif(btrim(coalesce(p_revision_reason, '')), '');
  v_changed boolean;
  v_terminal_target boolean;
  v_snapshot jsonb;
  v_has_items boolean;
begin
  if not coalesce(public.is_internal_user(), false) then
    raise exception 'Usuario interno ativo obrigatorio.' using errcode = '42501';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Payload do orcamento invalido.' using errcode = '22023';
  end if;

  -- -----------------------------------------------------------------------
  -- Criacao
  -- -----------------------------------------------------------------------
  if p_quote_id is null then
    if p_status not in ('draft', 'issued') then
      raise exception 'Um novo orcamento so pode ser criado como rascunho ou emitido.'
        using errcode = '42501';
    end if;

    v_has_items := jsonb_array_length(coalesce(p_payload->'items', '[]'::jsonb)) > 0;
    if p_status = 'issued' and not v_has_items then
      raise exception 'Nao e possivel emitir um orcamento sem exames.' using errcode = '22023';
    end if;

    insert into public.exam_quotes(
      status, pricing_mode, client_id, client_legal_name, client_tax_id, client_email,
      client_phone, client_address, issue_date, validity_days, due_date,
      commercial_owner, title, intro_text, notes, discount_cents, addition_cents,
      discount_reason, payment_methods, billing_terms, special_conditions,
      service_hours, scheduling_phone, scheduling_email, additional_notes,
      include_institutional_page
    )
    values (
      'draft',
      coalesce((p_payload->>'pricingMode')::public.exam_quote_pricing_mode, 'quantitative'),
      case
        when p_payload->'client'->>'clientId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          then (p_payload->'client'->>'clientId')::uuid
        else null
      end,
      p_payload->'client'->>'legalName',
      nullif(p_payload->'client'->>'taxId', ''),
      nullif(p_payload->'client'->>'email', ''),
      nullif(p_payload->'client'->>'phone', ''),
      nullif(p_payload->'client'->>'address', ''),
      (p_payload->>'issueDate')::date,
      coalesce((p_payload->>'validityDays')::integer, 30),
      (p_payload->>'issueDate')::date + coalesce((p_payload->>'validityDays')::integer, 30),
      p_payload->>'commercialOwner',
      p_payload->>'title',
      nullif(p_payload->>'introText', ''),
      nullif(p_payload->>'notes', ''),
      coalesce((p_payload->>'discountCents')::bigint, 0),
      coalesce((p_payload->>'additionCents')::bigint, 0),
      nullif(p_payload->>'discountReason', ''),
      coalesce(
        array(select jsonb_array_elements_text(coalesce(p_payload->'paymentMethods', '[]'::jsonb)))::public.exam_quote_payment_method[],
        array['cash','pix','invoice']::public.exam_quote_payment_method[]
      ),
      nullif(p_payload->>'billingTerms', ''),
      nullif(p_payload->>'specialConditions', ''),
      nullif(p_payload->>'serviceHours', ''),
      nullif(p_payload->>'schedulingPhone', ''),
      nullif(p_payload->>'schedulingEmail', ''),
      nullif(p_payload->>'additionalNotes', ''),
      coalesce((p_payload->>'includeInstitutionalPage')::boolean, false)
    )
    returning * into v_quote;

    perform public.replace_exam_quote_children(v_quote.id, p_payload);

    if p_status = 'issued' then
      update public.exam_quotes
         set status = 'issued', issued_at = now()
       where id = v_quote.id
       returning * into v_quote;
    end if;

    return v_quote;
  end if;

  -- -----------------------------------------------------------------------
  -- Atualizacao / revisao / transicao
  -- -----------------------------------------------------------------------
  select * into v_existing from public.exam_quotes where id = p_quote_id for update;
  if not found then
    raise exception 'Orcamento nao encontrado.' using errcode = 'P0002';
  end if;
  if p_expected_version is not null and v_existing.version <> p_expected_version then
    raise exception 'Orcamento alterado em outra sessao (versao %). Recarregue antes de salvar.', v_existing.version
      using errcode = '40001';
  end if;

  if p_status <> v_existing.status then
    if not (
      (v_existing.status = 'draft' and p_status in ('issued', 'cancelled'))
      or (v_existing.status = 'issued' and p_status in ('approved', 'rejected', 'cancelled'))
      or (v_existing.status = 'approved' and p_status = 'cancelled')
      or (v_existing.status = 'rejected' and p_status = 'cancelled')
    ) then
      raise exception 'Transicao de status nao permitida (% -> %).', v_existing.status, p_status
        using errcode = '42501';
    end if;
  end if;

  v_changed := public.exam_quote_content_signature(v_existing)
    is distinct from public.exam_quote_payload_signature(p_payload);
  v_terminal_target := p_status in ('approved', 'rejected', 'cancelled');

  -- Transicao para um estado terminal muda apenas a situacao. O payload nao e
  -- aplicado, para que um cancelamento ou rejeicao nao arraste edicoes nao
  -- intencionais para uma proposta que ficara encerrada.
  if v_terminal_target and p_status <> v_existing.status then
    v_changed := false;
  end if;

  -- Approved, rejected e cancelled sao imutaveis. Reabrir exige duplicar.
  if v_changed and v_existing.status in ('approved', 'rejected', 'cancelled') then
    raise exception 'Proposta % nao pode ser alterada. Duplique para iniciar uma nova proposta.', v_existing.status
      using errcode = '42501';
  end if;

  -- Revisao de proposta emitida: snapshot da versao anterior antes de substituir
  -- os dados comerciais. O motivo e obrigatorio e a versao e incrementada no
  -- servidor.
  if v_changed and v_existing.status = 'issued' then
    if v_reason is null or char_length(v_reason) < 5 then
      raise exception 'Informe o motivo da revisao (minimo 5 caracteres).' using errcode = '22023';
    end if;
    v_snapshot := public.exam_quote_snapshot(v_existing);
    insert into public.exam_quote_revisions(quote_id, version, reason, snapshot, created_by)
    values (v_existing.id, v_existing.version, v_reason, v_snapshot, auth.uid());
  end if;

  if p_status = 'issued' then
    if v_changed then
      v_has_items := jsonb_array_length(coalesce(p_payload->'items', '[]'::jsonb)) > 0;
      if not v_has_items then
        raise exception 'Nao e possivel emitir um orcamento sem exames.' using errcode = '22023';
      end if;
    elsif not exists (select 1 from public.exam_quote_items i where i.quote_id = v_existing.id) then
      raise exception 'Nao e possivel emitir um orcamento sem exames.' using errcode = '22023';
    end if;
  end if;

  if v_changed then
    update public.exam_quotes
       set status = p_status,
           pricing_mode = coalesce((p_payload->>'pricingMode')::public.exam_quote_pricing_mode, v_existing.pricing_mode),
           client_id = case
             when p_payload->'client'->>'clientId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
               then (p_payload->'client'->>'clientId')::uuid
             else null
           end,
           client_legal_name = p_payload->'client'->>'legalName',
           client_tax_id = nullif(p_payload->'client'->>'taxId', ''),
           client_email = nullif(p_payload->'client'->>'email', ''),
           client_phone = nullif(p_payload->'client'->>'phone', ''),
           client_address = nullif(p_payload->'client'->>'address', ''),
           issue_date = (p_payload->>'issueDate')::date,
           validity_days = coalesce((p_payload->>'validityDays')::integer, v_existing.validity_days),
           due_date = (p_payload->>'issueDate')::date + coalesce((p_payload->>'validityDays')::integer, v_existing.validity_days),
           commercial_owner = p_payload->>'commercialOwner',
           title = p_payload->>'title',
           intro_text = nullif(p_payload->>'introText', ''),
           notes = nullif(p_payload->>'notes', ''),
           discount_cents = coalesce((p_payload->>'discountCents')::bigint, 0),
           addition_cents = coalesce((p_payload->>'additionCents')::bigint, 0),
           discount_reason = nullif(p_payload->>'discountReason', ''),
           payment_methods = coalesce(
             array(select jsonb_array_elements_text(coalesce(p_payload->'paymentMethods', '[]'::jsonb)))::public.exam_quote_payment_method[],
             v_existing.payment_methods
           ),
           billing_terms = nullif(p_payload->>'billingTerms', ''),
           special_conditions = nullif(p_payload->>'specialConditions', ''),
           service_hours = nullif(p_payload->>'serviceHours', ''),
           scheduling_phone = nullif(p_payload->>'schedulingPhone', ''),
           scheduling_email = nullif(p_payload->>'schedulingEmail', ''),
           additional_notes = nullif(p_payload->>'additionalNotes', ''),
           include_institutional_page = coalesce((p_payload->>'includeInstitutionalPage')::boolean, false),
           version = v_existing.version + case
             when v_existing.status = 'issued' then 1 else 0
           end,
           issued_at = case when p_status = 'issued' then coalesce(v_existing.issued_at, now()) else v_existing.issued_at end,
           approved_at = case when p_status = 'approved' then coalesce(v_existing.approved_at, now()) else v_existing.approved_at end,
           cancelled_at = case when p_status = 'cancelled' then coalesce(v_existing.cancelled_at, now()) else v_existing.cancelled_at end
     where id = v_existing.id
     returning * into v_quote;

    perform public.replace_exam_quote_children(v_quote.id, p_payload);
  elsif p_status <> v_existing.status then
    update public.exam_quotes
       set status = p_status,
           issued_at = case when p_status = 'issued' then coalesce(v_existing.issued_at, now()) else v_existing.issued_at end,
           approved_at = case when p_status = 'approved' then coalesce(v_existing.approved_at, now()) else v_existing.approved_at end,
           cancelled_at = case when p_status = 'cancelled' then coalesce(v_existing.cancelled_at, now()) else v_existing.cancelled_at end
     where id = v_existing.id
     returning * into v_quote;
  else
    v_quote := v_existing;
  end if;

  return v_quote;
end;
$$;

create or replace function public.delete_exam_quote_draft(p_quote_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.exam_quote_status;
begin
  if not coalesce(public.is_internal_user(), false) then
    raise exception 'Usuario interno ativo obrigatorio.' using errcode = '42501';
  end if;

  select status into v_status from public.exam_quotes where id = p_quote_id for update;
  if not found then
    raise exception 'Orcamento nao encontrado.' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'Somente rascunhos podem ser excluidos. Cancele a proposta emitida para preservar o historico.'
      using errcode = '42501';
  end if;

  delete from public.exam_quotes where id = p_quote_id;
end;
$$;

create or replace function public.duplicate_exam_quote(p_quote_id uuid)
returns public.exam_quotes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source public.exam_quotes;
  v_copy public.exam_quotes;
begin
  if not coalesce(public.is_internal_user(), false) then
    raise exception 'Usuario interno ativo obrigatorio.' using errcode = '42501';
  end if;

  select * into v_source from public.exam_quotes where id = p_quote_id;
  if not found then
    raise exception 'Orcamento nao encontrado para duplicar.' using errcode = 'P0002';
  end if;

  insert into public.exam_quotes(
    status, pricing_mode, client_id, client_legal_name, client_tax_id, client_email,
    client_phone, client_address, issue_date, validity_days, due_date,
    commercial_owner, title, intro_text, notes, discount_cents, addition_cents,
    discount_reason, payment_methods, billing_terms, special_conditions,
    service_hours, scheduling_phone, scheduling_email, additional_notes,
    include_institutional_page
  )
  values (
    'draft', v_source.pricing_mode, v_source.client_id, v_source.client_legal_name,
    v_source.client_tax_id, v_source.client_email, v_source.client_phone,
    v_source.client_address, current_date, v_source.validity_days,
    current_date + v_source.validity_days, v_source.commercial_owner,
    left(v_source.title || ' (copia)', 200), v_source.intro_text, v_source.notes,
    v_source.discount_cents, v_source.addition_cents, v_source.discount_reason,
    v_source.payment_methods, v_source.billing_terms, v_source.special_conditions,
    v_source.service_hours, v_source.scheduling_phone, v_source.scheduling_email,
    v_source.additional_notes, v_source.include_institutional_page
  )
  returning * into v_copy;

  insert into public.exam_quote_items(
    quote_id, catalog_item_id, code, description, category, unit_price_cents,
    quantity, discount_cents, delivery_days, sort_order
  )
  select v_copy.id, i.catalog_item_id, i.code, i.description, i.category,
         i.unit_price_cents, i.quantity, i.discount_cents, i.delivery_days, i.sort_order
    from public.exam_quote_items i
   where i.quote_id = v_source.id;

  insert into public.exam_quote_programs(quote_id, description, price_cents, sort_order)
  select v_copy.id, pr.description, pr.price_cents, pr.sort_order
    from public.exam_quote_programs pr
   where pr.quote_id = v_source.id;

  return v_copy;
end;
$$;

revoke all on function public.submit_exam_quote(uuid, integer, public.exam_quote_status, text, jsonb) from public, anon, authenticated;
revoke all on function public.delete_exam_quote_draft(uuid) from public, anon, authenticated;
revoke all on function public.duplicate_exam_quote(uuid) from public, anon, authenticated;
revoke all on function public.replace_exam_quote_children(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.exam_quote_content_signature(public.exam_quotes) from public, anon, authenticated;
revoke all on function public.exam_quote_payload_signature(jsonb) from public, anon, authenticated;
revoke all on function public.exam_quote_snapshot(public.exam_quotes) from public, anon, authenticated;

grant execute on function public.submit_exam_quote(uuid, integer, public.exam_quote_status, text, jsonb) to authenticated;
grant execute on function public.delete_exam_quote_draft(uuid) to authenticated;
grant execute on function public.duplicate_exam_quote(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS and grants
--
-- O cliente so le. Escrita direta e negada por ACL e pelas guardas; as RPCs
-- SECURITY DEFINER sao o unico caminho de escrita.
-- ---------------------------------------------------------------------------

alter table public.exam_quotes enable row level security;
alter table public.exam_quotes force row level security;
alter table public.exam_quote_items enable row level security;
alter table public.exam_quote_items force row level security;
alter table public.exam_quote_programs enable row level security;
alter table public.exam_quote_programs force row level security;
alter table public.exam_quote_revisions enable row level security;
alter table public.exam_quote_revisions force row level security;

-- Policies das tabelas de orcamento sao declaradas TO public de proposito.
-- A barreira efetiva e a ACL: revoke all remove SELECT/INSERT/UPDATE/DELETE de
-- public/anon/authenticated e apenas SELECT e reconcedido a authenticated. Como
-- as RPCs SECURITY DEFINER podem ser executadas por um owner sem BYPASSRLS em
-- uma instalacao endurecida, a policy precisa valer tambem para esse owner;
-- do contrario a propria RPC seria bloqueada pelo FORCE ROW LEVEL SECURITY.
-- authenticated nao recebe grant de escrita, portanto TO public nao abre
-- escrita direta para clientes.
create policy exam_quotes_select_internal on public.exam_quotes
for select to public using (public.is_internal_user());
create policy exam_quotes_insert_system on public.exam_quotes
for insert to public with check (public.is_internal_user());
create policy exam_quotes_update_system on public.exam_quotes
for update to public using (public.is_internal_user()) with check (public.is_internal_user());
create policy exam_quotes_delete_system on public.exam_quotes
for delete to public using (public.is_internal_user());

create policy exam_quote_items_select_internal on public.exam_quote_items
for select to public using (public.is_internal_user());
create policy exam_quote_items_write_system on public.exam_quote_items
for all to public using (public.is_internal_user()) with check (public.is_internal_user());
create policy exam_quote_programs_select_internal on public.exam_quote_programs
for select to public using (public.is_internal_user());
create policy exam_quote_programs_write_system on public.exam_quote_programs
for all to public using (public.is_internal_user()) with check (public.is_internal_user());
create policy exam_quote_revisions_select_internal on public.exam_quote_revisions
for select to public using (public.is_internal_user());
create policy exam_quote_revisions_insert_system on public.exam_quote_revisions
for insert to public with check (public.is_internal_user());

revoke all on public.exam_quotes, public.exam_quote_items, public.exam_quote_programs, public.exam_quote_revisions
  from public, anon, authenticated;
grant select on public.exam_quotes, public.exam_quote_items, public.exam_quote_programs, public.exam_quote_revisions
  to authenticated;

-- ---------------------------------------------------------------------------
-- Seed: 14 example exams. Prices and delivery windows are references subject
-- to administrative review; they are not an official price list.
-- ---------------------------------------------------------------------------

insert into public.exam_catalog_items(code, description, category, unit_price_cents, delivery_days, sort_order, notes)
values
  ('EXA-001', 'Exame clinico ocupacional - ASO', 'clinico', 5000, 3, 10, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-002', 'Audiometria tonal', 'audiometria', 5000, 3, 20, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-003', 'Acuidade visual', 'oftalmologia', 6000, 3, 30, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-004', 'Avaliacao psicossocial', 'psicossocial', 10000, 5, 40, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-005', 'Espirometria', 'espirometria', 6000, 3, 50, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-006', 'Hemograma completo', 'laboratorio', 2500, 2, 60, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-007', 'Glicemia de jejum', 'laboratorio', 2000, 2, 70, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-008', 'Radiografia de torax - OIT', 'imagem', 8000, 3, 80, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-009', 'Radiografia de coluna lombossacra', 'imagem', 8000, 3, 90, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-010', 'Eletrocardiograma - ECG', 'cardiologia', 5000, 3, 100, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-011', 'Eletroencefalograma - EEG', 'neurologia', 10000, 5, 110, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-012', 'Triglicerideos', 'laboratorio', 2900, 2, 120, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-013', 'Tipagem sanguinea e fator RH', 'laboratorio', 6000, 2, 130, 'Valor de exemplo sujeito a revisao administrativa.'),
  ('EXA-014', 'Colesterol total', 'laboratorio', 2500, 2, 140, 'Valor de exemplo sujeito a revisao administrativa.')
on conflict (code) do nothing;

insert into public.exam_quote_settings(
  id, company_name, address, phone, email, scheduling_phone, scheduling_email, business_hours,
  institutional_text, default_intro_text, default_notes, default_payment_terms,
  default_special_conditions, default_validity_days
)
values (
  'default',
  'Efetiva Seguranca e Saude do Trabalho',
  'Travessa Moraes Sarmento, 601-A, Santa Clara, Santarem - PA',
  '(93) 98122-7156',
  'contato@efetivasst.com.br',
  '(93) 99454-7775',
  'contato@efetivasst.com.br',
  'Segunda a sexta-feira, das 07h00 as 12h00 e das 14h00 as 17h00.',
  'A Efetiva Seguranca e Saude do Trabalho atua em Santarem/PA apoiando empresas no cumprimento das exigencias de saude e seguranca do trabalho, com atendimento humanizado e laudos emitidos por profissionais habilitados.',
  'Apresentamos a seguir a proposta de exames ocupacionais elaborada para atender a necessidade da empresa, observadas as exigencias legais aplicaveis e o escopo informado.',
  'Valores sujeitos a alteracao conforme demanda especifica ou necessidade de exames complementares adicionais. Exames que nao exigem jejum podem ser agendados nos periodos da manha ou da tarde, conforme disponibilidade. O prazo de entrega dos laudos varia conforme o tipo de exame realizado.',
  'A vista, Pix ou faturamento, conforme condicoes acordadas entre as partes.',
  'Para melhor organizacao, solicitamos que o agendamento seja feito com antecedencia. Caso necessario, a via fisica do ASO podera ser retirada diretamente na recepcao da clinica.',
  30
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Storage intentionally deferred.
--
-- Logo e imagens institucionais usam data URL no proprio banco (colunas
-- logo_data_url e exam_quote_images.data_url), eliminando a divergencia entre
-- o modelo do aplicativo e caminhos de Storage. Nenhum bucket e criado. Se o
-- volume de imagens crescer, a estrategia recomendada e um bucket privado com
-- upload server-side e URLs assinadas, documentada em docs/61.
-- ---------------------------------------------------------------------------

commit;
