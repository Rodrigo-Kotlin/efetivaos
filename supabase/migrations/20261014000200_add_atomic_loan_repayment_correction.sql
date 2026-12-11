-- FIN-RECON-4: atomically replace a settled operational expense with an
-- interest-free loan principal repayment.

create or replace function public.correct_settled_transaction_to_loan_repayment(
  p_original_transaction_id uuid,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_original public.financial_transactions%rowtype;
  v_replacement_id uuid;
  v_replacement public.financial_transactions%rowtype;
  v_reason text;
  v_loan_account_id uuid;
  v_destination_chart_account_id uuid;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Apenas administradores podem corrigir transacoes financeiras';
  end if;

  select * into v_original
  from public.financial_transactions
  where id = p_original_transaction_id
  for update;

  if not found then
    raise exception 'Transacao original nao encontrada';
  end if;

  if v_original.status <> 'settled' then
    raise exception 'Apenas transacoes liquidadas podem ser reclassificadas';
  end if;

  if v_original.movement_type <> 'DESPESA' then
    raise exception 'A correcao de FIN-RECON-4 exige a despesa operacional incorretamente classificada';
  end if;

  if v_original.payment_date is null or v_original.destination_account_id is null then
    raise exception 'A transacao original precisa ter data de pagamento e conta financeira de destino';
  end if;

  v_reason := coalesce(nullif(btrim(p_reason), ''), 'Reclassificacao atomica FIN-RECON-4');

  -- Reversal and replacement are part of this function transaction. A failure
  -- while creating or validating the replacement rolls both operations back.
  perform public.cancel_financial_transaction(
    p_original_transaction_id,
    v_reason || ' | substituto EMPRESTIMO_PAGO sera criado atomicamente'
  );

  v_replacement_id := public.create_financial_transaction(
    v_original.description,
    v_original.transaction_date,
    v_original.competence_date,
    'EMPRESTIMO_PAGO'::public.financial_movement_type,
    v_original.amount,
    null,
    null,
    v_original.destination_account_id,
    null,
    null,
    null,
    null,
    null,
    v_original.payment_date,
    'Origem da reclassificacao: ' || p_original_transaction_id::text || E'\n' || v_reason,
    v_original.amount,
    0,
    'FIN-RECON-4::' || p_original_transaction_id::text
  );

  select * into v_replacement
  from public.financial_transactions
  where id = v_replacement_id;

  if v_replacement.movement_type <> 'EMPRESTIMO_PAGO'
     or v_replacement.status <> 'settled'
     or v_replacement.amount <> v_original.amount
     or v_replacement.destination_account_id <> v_original.destination_account_id
     or v_replacement.category_id is not null
     or position(p_original_transaction_id::text in coalesce(v_replacement.notes, '')) = 0 then
    raise exception 'Substituto de pagamento de emprestimo inconsistente';
  end if;

  v_loan_account_id := public.get_chart_account_id_by_code('2.1.06.001');

  select fa.chart_account_id into v_destination_chart_account_id
  from public.financial_accounts fa
  where fa.id = v_original.destination_account_id;

  if not exists (
    select 1
    from public.financial_journal_entries je
    join public.financial_journal_lines debit_line on debit_line.entry_id = je.id
    join public.financial_journal_lines credit_line on credit_line.entry_id = je.id
    where je.transaction_id = v_replacement_id
      and je.entry_type = 'caixa'
      and debit_line.chart_account_id = v_loan_account_id
      and debit_line.debit = v_original.amount
      and debit_line.credit = 0
      and credit_line.chart_account_id = v_destination_chart_account_id
      and credit_line.credit = v_original.amount
      and credit_line.debit = 0
  ) then
    raise exception 'Journal substituto nao corresponde a amortizacao de principal';
  end if;

  if exists (
    select 1
    from public.financial_journal_entries je
    join public.financial_journal_lines jl on jl.entry_id = je.id
    join public.financial_chart_accounts ca on ca.id = jl.chart_account_id
    where je.transaction_id = v_replacement_id
      and ca.class in ('DESPESA', 'CUSTO')
  ) then
    raise exception 'Pagamento de principal sem juros nao pode gerar despesa';
  end if;

  return v_replacement_id;
end;
$$;

revoke all on function public.correct_settled_transaction_to_loan_repayment(uuid, text)
  from public, anon, authenticated;
grant execute on function public.correct_settled_transaction_to_loan_repayment(uuid, text)
  to authenticated;

comment on function public.correct_settled_transaction_to_loan_repayment(uuid, text)
  is 'Atomically reverses an incorrectly settled DESPESA and creates an EMPRESTIMO_PAGO with principal equal to amount and zero interest. Admin-only; FIN-RECON-4.';
