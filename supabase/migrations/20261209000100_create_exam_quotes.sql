-- EFETIVAOS ORCAMENTOS-EXAMES-01
-- Preparada para homologacao. NAO aplicar automaticamente em producao.
-- Enquanto esta migracao nao for aplicada, o modulo opera em repositorio local
-- de demonstracao no navegador.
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
  logo_storage_path text,
  include_institutional_page_default boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint exam_quote_settings_singleton_chk check (id = 'default'),
  constraint exam_quote_settings_validity_chk check (default_validity_days between 1 and 365),
  constraint exam_quote_settings_pattern_chk check (number_pattern like '%{SEQ%}'),
  constraint exam_quote_settings_name_chk check (char_length(btrim(company_name)) between 2 and 160)
);

create table public.exam_quote_images (
  id uuid primary key default gen_random_uuid(),
  settings_id text not null default 'default' references public.exam_quote_settings(id) on delete cascade,
  storage_path text not null unique,
  caption text,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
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

revoke all on function public.next_exam_quote_sequence(integer) from public, anon;
grant execute on function public.next_exam_quote_sequence(integer) to authenticated;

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
  number text,
  number_pattern text not null default 'ORC-EX-{YYYY}-{SEQ:4}',
  number_year integer not null,
  number_sequence bigint,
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
  constraint exam_quotes_number_chk check (number is null or char_length(btrim(number)) between 3 and 80),
  constraint exam_quotes_year_chk check (number_year between 2000 and 9999),
  constraint exam_quotes_sequence_chk check (number_sequence is null or number_sequence > 0),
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

create unique index idx_exam_quotes_number on public.exam_quotes(number) where number is not null;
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
  constraint exam_quote_revisions_unique unique (quote_id, version)
);

create index idx_exam_quote_revisions_quote on public.exam_quote_revisions(quote_id, version desc);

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
  if new.number is not null and new.number_sequence is not null then
    return new;
  end if;

  select coalesce(s.number_pattern, 'ORC-EX-{YYYY}-{SEQ:4}')
    into v_pattern
    from public.exam_quote_settings s
   where s.id = 'default';
  v_pattern := coalesce(v_pattern, 'ORC-EX-{YYYY}-{SEQ:4}');

  v_sequence := public.next_exam_quote_sequence(new.number_year);
  new.number_sequence := v_sequence;
  new.number_pattern := v_pattern;
  new.number := public.render_exam_quote_number(v_pattern, new.number_year, extract(month from new.issue_date)::integer, v_sequence);
  return new;
end;
$$;

revoke all on function public.assign_exam_quote_number() from public, anon, authenticated;
create trigger trg_exam_quotes_assign_number before insert on public.exam_quotes
for each row execute function public.assign_exam_quote_number();

create or replace function public.snapshot_exam_quote_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_snapshot jsonb;
begin
  if old.status not in ('issued', 'approved') then
    return new;
  end if;
  if new is not distinct from old then
    return new;
  end if;

  v_reason := nullif(btrim(coalesce(current_setting('efetiva.revision_reason', true), '')), '');
  if v_reason is null then
    v_reason := 'Revisao de proposta emitida.';
  end if;

  select to_jsonb(old) || jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.sort_order, i.created_at) from public.exam_quote_items i where i.quote_id = old.id), '[]'::jsonb),
    'programs', coalesce((select jsonb_agg(to_jsonb(p) order by p.sort_order, p.created_at) from public.exam_quote_programs p where p.quote_id = old.id), '[]'::jsonb)
  ) into v_snapshot;

  insert into public.exam_quote_revisions(quote_id, version, reason, snapshot, created_by)
  values (old.id, old.version, v_reason, v_snapshot, auth.uid());

  new.version := old.version + 1;
  return new;
end;
$$;

revoke all on function public.snapshot_exam_quote_revision() from public, anon, authenticated;
create trigger trg_exam_quotes_snapshot before update on public.exam_quotes
for each row execute function public.snapshot_exam_quote_revision();

create trigger trg_exam_quotes_audit before insert or update on public.exam_quotes
for each row execute function public.set_audit_fields();

alter table public.exam_quotes enable row level security;
alter table public.exam_quotes force row level security;
alter table public.exam_quote_items enable row level security;
alter table public.exam_quote_items force row level security;
alter table public.exam_quote_programs enable row level security;
alter table public.exam_quote_programs force row level security;
alter table public.exam_quote_revisions enable row level security;
alter table public.exam_quote_revisions force row level security;

create policy exam_quotes_select_internal on public.exam_quotes
for select to authenticated using (public.is_internal_user());
create policy exam_quotes_insert_internal on public.exam_quotes
for insert to authenticated with check (public.is_internal_user());
create policy exam_quotes_update_internal on public.exam_quotes
for update to authenticated using (public.is_internal_user()) with check (public.is_internal_user());
create policy exam_quotes_delete_draft on public.exam_quotes
for delete to authenticated using (public.is_internal_user() and status = 'draft');

create policy exam_quote_items_internal on public.exam_quote_items
for all to authenticated
using (public.is_internal_user() and exists (select 1 from public.exam_quotes q where q.id = quote_id))
with check (public.is_internal_user() and exists (select 1 from public.exam_quotes q where q.id = quote_id));
create policy exam_quote_programs_internal on public.exam_quote_programs
for all to authenticated
using (public.is_internal_user() and exists (select 1 from public.exam_quotes q where q.id = quote_id))
with check (public.is_internal_user() and exists (select 1 from public.exam_quotes q where q.id = quote_id));
create policy exam_quote_revisions_select_internal on public.exam_quote_revisions
for select to authenticated using (public.is_internal_user());
-- Inserts only happen through snapshot_exam_quote_revision(); direct writes are
-- blocked by the absence of an insert grant. The policy exists so the
-- security-definer trigger can insert while FORCE RLS is enabled.
create policy exam_quote_revisions_insert_system on public.exam_quote_revisions
for insert to authenticated with check (public.is_internal_user());

revoke all on public.exam_quotes, public.exam_quote_items, public.exam_quote_programs, public.exam_quote_revisions from public, anon, authenticated;
grant select, insert, update, delete on public.exam_quotes to authenticated;
grant select, insert, update, delete on public.exam_quote_items, public.exam_quote_programs to authenticated;
grant select on public.exam_quote_revisions to authenticated;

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
-- Storage for logo and official clinic images (private bucket).
-- ---------------------------------------------------------------------------

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('exam-quote-branding', 'exam-quote-branding', false, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/png','image/jpeg','image/webp'];

create policy exam_quote_branding_select on storage.objects for select to authenticated
using (bucket_id = 'exam-quote-branding' and public.is_internal_user());
create policy exam_quote_branding_insert_admin on storage.objects for insert to authenticated
with check (bucket_id = 'exam-quote-branding' and public.is_internal_user() and public.is_admin());
create policy exam_quote_branding_update_admin on storage.objects for update to authenticated
using (bucket_id = 'exam-quote-branding' and public.is_internal_user() and public.is_admin())
with check (bucket_id = 'exam-quote-branding' and public.is_internal_user() and public.is_admin());
create policy exam_quote_branding_delete_admin on storage.objects for delete to authenticated
using (bucket_id = 'exam-quote-branding' and public.is_internal_user() and public.is_admin());

commit;
