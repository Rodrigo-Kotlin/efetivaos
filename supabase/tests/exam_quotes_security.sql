-- ===========================================================================
-- EFETIVAOS ORCAMENTOS-EXAMES-03
-- Runtime security tests for supabase/migrations/20261209000100_create_exam_quotes.sql
--
-- STATUS IN THIS WORKTREE: NOT_EXECUTED.
-- There is no isolated PostgreSQL/Supabase instance in this environment and
-- installing Docker is out of scope. Real RLS/RPC behavior is therefore not
-- certified. Do NOT treat the migration as production-ready until this file
-- runs green against a disposable database.
--
-- HOW TO RUN (isolated Supabase local / disposable Postgres with the Supabase
-- auth schema, AFTER all migrations have been applied):
--
--   psql "$DATABASE_URL" \
--     -v admin_id=<uuid of an active admin in public.profiles> \
--     -v equipe_id=<uuid of an active equipe user> \
--     -v outsider_id=<uuid of an authenticated user WITHOUT a profile> \
--     -f supabase/tests/exam_quotes_security.sql
--
-- Preconditions:
--   * public.exam_quote_settings has the seeded 'default' row.
--   * admin_id/equipe_id have profiles with active = true.
--   * outsider_id exists in auth.users but not in public.profiles (or inactive).
--   * The whole script runs in one transaction and ROLLS BACK at the end.
--     Never point this at production: it creates quotes and revisions.
-- ===========================================================================

\if :{?admin_id}
\else
  \echo 'Missing -v admin_id=<uuid>. Aborting without changes.'
  \quit
\endif
\if :{?equipe_id}
\else
  \echo 'Missing -v equipe_id=<uuid>. Aborting without changes.'
  \quit
\endif
\if :{?outsider_id}
\else
  \echo 'Missing -v outsider_id=<uuid>. Aborting without changes.'
  \quit
\endif

begin;

-- ---------------------------------------------------------------------------
-- Test helpers. Created by the migration owner, executed as the CURRENT ROLE
-- (security invoker) so forced RLS and ACLs apply exactly as in production.
-- ---------------------------------------------------------------------------
create schema exam_quote_test;
grant usage on schema exam_quote_test to authenticated, anon;

create function exam_quote_test.assert_true(condition boolean, message text)
returns void
language plpgsql
as $$
begin
  if not coalesce(condition, false) then
    raise exception 'ASSERT FAILED: %', message;
  end if;
end;
$$;

create function exam_quote_test.assert_raises(statement text, expected_state text, message text)
returns void
language plpgsql
as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> expected_state then
      raise exception 'ASSERT FAILED: % (expected SQLSTATE %, got %: %)', message, expected_state, sqlstate, sqlerrm;
    end if;
    return;
  end;
  raise exception 'ASSERT FAILED: % (no exception raised)', message;
end;
$$;

create function exam_quote_test.sample_payload(p_price bigint)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'pricingMode', 'quantitative',
    'client', jsonb_build_object(
      'clientId', null,
      'legalName', 'Cliente Sintetico de Teste',
      'taxId', '',
      'email', '',
      'phone', '',
      'address', ''
    ),
    'issueDate', '2026-12-01',
    'validityDays', 30,
    'commercialOwner', 'Responsavel Sintetico',
    'title', 'Proposta sintetica de seguranca',
    'introText', '',
    'notes', '',
    'discountCents', 0,
    'additionCents', 0,
    'discountReason', '',
    'paymentMethods', jsonb_build_array('cash', 'pix', 'invoice'),
    'billingTerms', '',
    'specialConditions', '',
    'serviceHours', '',
    'schedulingPhone', '',
    'schedulingEmail', '',
    'additionalNotes', '',
    'includeInstitutionalPage', false,
    'items', jsonb_build_array(jsonb_build_object(
      'catalogItemId', null,
      'code', 'EXA-001',
      'description', 'Exame clinico ocupacional',
      'category', 'clinico',
      'unitPriceCents', p_price,
      'quantity', 1,
      'discountCents', 0,
      'deliveryDays', 1,
      'sortOrder', 10
    )),
    'programs', '[]'::jsonb
  );
$$;

grant execute on function exam_quote_test.assert_true(boolean, text) to authenticated, anon;
grant execute on function exam_quote_test.assert_raises(text, text, text) to authenticated, anon;
grant execute on function exam_quote_test.sample_payload(bigint) to authenticated, anon;

create temp table created_quote (
  id uuid,
  number text,
  version integer,
  status public.exam_quote_status,
  number_sequence bigint
);
grant all on created_quote to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. Anonymous cannot read or execute anything.
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

select exam_quote_test.assert_raises(
  'select count(*) from public.exam_quotes',
  '42501',
  'anon must not read exam_quotes'
);
select exam_quote_test.assert_raises(
  $$select public.submit_exam_quote(null, null, 'draft', null, exam_quote_test.sample_payload(5000))$$,
  '42501',
  'anon must not execute submit_exam_quote'
);
select exam_quote_test.assert_raises(
  $$select public.duplicate_exam_quote('00000000-0000-0000-0000-000000000000'::uuid)$$,
  '42501',
  'anon must not execute duplicate_exam_quote'
);

-- ---------------------------------------------------------------------------
-- 2. Authenticated user without internal profile (outsider) is denied.
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'outsider_id', 'role', 'authenticated')::text, true);

select exam_quote_test.assert_raises(
  $$select public.submit_exam_quote(null, null, 'draft', null, exam_quote_test.sample_payload(5000))$$,
  '42501',
  'outsider must not create quotes'
);
select exam_quote_test.assert_true(
  (select count(*) = 0 from public.exam_quotes),
  'outsider must not see quote rows through RLS'
);

-- ---------------------------------------------------------------------------
-- 3. Admin creates draft 1 through the official RPC; number comes from server.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'admin_id', 'role', 'authenticated')::text, true);

insert into created_quote
select id, number, version, status, number_sequence
from public.submit_exam_quote(null, null, 'draft', null, exam_quote_test.sample_payload(5000));

select exam_quote_test.assert_true(
  (select number like 'ORC-EX-2026-%' from created_quote),
  'server must generate the immutable number pattern'
);
select exam_quote_test.assert_true(
  (select status = 'draft' and version = 1 from created_quote),
  'new quote must start as draft version 1'
);

-- ---------------------------------------------------------------------------
-- 4. Equipe creates draft 2; numbering is unique and sequential.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'equipe_id', 'role', 'authenticated')::text, true);

create temp table created_quote_2 as
select id, number, version, status, number_sequence
from public.submit_exam_quote(null, null, 'draft', null, exam_quote_test.sample_payload(7000));

select exam_quote_test.assert_true(
  (select c1.number_sequence < c2.number_sequence
     from created_quote c1, created_quote_2 c2),
  'equipe-created quote must receive the next server sequence'
);
select exam_quote_test.assert_true(
  (select c1.number <> c2.number from created_quote c1, created_quote_2 c2),
  'numbers must be unique'
);

-- ---------------------------------------------------------------------------
-- 5. Direct writes are blocked by ACL for authenticated, including child rows.
-- ---------------------------------------------------------------------------
select exam_quote_test.assert_raises(
  $$insert into public.exam_quotes(client_legal_name, issue_date, due_date, commercial_owner, title)
    values ('Forjado', '2026-12-01', '2026-12-31', 'Forjado', 'Forjado')$$,
  '42501',
  'authenticated must not INSERT quotes directly'
);
select exam_quote_test.assert_raises(
  'update public.exam_quotes set title = ''Forjado''',
  '42501',
  'authenticated must not UPDATE quotes directly'
);
select exam_quote_test.assert_raises(
  'delete from public.exam_quotes',
  '42501',
  'authenticated must not DELETE quotes directly'
);
select exam_quote_test.assert_raises(
  $$insert into public.exam_quote_items(quote_id, code, description, unit_price_cents)
    select id, 'EXA-999', 'Item forjado', 1 from created_quote$$,
  '42501',
  'authenticated must not INSERT items directly'
);
select exam_quote_test.assert_raises(
  'update public.exam_quote_items set unit_price_cents = 1',
  '42501',
  'authenticated must not tamper historical prices directly'
);
select exam_quote_test.assert_raises(
  $$insert into public.exam_quote_revisions(quote_id, version, reason, snapshot)
    select id, 99, 'Revisao forjada', '{}'::jsonb from created_quote$$,
  '42501',
  'authenticated must not INSERT revisions directly'
);
select exam_quote_test.assert_raises(
  'update public.exam_quote_revisions set reason = ''forjado''',
  '42501',
  'authenticated must not UPDATE revision snapshots'
);
select exam_quote_test.assert_raises(
  'delete from public.exam_quote_revisions',
  '42501',
  'authenticated must not DELETE revision snapshots'
);

-- ---------------------------------------------------------------------------
-- 6. Internal helpers cannot be invoked by clients (number burning / bypass).
-- ---------------------------------------------------------------------------
select exam_quote_test.assert_raises(
  'select public.next_exam_quote_sequence(2026)',
  '42501',
  'authenticated must not allocate sequence numbers directly'
);
select exam_quote_test.assert_raises(
  $$select public.replace_exam_quote_children('00000000-0000-0000-0000-000000000000'::uuid, '{}'::jsonb)$$,
  '42501',
  'authenticated must not rewrite children directly'
);
select exam_quote_test.assert_raises(
  $$select public.assign_exam_quote_number()$$,
  '42501',
  'authenticated must not call the numbering trigger function'
);

-- ---------------------------------------------------------------------------
-- 7. Issue draft 1. Numbering/version stay immutable afterwards.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'admin_id', 'role', 'authenticated')::text, true);

select public.submit_exam_quote(
  (select id from created_quote),
  (select version from created_quote),
  'issued',
  null,
  exam_quote_test.sample_payload(5000)
);

select exam_quote_test.assert_true(
  (select status = 'issued' and version = 1 from public.exam_quotes where id = (select id from created_quote)),
  'issuing a draft must preserve version 1 and set status issued'
);
select exam_quote_test.assert_true(
  (select q.number = c.number and q.number_sequence = c.number_sequence
     from public.exam_quotes q, created_quote c
    where q.id = c.id),
  'issuing must not change the server-assigned number'
);
select exam_quote_test.assert_raises(
  format(
    $$update public.exam_quotes set number = 'ORC-HACK-0001' where id = %L::uuid$$,
    (select id from created_quote)
  ),
  '42501',
  'authenticated must not rewrite the assigned number'
);

-- ---------------------------------------------------------------------------
-- 8. Revision requires a reason and snapshots the previous price.
-- ---------------------------------------------------------------------------
select exam_quote_test.assert_raises(
  format(
    $$select public.submit_exam_quote(%L::uuid, %s, 'issued', null, exam_quote_test.sample_payload(5500))$$,
    (select id from created_quote),
    (select version from created_quote)
  ),
  '22023',
  'content change on issued quote without reason must fail'
);

-- Expected stale-version conflict is covered in section 9; perform the valid
-- revision with an explicit reason.
select public.submit_exam_quote(
  (select id from created_quote),
  (select version from created_quote),
  'issued',
  'Ajuste comercial sintetico com motivo',
  exam_quote_test.sample_payload(5500)
);

select exam_quote_test.assert_true(
  (select count(*) = 1 from public.exam_quote_revisions r where r.quote_id = (select id from created_quote)),
  'revision must create exactly one immutable snapshot'
);
select exam_quote_test.assert_true(
  (select (snapshot->'items'->0->>'unit_price_cents')::bigint = 5000
     from public.exam_quote_revisions
    where quote_id = (select id from created_quote)),
  'snapshot must preserve the historical unit price'
);
select exam_quote_test.assert_true(
  (select version = 2 from public.exam_quotes where id = (select id from created_quote)),
  'revision must increment the server version'
);

-- ---------------------------------------------------------------------------
-- 9. Stale expected_version is rejected.
-- ---------------------------------------------------------------------------
select exam_quote_test.assert_raises(
  format(
    $$select public.submit_exam_quote(%L::uuid, 1, 'issued', 'Tentativa obsoleta', exam_quote_test.sample_payload(5600))$$,
    (select id from created_quote)
  ),
  '40001',
  'stale expected_version must fail'
);

-- ---------------------------------------------------------------------------
-- 10. Approved is immutable. Cancelled is non-editable but duplicable.
-- ---------------------------------------------------------------------------
select public.submit_exam_quote(
  (select id from created_quote),
  (select version from public.exam_quotes where id = (select id from created_quote)),
  'approved',
  null,
  exam_quote_test.sample_payload(5500)
);

select exam_quote_test.assert_raises(
  format(
    $$select public.submit_exam_quote(%L::uuid, %s, 'approved', null, exam_quote_test.sample_payload(9999))$$,
    (select id from created_quote),
    (select version from public.exam_quotes where id = (select id from created_quote))
  ),
  '42501',
  'approved quote content must be immutable'
);

select public.submit_exam_quote(
  (select id from created_quote),
  (select version from public.exam_quotes where id = (select id from created_quote)),
  'cancelled',
  null,
  exam_quote_test.sample_payload(5500)
);

select exam_quote_test.assert_raises(
  format(
    $$select public.submit_exam_quote(%L::uuid, %s, 'cancelled', null, exam_quote_test.sample_payload(9999))$$,
    (select id from created_quote),
    (select version from public.exam_quotes where id = (select id from created_quote))
  ),
  '42501',
  'cancelled quote content must be immutable'
);

create temp table duplicated_quote as
select id, number, version, status
from public.duplicate_exam_quote((select id from created_quote));

select exam_quote_test.assert_true(
  (select status = 'draft' and version = 1 from duplicated_quote),
  'duplicating a cancelled quote produces a new draft'
);
select exam_quote_test.assert_true(
  (select d.number <> c.number from duplicated_quote d, created_quote c),
  'duplicate must receive a fresh server number'
);

-- ---------------------------------------------------------------------------
-- 11. Physical delete is draft-only and goes through the RPC.
-- ---------------------------------------------------------------------------
select exam_quote_test.assert_raises(
  format($$select public.delete_exam_quote_draft(%L::uuid)$$, (select id from created_quote)),
  '42501',
  'issued/approved/cancelled quotes must not be physically deleted'
);

select public.delete_exam_quote_draft((select id from created_quote_2));
select exam_quote_test.assert_true(
  (select count(*) = 0 from public.exam_quotes where id = (select id from created_quote_2)),
  'draft deletion must remove the draft'
);

-- ---------------------------------------------------------------------------
-- 12. Equipe can operate quotes but cannot change catalog/settings (admin-only
--     settings; catalog is a shared price table). Settings writes are admin
--     only by RLS.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'equipe_id', 'role', 'authenticated')::text, true);

select exam_quote_test.assert_true(
  (select count(*) >= 1 from public.exam_quotes),
  'equipe must read quotes'
);
update public.exam_quote_settings
set company_name = 'Forjado'
where id = 'default';

select exam_quote_test.assert_true(
  (select company_name <> 'Forjado' from public.exam_quote_settings where id = 'default'),
  'equipe must not alter institutional settings through RLS'
);

-- ---------------------------------------------------------------------------
-- 13. Admin settings write still works and cannot mix Storage paths.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'admin_id', 'role', 'authenticated')::text, true);
select exam_quote_test.assert_true(
  (select logo_data_url is null or logo_data_url like 'data:%'
     from public.exam_quote_settings where id = 'default'),
  'settings must not contain a Storage path in logo_data_url'
);

-- ---------------------------------------------------------------------------
-- 14. Concurrency cases (run as two independent authenticated sessions).
--
-- The single-transaction assertions above cover the invariants. The following
-- two-session cases are intentionally documented because psql cannot create
-- real inter-session contention inside this rollback script:
--
--   A/B numbering:
--     BEGIN; SET LOCAL ROLE authenticated; set claims for two internal users;
--     SELECT public.submit_exam_quote(NULL, NULL, 'draft', NULL, payload);
--     keep both transactions open, then COMMIT both. Assert distinct
--     number_sequence/number values and no unique-constraint failure.
--
--   A/B revision:
--     create one issued quote; submit both revisions with the same expected
--     version before either client refreshes. Assert exactly one succeeds,
--     the other receives SQLSTATE 40001, and exactly one revision row exists
--     for the prior version. Repeat with the winning version.
--
-- These cases are REQUIRED before the production gate and remain
-- NOT_EXECUTED in this environment.
-- ---------------------------------------------------------------------------

\echo 'ALL EXAM QUOTE SECURITY ASSERTIONS PASSED'
rollback;
