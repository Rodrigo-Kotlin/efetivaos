-- EFETIVAOS ENGENHARIA ENG-05
-- Migration preparada para homologacao. NAO aplicar automaticamente.
--
-- A feature usa tabelas e RPCs exclusivas. Clientes sao referenciados por
-- public.clients; nenhuma tabela, funcao ou trigger exam_* e reutilizada.
begin;

create table public.engineering_service_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint engineering_service_categories_code_chk check (code ~ '^[a-z0-9][a-z0-9_-]{1,79}$'),
  constraint engineering_service_categories_name_chk check (char_length(btrim(name)) between 2 and 160),
  constraint engineering_service_categories_sort_chk check (sort_order >= 0)
);

create table public.engineering_services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.engineering_service_categories(id) on delete restrict,
  code text not null unique,
  name text not null,
  short_description text,
  technical_description text,
  default_unit text not null,
  default_pricing_mode text not null,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint engineering_services_code_chk check (code ~ '^[A-Z0-9][A-Z0-9_-]{1,39}$'),
  constraint engineering_services_mode_chk check (default_pricing_mode in ('fixed','quantity_unit','per_participant','per_group','project_global','implementation_recurring')),
  constraint engineering_services_unit_chk check (char_length(btrim(default_unit)) between 1 and 80)
);

create table public.engineering_templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  proposal_kind text not null,
  description text,
  active boolean not null default true,
  current_version_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint engineering_templates_kind_chk check (proposal_kind in ('objective','detailed','training','recurring'))
);

create table public.engineering_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.engineering_templates(id) on delete restrict,
  version_number integer not null,
  status text not null default 'draft',
  schema_json jsonb not null default '{}'::jsonb,
  section_blueprint_json jsonb not null default '[]'::jsonb,
  source_reference text,
  published_at timestamptz,
  published_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  unique (template_id, version_number),
  constraint engineering_template_versions_number_chk check (version_number > 0),
  constraint engineering_template_versions_status_chk check (status in ('draft','published','retired')),
  constraint engineering_template_versions_published_chk check (status <> 'published' or published_at is not null)
);

alter table public.engineering_templates
  add constraint engineering_templates_current_version_fk
  foreign key (current_version_id) references public.engineering_template_versions(id) on delete restrict;

create table public.engineering_proposal_counters (
  proposal_year integer primary key,
  last_sequence bigint not null default 0,
  updated_at timestamptz not null default now(),
  constraint engineering_proposal_counters_year_chk check (proposal_year between 2000 and 9999),
  constraint engineering_proposal_counters_sequence_chk check (last_sequence >= 0)
);

create table public.engineering_proposals (
  id uuid primary key default gen_random_uuid(),
  proposal_number text,
  proposal_year integer not null default extract(year from now())::integer,
  number_sequence bigint,
  client_id uuid references public.clients(id) on delete set null,
  client_name_snapshot text not null default 'Cliente não informado',
  template_id uuid references public.engineering_templates(id) on delete restrict,
  template_version_id uuid references public.engineering_template_versions(id) on delete restrict,
  proposal_kind text not null,
  status text not null default 'draft',
  title text not null,
  objective text,
  currency text not null default 'BRL',
  current_revision integer not null default 0,
  expected_updated_at timestamptz not null default now(),
  render_document_json jsonb,
  commercial_adjustment_json jsonb not null default '{"mode":"fixed","value":""}'::jsonb,
  commercial_expenses_json jsonb not null default '[]'::jsonb,
  commercial_tax_json jsonb not null default '{"mode":"none","value":""}'::jsonb,
  commercial_installments_json jsonb not null default '{"count":1,"valuesCents":[0]}'::jsonb,
  issued_at timestamptz,
  valid_until date,
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint engineering_proposals_number_unique unique (proposal_year, proposal_number),
  constraint engineering_proposals_kind_chk check (proposal_kind in ('objective','detailed','training','recurring')),
  constraint engineering_proposals_status_chk check (status in ('draft','ready','issued','accepted','rejected','cancelled')),
  constraint engineering_proposals_currency_chk check (currency = 'BRL'),
  constraint engineering_proposals_revision_chk check (current_revision >= 0),
  constraint engineering_proposals_title_chk check (char_length(btrim(title)) between 2 and 240),
  constraint engineering_proposals_number_pair_chk check ((proposal_number is null and number_sequence is null) or (proposal_number is not null and number_sequence > 0))
);

create unique index engineering_proposals_number_idx
  on public.engineering_proposals(proposal_year, proposal_number)
  where proposal_number is not null;
create index engineering_proposals_owner_status_idx on public.engineering_proposals(owner_id, status, updated_at desc);
create index engineering_proposals_client_idx on public.engineering_proposals(client_id);

create table public.engineering_proposal_items (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.engineering_proposals(id) on delete cascade,
  sort_order integer not null default 0,
  service_id uuid references public.engineering_services(id) on delete restrict,
  description_snapshot text not null,
  category_snapshot text,
  pricing_mode text not null,
  quantity numeric(14,4) not null default 1,
  unit_label text not null,
  unit_price numeric(14,2) not null default 0,
  global_price numeric(14,2) not null default 0,
  implementation_price numeric(14,2) not null default 0,
  recurring_price numeric(14,2) not null default 0,
  recurring_period integer not null default 0,
  extra_employee_price numeric(14,2) not null default 0,
  franchise_employees integer not null default 0,
  estimated_employees integer not null default 0,
  discount_amount numeric(14,2) not null default 0,
  included_flag boolean not null default false,
  internal_note text,
  commercial_note text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  unique (proposal_id, sort_order),
  constraint engineering_proposal_items_values_chk check (quantity >= 0 and unit_price >= 0 and global_price >= 0 and implementation_price >= 0 and recurring_price >= 0 and recurring_period >= 0 and extra_employee_price >= 0 and franchise_employees >= 0 and estimated_employees >= 0 and discount_amount >= 0),
  constraint engineering_proposal_items_dimension_chk check (
    (pricing_mode <> 'quantity_unit' or (quantity > 0 and quantity = trunc(quantity,3)))
    and (pricing_mode not in ('per_participant','per_group') or (quantity > 0 and quantity = trunc(quantity)))
    and (pricing_mode <> 'implementation_recurring' or recurring_period > 0)),
  constraint engineering_proposal_items_mode_chk check (pricing_mode in ('fixed','quantity_unit','per_participant','per_group','project_global','implementation_recurring'))
);

create table public.engineering_proposal_sections (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.engineering_proposals(id) on delete cascade,
  section_key text not null,
  title text not null,
  content_json jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  visibility boolean not null default true,
  source_template_version_id uuid references public.engineering_template_versions(id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  unique (proposal_id, section_key),
  constraint engineering_proposal_sections_title_chk check (char_length(btrim(title)) between 1 and 240)
);

create table public.engineering_proposal_schedules (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.engineering_proposals(id) on delete cascade,
  phase text not null,
  description text,
  duration_value numeric(12,2),
  duration_unit text,
  sort_order integer not null default 0,
  depends_on_id uuid references public.engineering_proposal_schedules(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint engineering_proposal_schedules_duration_chk check (duration_value is null or duration_value >= 0)
);

create table public.engineering_proposal_terms (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null unique references public.engineering_proposals(id) on delete cascade,
  validity_days integer not null default 30,
  payment_terms_json jsonb not null default '{}'::jsonb,
  logistics_json jsonb not null default '{}'::jsonb,
  taxes_json jsonb not null default '{}'::jsonb,
  art_json jsonb not null default '{}'::jsonb,
  discount_json jsonb not null default '{}'::jsonb,
  inclusions_json jsonb not null default '{}'::jsonb,
  exclusions_json jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint engineering_proposal_terms_validity_chk check (validity_days between 0 and 3650)
);

create table public.engineering_proposal_responsibles (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.engineering_proposals(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  name_snapshot text not null,
  role_label text,
  registration_label text,
  responsibility_type text not null default 'technical',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create table public.engineering_proposal_signatures (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.engineering_proposals(id) on delete cascade,
  responsible_id uuid references public.engineering_proposal_responsibles(id) on delete set null,
  signature_type text not null,
  status text not null default 'pending',
  signed_at timestamptz,
  signature_asset_path text,
  certificate_metadata_json jsonb,
  hash text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint engineering_proposal_signatures_status_chk check (status in ('pending','signed','revoked'))
);

create table public.engineering_proposal_revisions (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.engineering_proposals(id) on delete restrict,
  revision_number integer not null,
  reason text not null,
  status text not null,
  snapshot_json jsonb not null,
  snapshot_hash text not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  pdf_asset_path text,
  pdf_hash text,
  unique (proposal_id, revision_number),
  constraint engineering_proposal_revisions_number_chk check (revision_number > 0),
  constraint engineering_proposal_revisions_status_chk check (status in ('issued','accepted','rejected','cancelled')),
  constraint engineering_proposal_revisions_reason_chk check (char_length(btrim(reason)) between 5 and 500)
);
create index engineering_proposal_revisions_history_idx on public.engineering_proposal_revisions(proposal_id, revision_number desc);

create table public.engineering_proposal_events (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.engineering_proposals(id) on delete restrict,
  revision_id uuid references public.engineering_proposal_revisions(id) on delete restrict,
  event_type text not null,
  payload_json jsonb not null default '{}'::jsonb,
  actor_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index engineering_proposal_events_history_idx on public.engineering_proposal_events(proposal_id, created_at desc);

create table public.engineering_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value_json jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint engineering_settings_key_chk check (key in ('number_pattern','institution','default_terms','letterhead_asset'))
);

do $$ declare t text; begin
  foreach t in array array['engineering_service_categories','engineering_services','engineering_templates','engineering_template_versions','engineering_proposals','engineering_proposal_items','engineering_proposal_sections','engineering_proposal_schedules','engineering_proposal_terms','engineering_proposal_responsibles','engineering_proposal_signatures'] loop
    execute format('create trigger trg_%I_audit before insert or update on public.%I for each row execute function public.set_audit_fields()', t, t);
  end loop;
end $$;

create or replace function public.guard_engineering_published_template()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status in ('published', 'retired') then
      raise exception 'Versao de modelo publicada ou aposentada e imutavel.' using errcode='42501';
    end if;
    return old;
  end if;
  if old.status = 'draft' and new.status not in ('draft', 'published') then
    raise exception 'Transicao de modelo invalida.' using errcode='22023';
  end if;
  if old.status = 'published' then
    if new.status <> 'retired' then
      raise exception 'Versao publicada somente pode ser aposentada.' using errcode='42501';
    end if;
    if new.template_id <> old.template_id
      or new.version_number <> old.version_number
      or new.schema_json <> old.schema_json
      or new.section_blueprint_json <> old.section_blueprint_json
      or new.source_reference is distinct from old.source_reference
      or new.published_at is distinct from old.published_at
      or new.published_by is distinct from old.published_by then
      raise exception 'Conteudo de versao publicada e imutavel.' using errcode='42501';
    end if;
  end if;
  if old.status = 'retired' then
    raise exception 'Versao aposentada e imutavel.' using errcode='42501';
  end if;
  if new.status = 'published' and (new.published_at is null or new.published_by is null) then
    raise exception 'Versao publicada exige data e autor.' using errcode='22023';
  end if;
  return new;
end;
$$;
create trigger trg_engineering_published_template_guard
before update or delete on public.engineering_template_versions
for each row execute function public.guard_engineering_published_template();

create or replace function public.next_engineering_proposal_sequence(p_year integer)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_sequence bigint;
begin
  if not coalesce(public.is_internal_user(), false) then
    raise exception 'Usuario interno ativo obrigatorio.' using errcode = '42501';
  end if;
  if p_year < 2000 or p_year > 9999 then
    raise exception 'Ano invalido para numeracao.' using errcode = '22007';
  end if;
  insert into public.engineering_proposal_counters(proposal_year, last_sequence)
    values (p_year, 1)
    on conflict (proposal_year) do update
      set last_sequence = public.engineering_proposal_counters.last_sequence + 1,
          updated_at = now()
    returning last_sequence into v_sequence;
  return v_sequence;
end;
$$;

create or replace function public.engineering_number(p_year integer, p_sequence bigint)
returns text language sql immutable set search_path = ''
as $$ select 'ENG-' || lpad(p_year::text, 4, '0') || '-' || lpad(p_sequence::text, 5, '0') $$;

-- ENG-02: centavos ou pontos-base. Meio centavo arredonda para cima.
create or replace function public.engineering_adjustment_cents(input jsonb, base_cents numeric, is_tax boolean)
returns numeric language plpgsql immutable set search_path = ''
as $$
declare mode text := input->>'mode'; val text := btrim(input->>'value');
begin
  if jsonb_typeof(input) is distinct from 'object' or mode is null
    or jsonb_typeof(input->'value') is distinct from 'string' then
    raise exception 'Ajuste comercial malformado.' using errcode='22023';
  end if;
  if is_tax and mode='none' then return 0; end if;
  if mode='fixed' then
    if not is_tax and val='' then return 0; end if;
    val := regexp_replace(val, '^R\$[[:space:]]*', '', 'i');
    if val ~ '^[0-9]{1,3}([.][0-9]{3})+,[0-9]{1,2}$' then val := replace(val,'.',''); end if;
  end if;
  if mode not in ('fixed','percentage') or val !~ '^[0-9]{1,14}([.,][0-9]{1,2})?$' then
    raise exception 'Valor ou percentual comercial invalido.' using errcode='22023';
  end if;
  if mode='fixed' then return replace(val,',','.')::numeric * 100; end if;
  return round(base_cents * replace(val,',','.')::numeric / 100);
end;
$$;

create or replace function public.engineering_payload_snapshot(p_proposal_id uuid)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'proposal', to_jsonb(p),
    'client', coalesce((select jsonb_build_object(
      'id', c.id,
      'name', p.client_name_snapshot,
      'legalName', c.legal_name,
      'tradeName', c.trade_name,
      'taxId', c.tax_id,
      'email', c.email,
      'phone', c.phone,
      'city', c.city,
      'state', c.state
    ) from public.clients c where c.id = p.client_id),
      jsonb_build_object('id', p.client_id, 'name', p.client_name_snapshot)),
    'render_document', coalesce(p.render_document_json, '{}'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.sort_order) from public.engineering_proposal_items i where i.proposal_id = p.id), '[]'::jsonb),
    'sections', coalesce((select jsonb_agg(to_jsonb(s) order by s.sort_order) from public.engineering_proposal_sections s where s.proposal_id = p.id), '[]'::jsonb),
    'schedules', coalesce((select jsonb_agg(to_jsonb(s) order by s.sort_order) from public.engineering_proposal_schedules s where s.proposal_id = p.id), '[]'::jsonb),
    'terms', coalesce((select to_jsonb(t) from public.engineering_proposal_terms t where t.proposal_id = p.id), '{}'::jsonb),
    'responsibles', coalesce((select jsonb_agg(to_jsonb(r) order by r.sort_order) from public.engineering_proposal_responsibles r where r.proposal_id = p.id), '[]'::jsonb)
  ) from public.engineering_proposals p where p.id = p_proposal_id;
$$;

create or replace function public.engineering_calculate_financials(p_proposal_id uuid)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  p public.engineering_proposals;
  i public.engineering_proposal_items;
  gross numeric := 0; discounts numeric := 0; initial numeric := 0; monthly numeric := 0;
  upfront numeric; recurring numeric; line numeric; general numeric; tax_base numeric; tax numeric;
  extras numeric := 0; expense jsonb; seen text[] := '{}';
  lines jsonb := '[]'; info jsonb := '[]';
begin
  select * into strict p from public.engineering_proposals where id=p_proposal_id;
  for i in select * from public.engineering_proposal_items where proposal_id=p.id order by sort_order loop
    upfront := case
      when i.included_flag then 0
      when i.pricing_mode='implementation_recurring' then 100*i.implementation_price
      when i.pricing_mode='project_global' then 100*i.global_price
      when i.pricing_mode='fixed' then 100*i.unit_price
      else round(100*i.quantity*i.unit_price) end;
    recurring := case when not i.included_flag and i.pricing_mode='implementation_recurring'
      then 100*(i.recurring_price+i.extra_employee_price*greatest(0,i.estimated_employees-i.franchise_employees))
      else 0 end;
    line := upfront + recurring*i.recurring_period;
    if 100*i.discount_amount > line then
      raise exception 'Desconto superior ao item.' using errcode='22023';
    end if;
    gross := gross + line;
    discounts := discounts + 100*i.discount_amount;
    initial := initial + upfront;
    monthly := monthly + recurring;
    lines := lines || jsonb_build_array(jsonb_build_object(
      'grossCents',line,'discountCents',100*i.discount_amount,'netCents',line-100*i.discount_amount,
      'initialCents',upfront,'monthlyCents',recurring,'projectedCents',line));
  end loop;
  general := public.engineering_adjustment_cents(p.commercial_adjustment_json,gross-discounts,false);
  if general > gross-discounts then raise exception 'Desconto geral excessivo.' using errcode='22023'; end if;
  if jsonb_typeof(p.commercial_expenses_json) is distinct from 'array' then
    raise exception 'Lista de despesas invalida.' using errcode='22023';
  end if;
  for expense in select value from jsonb_array_elements(p.commercial_expenses_json) loop
    if jsonb_typeof(expense->'id') is distinct from 'string' or btrim(expense->>'id')=''
      or (expense->>'id')=any(seen) or jsonb_typeof(expense->'label') is distinct from 'string'
      or jsonb_typeof(expense->'amountCents') is distinct from 'number'
      or expense->>'amountCents' !~ '^[0-9]{1,16}$'
      or coalesce(expense->>'treatment','') not in ('additional','included','informational') then
      raise exception 'Despesa invalida ou duplicada.' using errcode='22023';
    end if;
    seen := array_append(seen,expense->>'id');
    if expense->>'treatment'='additional' then extras := extras+(expense->>'amountCents')::numeric;
    elsif expense->>'treatment'='informational' then info := info || jsonb_build_array(expense); end if;
  end loop;
  tax_base := gross-discounts-general+extras;
  tax := public.engineering_adjustment_cents(p.commercial_tax_json,tax_base,true);
  if greatest(gross,tax_base+tax) > 9007199254740991 then
    raise exception 'Limite de centavos excedido.' using errcode='22023';
  end if;
  return jsonb_build_object('grossCents',gross,'itemDiscountCents',discounts,'itemNetCents',gross-discounts,
    'generalDiscountCents',general,'additionalExpensesCents',extras,'taxCents',tax,'totalCents',tax_base+tax,
    'initialCents',initial,'monthlyCents',monthly,'projectedCents',gross,
    'informationalExpenses',info,'calculatedItems',lines,'errors','[]'::jsonb);
end;
$$;

create or replace function public.engineering_calculate_total(p_proposal_id uuid)
returns numeric language sql stable set search_path = ''
as $$ select (public.engineering_calculate_financials(p_proposal_id)->>'totalCents')::numeric / 100 $$;

create or replace function public.save_engineering_proposal_draft(
  p_proposal_id uuid,
  p_expected_updated_at timestamptz,
  p_payload jsonb
) returns public.engineering_proposals
language plpgsql security definer set search_path = ''
as $$
declare v_proposal public.engineering_proposals; v_user uuid := auth.uid(); v_kind text := p_payload->>'proposal_kind'; v_title text := nullif(btrim(p_payload->>'title'), '');
  field text; obj jsonb; part jsonb; payments jsonb := p_payload->'installments';
begin
  if not coalesce(public.is_internal_user(), false) or v_user is null then raise exception 'Usuario interno ativo obrigatorio.' using errcode = '42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' or jsonb_typeof(p_payload->'title') is distinct from 'string'
    or jsonb_typeof(p_payload->'adjustment') is distinct from 'object'
    or jsonb_typeof(p_payload->'tax') is distinct from 'object'
    or jsonb_typeof(p_payload->'expenses') is distinct from 'array'
    or v_kind is null or jsonb_typeof(p_payload->'items') is distinct from 'array'
    or jsonb_typeof(p_payload->'sections') is distinct from 'array'
    or jsonb_typeof(p_payload->'conditions') is distinct from 'object'
    or jsonb_typeof(p_payload->'render_document') not in ('null','object')
    or jsonb_typeof(payments->'count') is distinct from 'number'
    or payments->>'count' !~ '^([1-9]|[1-5][0-9]|60)$'
    or jsonb_typeof(payments->'valuesCents') is distinct from 'array' then
    raise exception 'Estrutura de rascunho invalida.' using errcode='22023';
  end if;
  if jsonb_typeof(p_payload->'render_document')='object' and
    (p_payload#>'{render_document,conditions}' is distinct from p_payload->'conditions'
    or p_payload#>'{render_document,expenses}' is distinct from p_payload->'expenses'
    or p_payload#>'{render_document,tax}' is distinct from p_payload->'tax'
    or p_payload#>'{render_document,adjustment}' is distinct from p_payload->'adjustment'
    or p_payload#>'{render_document,commercial,installmentValuesCents}' is distinct from payments->'valuesCents') then
    raise exception 'Documento diverge das condicoes comerciais.' using errcode='22023';
  end if;
  if jsonb_array_length(payments->'valuesCents') <> (payments->>'count')::int then
    raise exception 'Quantidade de parcelas invalida.' using errcode='22023';
  end if;
  for part in select value from jsonb_array_elements(payments->'valuesCents') loop
    if jsonb_typeof(part)<>'number' or part::text !~ '^[0-9]{1,16}$' then
      raise exception 'Parcela invalida.' using errcode='22023';
    end if;
  end loop;
  for obj in select value from jsonb_array_elements(p_payload->'items') loop
    if jsonb_typeof(obj)<>'object' or jsonb_typeof(obj->'description_snapshot') is distinct from 'string'
      or jsonb_typeof(obj->'unit_label') is distinct from 'string'
      or coalesce(obj->>'pricing_mode','') not in ('fixed','quantity_unit','per_participant','per_group','project_global','implementation_recurring')
      or jsonb_typeof(obj->'included_flag') is distinct from 'boolean'
      or jsonb_typeof(obj->'quantity') is distinct from 'number' or obj->>'quantity' !~ '^[0-9]{1,10}([.][0-9]{1,3})?$'
      or jsonb_typeof(obj->'internal_note') not in ('string','null')
      or jsonb_typeof(obj->'commercial_note') not in ('string','null') then
      raise exception 'Item comercial invalido.' using errcode='22023';
    end if;
    foreach field in array array['unit_price','global_price','implementation_price','recurring_price','extra_employee_price','discount_amount'] loop
      if jsonb_typeof(obj->field) is distinct from 'number' or obj->>field !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' then
        raise exception 'Valor monetario invalido: %',field using errcode='22023';
      end if;
    end loop;
    foreach field in array array['sort_order','recurring_period','franchise_employees','estimated_employees'] loop
      if jsonb_typeof(obj->field) is distinct from 'number' or obj->>field !~ '^[0-9]{1,10}$' then
        raise exception 'Inteiro invalido: %',field using errcode='22023';
      end if;
    end loop;
  end loop;
  for obj in select value from jsonb_array_elements(p_payload->'sections') loop
    if jsonb_typeof(obj->'section_key') is distinct from 'string' or jsonb_typeof(obj->'title') is distinct from 'string'
      or jsonb_typeof(obj#>'{content_json,content}') is distinct from 'string'
      or jsonb_typeof(obj->'visibility') is distinct from 'boolean'
      or jsonb_typeof(obj->'sort_order') is distinct from 'number' or obj->>'sort_order' !~ '^[0-9]{1,10}$' then
      raise exception 'Secao invalida.' using errcode='22023';
    end if;
  end loop;
  if v_title is null or char_length(v_title) < 2 then raise exception 'Titulo obrigatorio.' using errcode = '22023'; end if;
  if v_kind not in ('objective','detailed','training','recurring') then raise exception 'Modelo de proposta invalido.' using errcode = '22023'; end if;
  if p_proposal_id is not null and p_expected_updated_at is null then raise exception 'expected_updated_at obrigatorio para editar um rascunho.' using errcode = '40001'; end if;
  if p_proposal_id is null then
    insert into public.engineering_proposals(owner_id, created_by, updated_by, title, objective, proposal_kind, client_id, client_name_snapshot, render_document_json, commercial_adjustment_json, commercial_expenses_json, commercial_tax_json, commercial_installments_json)
      values (v_user, v_user, v_user, v_title, p_payload->>'objective', v_kind, nullif(p_payload->>'client_id','')::uuid, coalesce(nullif(btrim(p_payload->>'client_name_snapshot'), ''), 'Cliente não informado'), p_payload->'render_document', coalesce(p_payload->'adjustment','{"mode":"fixed","value":""}'::jsonb), coalesce(p_payload->'expenses','[]'::jsonb), coalesce(p_payload->'tax','{"mode":"none","value":""}'::jsonb), coalesce(p_payload->'installments','{"count":1,"valuesCents":[0]}'::jsonb))
      returning * into v_proposal;
  else
    update public.engineering_proposals set title=v_title, objective=p_payload->>'objective', proposal_kind=v_kind,
      client_id=nullif(p_payload->>'client_id','')::uuid,
      client_name_snapshot=coalesce(nullif(btrim(p_payload->>'client_name_snapshot'), ''), client_name_snapshot),
      render_document_json=nullif(p_payload->'render_document','null'::jsonb),
      commercial_adjustment_json=coalesce(p_payload->'adjustment', commercial_adjustment_json),
      commercial_expenses_json=coalesce(p_payload->'expenses', commercial_expenses_json),
      commercial_tax_json=coalesce(p_payload->'tax', commercial_tax_json),
      commercial_installments_json=coalesce(p_payload->'installments', commercial_installments_json),
      current_revision=current_revision+1, expected_updated_at=greatest(clock_timestamp(),expected_updated_at+interval '1 microsecond'), updated_at=now(), updated_by=v_user
      where id=p_proposal_id and status='draft' and owner_id=v_user and expected_updated_at=p_expected_updated_at
      returning * into v_proposal;
    if not found then raise exception 'Rascunho inexistente, bloqueado ou desatualizado.' using errcode = '40001'; end if;
    delete from public.engineering_proposal_items where proposal_id=v_proposal.id;
    delete from public.engineering_proposal_sections where proposal_id=v_proposal.id;
  end if;
  insert into public.engineering_proposal_items(proposal_id, sort_order, service_id, description_snapshot, category_snapshot, pricing_mode, quantity, unit_label, unit_price, global_price, implementation_price, recurring_price, recurring_period, extra_employee_price, franchise_employees, estimated_employees, discount_amount, included_flag, internal_note, commercial_note)
    select v_proposal.id, coalesce((x->>'sort_order')::integer, n-1), nullif(x->>'service_id','')::uuid, coalesce(x->>'description_snapshot',''), x->>'category_snapshot', coalesce(x->>'pricing_mode','fixed'), coalesce((x->>'quantity')::numeric,0), coalesce(x->>'unit_label','unidade'), coalesce((x->>'unit_price')::numeric,0), coalesce((x->>'global_price')::numeric,0), coalesce((x->>'implementation_price')::numeric,0), coalesce((x->>'recurring_price')::numeric,0), coalesce((x->>'recurring_period')::integer,0), coalesce((x->>'extra_employee_price')::numeric,0), coalesce((x->>'franchise_employees')::integer,0), coalesce((x->>'estimated_employees')::integer,0), coalesce((x->>'discount_amount')::numeric,0), coalesce((x->>'included_flag')::boolean,false), x->>'internal_note', x->>'commercial_note'
    from jsonb_array_elements(coalesce(p_payload->'items','[]'::jsonb)) with ordinality as t(x,n);
  insert into public.engineering_proposal_sections(proposal_id, section_key, title, content_json, sort_order, visibility)
    select v_proposal.id, x->>'section_key', coalesce(x->>'title',''), coalesce(x->'content_json','{}'::jsonb), coalesce((x->>'sort_order')::integer,n-1), coalesce((x->>'visibility')::boolean,true)
     from jsonb_array_elements(coalesce(p_payload->'sections','[]'::jsonb)) with ordinality as t(x,n);
  insert into public.engineering_proposal_terms(proposal_id, payment_terms_json, logistics_json, taxes_json, discount_json, inclusions_json, exclusions_json)
    values(v_proposal.id, coalesce(p_payload->'conditions'->'payment','{}'::jsonb), coalesce(p_payload->'conditions'->'logistics','{}'::jsonb), coalesce(p_payload->'tax','{}'::jsonb), coalesce(p_payload->'adjustment','{}'::jsonb), coalesce(p_payload->'conditions'->'inclusions','{}'::jsonb), '{}'::jsonb)
    on conflict (proposal_id) do update set payment_terms_json=excluded.payment_terms_json, logistics_json=excluded.logistics_json, taxes_json=excluded.taxes_json, discount_json=excluded.discount_json, inclusions_json=excluded.inclusions_json, updated_at=now(), updated_by=v_user;
  perform public.engineering_calculate_financials(v_proposal.id);
  insert into public.engineering_proposal_events(proposal_id,event_type,payload_json,actor_id) values(v_proposal.id,'draft_saved',jsonb_build_object('revision',v_proposal.current_revision),v_user);
  return v_proposal;
exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception 'Formato ou limite de campo invalido.' using errcode='22023';
end;
$$;

create or replace function public.publish_engineering_proposal_revision(
  p_proposal_id uuid,
  p_expected_updated_at timestamptz,
  p_reason text
) returns public.engineering_proposals
language plpgsql security definer set search_path = ''
as $$
declare v_proposal public.engineering_proposals; v_user uuid := auth.uid(); v_sequence bigint; v_snapshot jsonb; v_render jsonb; v_revision integer; v_revision_id uuid; v_financials jsonb;
  idx integer := 0; item public.engineering_proposal_items; service jsonb; detail jsonb;
  installments jsonb; field text; element jsonb;
begin
  if not coalesce(public.is_internal_user(), false) or v_user is null then raise exception 'Usuario interno ativo obrigatorio.' using errcode='42501'; end if;
  if p_expected_updated_at is null then raise exception 'expected_updated_at obrigatorio para emitir a proposta.' using errcode='40001'; end if;
  select * into v_proposal from public.engineering_proposals where id=p_proposal_id and owner_id=v_user for update;
  if not found or v_proposal.status <> 'draft' then raise exception 'Somente rascunhos do usuario podem ser emitidos.' using errcode='42501'; end if;
  if v_proposal.expected_updated_at <> p_expected_updated_at then raise exception 'Proposta desatualizada.' using errcode='40001'; end if;
  if not exists(select 1 from public.engineering_proposal_items where proposal_id=p_proposal_id) then raise exception 'Inclua ao menos um servico.' using errcode='22023'; end if;
  v_render := v_proposal.render_document_json;
  if jsonb_typeof(v_render) is distinct from 'object'
    or jsonb_typeof(v_render->'commercial') is distinct from 'object'
    or jsonb_typeof(v_render#>'{institution,name}') is distinct from 'string'
    or jsonb_typeof(v_render->'templateVersion') is distinct from 'number'
    or v_render->>'kind' is distinct from v_proposal.proposal_kind
    or v_render->'adjustment' is distinct from v_proposal.commercial_adjustment_json
    or v_render->'tax' is distinct from v_proposal.commercial_tax_json
    or v_render->'expenses' is distinct from v_proposal.commercial_expenses_json then
    raise exception 'Documento de emissao inconsistente.' using errcode='22023';
  end if;
  foreach field in array array['title','client','clientUnit','templateId','schedule','premises'] loop
    if jsonb_typeof(v_render->field) is distinct from 'string' then
      raise exception 'Campo documental invalido: %',field using errcode='22023';
    end if;
  end loop;
  foreach field in array array['payment','validity','inclusions','logistics'] loop
    if jsonb_typeof(v_render->'conditions'->field) is distinct from 'string' then
      raise exception 'Condicao invalida: %',field using errcode='22023';
    end if;
  end loop;
  foreach field in array array['sections','services','structuredFields','responsibilities'] loop
    if jsonb_typeof(v_render->field) is distinct from 'array' then
      raise exception 'Lista invalida: %',field using errcode='22023';
    end if;
    for element in select value from jsonb_array_elements(v_render->field) loop
      if jsonb_typeof(element)<>'object' or (field='sections' and
        (jsonb_typeof(element->'title') is distinct from 'string' or jsonb_typeof(element->'content') is distinct from 'string'))
        or (field='structuredFields' and (jsonb_typeof(element->'label') is distinct from 'string' or jsonb_typeof(element->'value') is distinct from 'string'))
        or (field='responsibilities' and (jsonb_typeof(element->'name') is distinct from 'string' or jsonb_typeof(element->'role') is distinct from 'string')) then
        raise exception 'Elemento invalido: %',field using errcode='22023';
      end if;
    end loop;
  end loop;
  v_financials := public.engineering_calculate_financials(p_proposal_id);
  installments := v_proposal.commercial_installments_json->'valuesCents';
  if jsonb_typeof(installments) is distinct from 'array'
    or jsonb_typeof(v_render#>'{commercial,calculatedItems}') is distinct from 'array' then
    raise exception 'Parcelas ou linhas invalidas.' using errcode='22023';
  end if;
  if (v_financials->>'totalCents')::numeric <= 0 or
    (select sum(value::numeric) from jsonb_array_elements(installments)) is distinct from (v_financials->>'totalCents')::numeric then
    raise exception 'Total negociado ou parcelas invalidas.' using errcode='22023';
  end if;
  for item in select * from public.engineering_proposal_items where proposal_id=p_proposal_id order by sort_order loop
    service := v_render->'services'->idx;
    detail := v_financials->'calculatedItems'->idx;
    if jsonb_typeof(service->'id') is distinct from 'string'
      or service->'netCents' is distinct from detail->'netCents'
      or service->>'mode' is distinct from item.pricing_mode
      or service->'description' is distinct from to_jsonb(item.description_snapshot)
      or service->'unit' is distinct from to_jsonb(item.unit_label) then
      raise exception 'Servico divergente.' using errcode='22023';
    end if;
    v_financials := jsonb_set(v_financials,array['calculatedItems',idx::text],
      detail || jsonb_build_object('id',service->'id','description',item.description_snapshot));
    idx := idx+1;
  end loop;
  v_financials := v_financials || jsonb_build_object('installmentValuesCents',installments);
  if idx <> jsonb_array_length(v_render->'services') or v_render->'commercial' is distinct from v_financials then
    raise exception 'Resumo financeiro diverge do cálculo server-side.' using errcode='22023';
  end if;
  v_sequence := public.next_engineering_proposal_sequence(extract(year from now())::integer);
  v_revision := v_proposal.current_revision + 1;
  update public.engineering_proposals set proposal_year=extract(year from now())::integer, number_sequence=v_sequence,
    proposal_number=public.engineering_number(extract(year from now())::integer,v_sequence), status='issued',
     current_revision=v_revision, issued_at=now(), expected_updated_at=now(), updated_at=now(), updated_by=v_user
     where id=p_proposal_id returning * into v_proposal;
  v_snapshot := public.engineering_payload_snapshot(p_proposal_id);
  v_render := coalesce(v_snapshot->'render_document', '{}'::jsonb);
  v_render := jsonb_set(v_render, '{proposalNumber}', to_jsonb(v_proposal.proposal_number), true);
  v_render := jsonb_set(v_render, '{revisionNumber}', to_jsonb(v_revision), true);
  v_render := v_render || jsonb_build_object('commercial',v_financials,'demonstrative',false);
  v_snapshot := jsonb_set(v_snapshot, '{render_document}', v_render, true);
  v_snapshot := jsonb_set(v_snapshot, '{financials}', v_financials, true);
  v_snapshot := jsonb_set(v_snapshot, '{snapshot_metadata}', jsonb_build_object('proposalNumber', v_proposal.proposal_number, 'proposalYear', v_proposal.proposal_year, 'numberSequence', v_proposal.number_sequence, 'revisionNumber', v_revision, 'client', jsonb_build_object('id', v_proposal.client_id, 'name', v_proposal.client_name_snapshot)), true);
  insert into public.engineering_proposal_revisions(proposal_id,revision_number,reason,status,snapshot_json,snapshot_hash,created_by,published_at)
    values(p_proposal_id,v_revision,coalesce(nullif(btrim(p_reason),''),'Emissão da proposta'),'issued',v_snapshot,encode(extensions.digest(v_snapshot::text,'sha256'),'hex'),v_user,now())
    returning id into v_revision_id;
  insert into public.engineering_proposal_events(proposal_id,revision_id,event_type,payload_json,actor_id)
    values(p_proposal_id,v_revision_id,'proposal_issued',jsonb_build_object('number',v_proposal.proposal_number,'revision',v_revision),v_user);
  return v_proposal;
end;
$$;

create or replace function public.revise_engineering_proposal(p_proposal_id uuid, p_reason text)
returns public.engineering_proposals
language plpgsql security definer set search_path = ''
as $$
declare v_proposal public.engineering_proposals; v_user uuid := auth.uid();
begin
  if not coalesce(public.is_internal_user(), false) or v_user is null then raise exception 'Usuario interno ativo obrigatorio.' using errcode='42501'; end if;
  if char_length(btrim(coalesce(p_reason,''))) < 5 then raise exception 'Motivo da revisão obrigatorio.' using errcode='22023'; end if;
  update public.engineering_proposals set status='draft', proposal_number=null, number_sequence=null, issued_at=null,
    expected_updated_at=now(), updated_at=now(), updated_by=v_user
    where id=p_proposal_id and owner_id=v_user and status in ('issued','accepted','rejected')
    returning * into v_proposal;
  if not found then raise exception 'Somente proposta emitida do usuario pode ser revisada.' using errcode='42501'; end if;
  insert into public.engineering_proposal_events(proposal_id,event_type,payload_json,actor_id)
    values(p_proposal_id,'revision_started',jsonb_build_object('reason',btrim(p_reason)),v_user);
  return v_proposal;
end;
$$;

create or replace function public.cancel_engineering_proposal_draft(p_proposal_id uuid, p_reason text)
returns public.engineering_proposals
language plpgsql security definer set search_path = ''
as $$
declare v_proposal public.engineering_proposals; v_user uuid := auth.uid();
begin
  if not coalesce(public.is_internal_user(), false) or v_user is null then raise exception 'Usuario interno ativo obrigatorio.' using errcode='42501'; end if;
  if char_length(btrim(coalesce(p_reason,''))) < 5 then raise exception 'Motivo do cancelamento obrigatorio.' using errcode='22023'; end if;
  update public.engineering_proposals set status='cancelled', expected_updated_at=now(), updated_at=now(), updated_by=v_user
    where id=p_proposal_id and owner_id=v_user and status='draft'
    returning * into v_proposal;
  if not found then raise exception 'Somente rascunho do usuario pode ser cancelado.' using errcode='42501'; end if;
  insert into public.engineering_proposal_events(proposal_id,event_type,payload_json,actor_id)
    values(p_proposal_id,'draft_cancelled',jsonb_build_object('reason',btrim(p_reason)),v_user);
  return v_proposal;
end;
$$;

create or replace function public.duplicate_engineering_proposal(p_proposal_id uuid)
returns public.engineering_proposals
language plpgsql security definer set search_path = ''
as $$
declare v_source public.engineering_proposals; v_copy public.engineering_proposals; v_user uuid := auth.uid();
  copy_title text; document jsonb;
begin
  if not coalesce(public.is_internal_user(), false) or v_user is null then raise exception 'Usuario interno ativo obrigatorio.' using errcode='42501'; end if;
  select * into v_source from public.engineering_proposals where id=p_proposal_id and owner_id=v_user for share;
  if not found then raise exception 'Proposta nao encontrada.' using errcode='42501'; end if;
  copy_title := left('Cópia — '||v_source.title,240);
  document := nullif(v_source.render_document_json,'null'::jsonb);
  if document is not null then
    if jsonb_typeof(document)<>'object' then raise exception 'Documento invalido.' using errcode='22023'; end if;
    document := (document - 'proposalNumber' - 'revisionNumber') ||
      jsonb_build_object('title',copy_title,'demonstrative',true);
  end if;
  insert into public.engineering_proposals(owner_id,created_by,updated_by,title,objective,proposal_kind,client_id,
    client_name_snapshot,template_id,template_version_id,valid_until,render_document_json,
    commercial_adjustment_json,commercial_expenses_json,commercial_tax_json,commercial_installments_json)
    values(v_user,v_user,v_user,copy_title,v_source.objective,v_source.proposal_kind,v_source.client_id,
      v_source.client_name_snapshot,v_source.template_id,v_source.template_version_id,v_source.valid_until,document,
      v_source.commercial_adjustment_json,v_source.commercial_expenses_json,v_source.commercial_tax_json,v_source.commercial_installments_json)
    returning * into v_copy;
  insert into public.engineering_proposal_items(proposal_id,sort_order,service_id,description_snapshot,category_snapshot,
    pricing_mode,quantity,unit_label,unit_price,global_price,implementation_price,recurring_price,recurring_period,
    extra_employee_price,franchise_employees,estimated_employees,discount_amount,included_flag,internal_note,commercial_note)
    select v_copy.id,sort_order,service_id,description_snapshot,category_snapshot,
      pricing_mode,quantity,unit_label,unit_price,global_price,implementation_price,recurring_price,recurring_period,
      extra_employee_price,franchise_employees,estimated_employees,discount_amount,included_flag,internal_note,commercial_note
    from public.engineering_proposal_items where proposal_id=v_source.id;
  insert into public.engineering_proposal_terms(proposal_id,validity_days,payment_terms_json,logistics_json,taxes_json,
    art_json,discount_json,inclusions_json,exclusions_json,notes)
    select v_copy.id,validity_days,payment_terms_json,logistics_json,taxes_json,
      art_json,discount_json,inclusions_json,exclusions_json,notes
    from public.engineering_proposal_terms where proposal_id=v_source.id;
  insert into public.engineering_proposal_responsibles(proposal_id,profile_id,name_snapshot,role_label,
    registration_label,responsibility_type,sort_order)
    select v_copy.id,profile_id,name_snapshot,role_label,registration_label,responsibility_type,sort_order
    from public.engineering_proposal_responsibles where proposal_id=v_source.id;
  -- Materializar o mapa uma vez, inclusive para dependências fora da ordem de inserção.
  with phases as materialized (
    select s.*,gen_random_uuid() as copy_id from public.engineering_proposal_schedules s where proposal_id=v_source.id
  )
  insert into public.engineering_proposal_schedules(id,proposal_id,phase,description,duration_value,duration_unit,
    sort_order,depends_on_id,notes)
    select s.copy_id,v_copy.id,s.phase,s.description,s.duration_value,s.duration_unit,s.sort_order,parent.copy_id,s.notes
    from phases s left join phases parent on parent.id=s.depends_on_id;
  insert into public.engineering_proposal_sections(proposal_id,section_key,title,content_json,sort_order,visibility,source_template_version_id)
    select v_copy.id,section_key,title,content_json,sort_order,visibility,source_template_version_id from public.engineering_proposal_sections where proposal_id=v_source.id;
  insert into public.engineering_proposal_events(proposal_id,event_type,payload_json,actor_id) values(v_copy.id,'proposal_duplicated',jsonb_build_object('source_id',v_source.id),v_user);
  return v_copy;
end;
$$;

create or replace function public.guard_engineering_revision_write()
returns trigger language plpgsql set search_path = ''
as $$ begin raise exception 'Historico de propostas e somente leitura.' using errcode='42501'; end; $$;
create trigger trg_engineering_revision_guard before update or delete on public.engineering_proposal_revisions for each row execute function public.guard_engineering_revision_write();
create trigger trg_engineering_event_guard before update or delete on public.engineering_proposal_events for each row execute function public.guard_engineering_revision_write();

do $$ declare t text; begin
  foreach t in array array['engineering_service_categories','engineering_services','engineering_templates','engineering_template_versions','engineering_proposal_counters','engineering_proposals','engineering_proposal_items','engineering_proposal_sections','engineering_proposal_schedules','engineering_proposal_terms','engineering_proposal_responsibles','engineering_proposal_signatures','engineering_proposal_revisions','engineering_proposal_events','engineering_settings'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('alter table public.%I force row level security',t);
  end loop;
end $$;

create policy engineering_catalog_select on public.engineering_service_categories for select to authenticated using (public.is_internal_user());
create policy engineering_catalog_admin on public.engineering_service_categories for all to authenticated using (public.is_internal_user() and public.is_admin()) with check (public.is_internal_user() and public.is_admin());
create policy engineering_services_select on public.engineering_services for select to authenticated using (public.is_internal_user());
create policy engineering_services_admin on public.engineering_services for all to authenticated using (public.is_internal_user() and public.is_admin()) with check (public.is_internal_user() and public.is_admin());
create policy engineering_templates_select on public.engineering_templates for select to authenticated using (public.is_internal_user());
create policy engineering_templates_admin on public.engineering_templates for all to authenticated using (public.is_internal_user() and public.is_admin()) with check (public.is_internal_user() and public.is_admin());
create policy engineering_template_versions_select on public.engineering_template_versions for select to authenticated using (public.is_internal_user());
create policy engineering_template_versions_admin on public.engineering_template_versions for all to authenticated using (public.is_internal_user() and public.is_admin()) with check (public.is_internal_user() and public.is_admin());
create policy engineering_proposals_internal_select on public.engineering_proposals for select to authenticated using (public.is_internal_user() and (owner_id=auth.uid() or public.is_admin()));
create policy engineering_proposal_children_select on public.engineering_proposal_items for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_sections_internal_select on public.engineering_proposal_sections for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_schedule_internal_select on public.engineering_proposal_schedules for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_terms_internal_select on public.engineering_proposal_terms for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_responsibles_internal_select on public.engineering_proposal_responsibles for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_signatures_internal_select on public.engineering_proposal_signatures for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_revisions_internal_select on public.engineering_proposal_revisions for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_events_internal_select on public.engineering_proposal_events for select to authenticated using (public.is_internal_user() and exists(select 1 from public.engineering_proposals p where p.id=proposal_id and (p.owner_id=auth.uid() or public.is_admin())));
create policy engineering_settings_select on public.engineering_settings for select to authenticated using (public.is_internal_user());
create policy engineering_settings_admin on public.engineering_settings for all to authenticated using (public.is_internal_user() and public.is_admin()) with check (public.is_internal_user() and public.is_admin());

revoke all on public.engineering_proposal_counters from authenticated;
revoke all on public.engineering_proposal_revisions, public.engineering_proposal_events from authenticated;
grant select on public.engineering_service_categories, public.engineering_services, public.engineering_templates, public.engineering_template_versions, public.engineering_proposals, public.engineering_proposal_items, public.engineering_proposal_sections, public.engineering_proposal_schedules, public.engineering_proposal_terms, public.engineering_proposal_responsibles, public.engineering_proposal_signatures, public.engineering_proposal_revisions, public.engineering_proposal_events, public.engineering_settings to authenticated;
grant insert, update, delete on public.engineering_service_categories, public.engineering_services, public.engineering_templates, public.engineering_template_versions, public.engineering_settings to authenticated;
grant execute on function public.save_engineering_proposal_draft(uuid,timestamptz,jsonb) to authenticated;
grant execute on function public.publish_engineering_proposal_revision(uuid,timestamptz,text) to authenticated;
grant execute on function public.duplicate_engineering_proposal(uuid) to authenticated;
grant execute on function public.revise_engineering_proposal(uuid,text) to authenticated;
grant execute on function public.cancel_engineering_proposal_draft(uuid,text) to authenticated;
revoke all on function public.next_engineering_proposal_sequence(integer) from public,anon,authenticated;
revoke all on function public.engineering_number(integer,bigint) from public,anon,authenticated;
revoke all on function public.engineering_adjustment_cents(jsonb,numeric,boolean) from public,anon,authenticated;
revoke all on function public.engineering_payload_snapshot(uuid) from public,anon,authenticated;
revoke all on function public.engineering_calculate_financials(uuid) from public,anon,authenticated;
revoke all on function public.engineering_calculate_total(uuid) from public,anon,authenticated;
revoke all on function public.save_engineering_proposal_draft(uuid,timestamptz,jsonb) from public,anon;
revoke all on function public.publish_engineering_proposal_revision(uuid,timestamptz,text) from public,anon;
revoke all on function public.duplicate_engineering_proposal(uuid) from public,anon;
revoke all on function public.revise_engineering_proposal(uuid,text) from public,anon;
revoke all on function public.cancel_engineering_proposal_draft(uuid,text) from public,anon;
commit;
