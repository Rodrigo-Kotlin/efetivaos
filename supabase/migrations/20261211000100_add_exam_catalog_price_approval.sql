-- EFETIVAOS ORCAMENTOS-EXAMES-07
-- Corrective migration. Do not apply without a new HML validation.
--
-- Seeded catalog prices are references, not approved commercial prices.
-- Drafts may use them for preparation; issued/approved quotes may only use
-- catalog items explicitly approved by an Admin through the RPC below.
begin;

alter table public.exam_catalog_items
  add column price_approved boolean not null default false,
  add column price_approved_at timestamptz,
  add column price_approved_by uuid references auth.users(id) on delete set null;

create index idx_exam_catalog_price_approval
  on public.exam_catalog_items(active, price_approved, sort_order);

create or replace function public.guard_exam_catalog_price_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.price_approved := false;
    new.price_approved_at := null;
    new.price_approved_by := null;
  elsif new.unit_price_cents is distinct from old.unit_price_cents then
    new.price_approved := false;
    new.price_approved_at := null;
    new.price_approved_by := null;
  end if;

  if new.price_approved
    and (new.price_approved_at is null or new.price_approved_by is null) then
    raise exception 'Preco homologado precisa registrar Admin e data.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger trg_exam_catalog_price_approval
before insert or update on public.exam_catalog_items
for each row execute function public.guard_exam_catalog_price_approval();

create or replace function public.approve_exam_catalog_item_price(p_item_id uuid)
returns public.exam_catalog_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.exam_catalog_items;
begin
  if not coalesce(public.is_internal_user(), false)
    or not coalesce(public.is_admin(), false) then
    raise exception 'Somente Admin pode homologar precos de exames.'
      using errcode = '42501';
  end if;

  update public.exam_catalog_items
     set price_approved = true,
         price_approved_at = now(),
         price_approved_by = auth.uid()
   where id = p_item_id
   returning * into v_item;

  if not found then
    raise exception 'Exame de catalogo nao encontrado.'
      using errcode = 'P0002';
  end if;
  return v_item;
end;
$$;

revoke all on function public.approve_exam_catalog_item_price(uuid)
  from public, anon, authenticated;
grant execute on function public.approve_exam_catalog_item_price(uuid)
  to authenticated;

create or replace function public.guard_exam_quote_catalog_price_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.exam_quote_items i
    join public.exam_catalog_items c on c.id = i.catalog_item_id
    where i.quote_id = new.quote_id
      and c.price_approved is not true
  ) then
    raise exception 'O orcamento definitivo usa exame com preco ainda nao homologado.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_exam_quotes_catalog_price_approval
before update of status on public.exam_quotes
for each row
when (new.status in ('issued', 'approved'))
execute function public.guard_exam_quote_catalog_price_approval();

create or replace function public.guard_exam_quote_item_catalog_price_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.exam_quote_status;
begin
  select status into v_status
    from public.exam_quotes
   where id = new.quote_id;

  if v_status in ('issued', 'approved')
    and new.catalog_item_id is not null
    and not exists (
      select 1 from public.exam_catalog_items c
       where c.id = new.catalog_item_id
         and c.price_approved is true
    ) then
    raise exception 'O orcamento definitivo usa exame com preco ainda nao homologado.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_exam_quote_items_catalog_price_approval
before insert or update on public.exam_quote_items
for each row execute function public.guard_exam_quote_item_catalog_price_approval();

-- Re-issue the catalog grants without exposing approval metadata to direct DML.
revoke insert on public.exam_catalog_items from authenticated;
grant insert (
  code, description, category, unit_price_cents, delivery_days, active, sort_order, notes
) on public.exam_catalog_items to authenticated;
revoke update on public.exam_catalog_items from authenticated;
grant update (
  code, description, category, unit_price_cents, delivery_days, active, sort_order, notes
) on public.exam_catalog_items to authenticated;

commit;
