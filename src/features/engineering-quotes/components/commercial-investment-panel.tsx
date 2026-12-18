import { Calculator, CircleAlert, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'

import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'
import {
  buildEqualInstallments,
  calculateQuote,
  formatMoneyInput,
  parseMoneyCents,
  pricingModeLabel,
} from '@/features/engineering-quotes/pricing/calculator'
import { createQuoteItem } from '@/features/engineering-quotes/pricing/factory'
import { formatCents } from '@/features/engineering-quotes/lib/format'
import type {
  ExpenseDraft,
  GeneralAdjustment,
  QuoteItemDraft,
  TaxInput,
} from '@/features/engineering-quotes/pricing/types'
import type { PricingMode } from '@/features/engineering-quotes/pricing/types'
import type { EngineeringService } from '@/features/engineering-quotes/types'

const pricingModes: PricingMode[] = ['fixed', 'quantity_unit', 'per_participant', 'per_group', 'project_global', 'implementation_recurring']

type Props = {
  services: EngineeringService[]
  items: QuoteItemDraft[]
  setItems: Dispatch<SetStateAction<QuoteItemDraft[]>>
  adjustment: GeneralAdjustment
  setAdjustment: Dispatch<SetStateAction<GeneralAdjustment>>
  expenses: ExpenseDraft[]
  setExpenses: Dispatch<SetStateAction<ExpenseDraft[]>>
  tax: TaxInput
  setTax: Dispatch<SetStateAction<TaxInput>>
  installmentsCount: number
  setInstallmentsCount: Dispatch<SetStateAction<number>>
}

function moneyValue(cents: number): string {
  return cents > 0 ? formatMoneyInput(cents) : ''
}

function updateItem(setItems: Props['setItems'], id: string, patch: Partial<QuoteItemDraft>) {
  setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item))
}

export function CommercialInvestmentPanel({
  services,
  items,
  setItems,
  adjustment,
  setAdjustment,
  expenses,
  setExpenses,
  tax,
  setTax,
  installmentsCount,
  setInstallmentsCount,
}: Props) {
  const [selectedService, setSelectedService] = useState('')
  const selectedServiceId = services.some((service) => service.id === selectedService)
    ? selectedService
    : services[0]?.id ?? ''
  const preliminary = useMemo(
    () => calculateQuote(items, adjustment, expenses, tax, { count: 1, valuesCents: [0] }),
    [adjustment, expenses, items, tax],
  )
  const installmentValues = useMemo(
    () => buildEqualInstallments(preliminary.totalCents, installmentsCount),
    [installmentsCount, preliminary.totalCents],
  )
  const calculation = useMemo(
    () => calculateQuote(items, adjustment, expenses, tax, { count: installmentsCount, valuesCents: installmentValues }),
    [adjustment, expenses, installmentValues, installmentsCount, items, tax],
  )

  return <div className="space-y-5">
    <Panel>
      <PanelTitle icon={Calculator} title="Serviços e dimensionamento" description="Adicione múltiplos serviços e escolha o modo de cobrança de cada item." />
      <div className="mb-5 flex flex-col gap-2 sm:flex-row"><select aria-label="Serviço do catálogo" value={selectedServiceId} onChange={(event) => setSelectedService(event.target.value)} className="h-11 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-700" disabled={!services.length}><option value="">Selecione um serviço</option>{services.map((service) => <option key={service.id} value={service.id}>{service.acronym} — {service.name}</option>)}</select><Button type="button" disabled={!selectedServiceId} onClick={() => setItems((current) => [...current, createQuoteItem(selectedServiceId, services)])}><Plus className="size-4" /> Adicionar serviço</Button></div>
        {items.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-600">{services.length ? 'Nenhum serviço selecionado. Use o catálogo acima para começar.' : 'Nenhum serviço ativo está disponível no catálogo.'}</div> : <div className="space-y-4">{items.map((item, index) => <div key={item.id} className="rounded-xl border border-slate-200 p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-slate-950">{index + 1}. {item.description}</p><p className="mt-1 text-xs text-slate-500">Unidade de referência: {item.unitLabel}</p></div><Button type="button" variant="ghost" size="icon" onClick={() => setItems((current) => current.filter((candidate) => candidate.id !== item.id))} aria-label={`Remover ${item.description}`}><Trash2 className="size-4 text-red-600" /></Button></div><div className="mt-4 grid gap-3 md:grid-cols-3"><label className="text-xs font-semibold text-slate-700 md:col-span-2">Descrição comercial<input value={item.description} onChange={(event) => updateItem(setItems, item.id, { description: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></label><label className="text-xs font-semibold text-slate-700">Modo<select value={item.mode} onChange={(event) => updateItem(setItems, item.id, { mode: event.target.value as PricingMode })} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:border-emerald-700">{pricingModes.map((mode) => <option key={mode} value={mode}>{pricingModeLabel(mode)}</option>)}</select></label>{item.mode === 'quantity_unit' && <><DecimalField label="Quantidade" value={item.quantity} onChange={(value) => updateItem(setItems, item.id, { quantity: value })} /><MoneyField label="Preço unitário" value={item.unitPriceCents} onChange={(value) => updateItem(setItems, item.id, { unitPriceCents: value })} /></>}{item.mode === 'per_participant' && <><DecimalField label="Participantes" value={item.participants} onChange={(value) => updateItem(setItems, item.id, { participants: value })} /><MoneyField label="Preço por participante" value={item.participantPriceCents} onChange={(value) => updateItem(setItems, item.id, { participantPriceCents: value })} /></>}{item.mode === 'per_group' && <><DecimalField label="Turmas" value={item.groups} onChange={(value) => updateItem(setItems, item.id, { groups: value })} /><MoneyField label="Preço por turma" value={item.groupPriceCents} onChange={(value) => updateItem(setItems, item.id, { groupPriceCents: value })} /></>}{item.mode === 'fixed' && <MoneyField label="Valor fixo" value={item.unitPriceCents} onChange={(value) => updateItem(setItems, item.id, { unitPriceCents: value })} />}{item.mode === 'project_global' && <MoneyField label="Valor global" value={item.globalPriceCents} onChange={(value) => updateItem(setItems, item.id, { globalPriceCents: value })} />}{item.mode === 'implementation_recurring' && <><MoneyField label="Implantação" value={item.implementationCents} onChange={(value) => updateItem(setItems, item.id, { implementationCents: value })} /><MoneyField label="Mensalidade" value={item.monthlyCents} onChange={(value) => updateItem(setItems, item.id, { monthlyCents: value })} /><DecimalField label="Meses" value={item.months} onChange={(value) => updateItem(setItems, item.id, { months: value })} /><DecimalField label="Franquia de colaboradores" value={item.franchiseEmployees} onChange={(value) => updateItem(setItems, item.id, { franchiseEmployees: value })} /><DecimalField label="Colaboradores estimados" value={item.estimatedEmployees} onChange={(value) => updateItem(setItems, item.id, { estimatedEmployees: value })} /><MoneyField label="Valor por excedente/mês" value={item.extraEmployeeCents} onChange={(value) => updateItem(setItems, item.id, { extraEmployeeCents: value })} /></>}</div><div className="mt-3 max-w-xs"><MoneyField label="Desconto do item" value={item.discountCents} onChange={(value) => updateItem(setItems, item.id, { discountCents: value })} /></div></div>)}</div>}
    </Panel>
    <Panel>
      <PanelTitle title="Ajustes comerciais" description="Descontos, despesas e tributos são informados explicitamente; nenhuma alíquota é presumida." />
      <div className="grid gap-5 lg:grid-cols-3"><div className="space-y-3"><h3 className="text-sm font-semibold text-slate-900">Desconto geral</h3><div className="grid grid-cols-2 gap-2"><select aria-label="Tipo de desconto geral" value={adjustment.mode} onChange={(event) => setAdjustment({ mode: event.target.value as GeneralAdjustment['mode'], value: adjustment.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm"><option value="fixed">Valor</option><option value="percentage">Percentual</option></select><input aria-label="Desconto geral" inputMode="decimal" value={adjustment.value} onChange={(event) => setAdjustment({ ...adjustment, value: event.target.value })} placeholder={adjustment.mode === 'percentage' ? '0,00' : 'R$ 0,00'} className="h-10 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></div></div><div className="space-y-3 lg:col-span-2"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-900">Despesas e adicionais</h3><Button type="button" variant="outline" size="sm" onClick={() => setExpenses((current) => [...current, { id: `expense-${Date.now()}`, label: 'Nova despesa', amountCents: 0, treatment: 'additional' }])}><Plus className="size-4" /> Despesa</Button></div>{expenses.length === 0 ? <p className="text-sm text-slate-500">Nenhuma despesa informada.</p> : <div className="space-y-2">{expenses.map((expense) => <div key={expense.id} className="grid gap-2 sm:grid-cols-[1fr_9rem_10rem_auto]"><input aria-label={`Descrição da despesa ${expense.id}`} value={expense.label} onChange={(event) => setExpenses((current) => current.map((item) => item.id === expense.id ? { ...item, label: event.target.value } : item))} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" /><MoneyField label={`Valor da despesa ${expense.id}`} value={expense.amountCents} onChange={(value) => setExpenses((current) => current.map((item) => item.id === expense.id ? { ...item, amountCents: value } : item))} /><select aria-label={`Tratamento da despesa ${expense.id}`} value={expense.treatment} onChange={(event) => setExpenses((current) => current.map((item) => item.id === expense.id ? { ...item, treatment: event.target.value as ExpenseDraft['treatment'] } : item))} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm"><option value="additional">Adicional cobrado</option><option value="included">Inclusa</option><option value="informational">Informativa</option></select><Button type="button" variant="ghost" size="icon" onClick={() => setExpenses((current) => current.filter((item) => item.id !== expense.id))} aria-label={`Remover despesa ${expense.label}`}><Trash2 className="size-4 text-red-600" /></Button></div>)}</div>}</div></div>
      <div className="mt-6 grid gap-5 border-t border-slate-100 pt-5 md:grid-cols-2"><div><h3 className="text-sm font-semibold text-slate-900">Tributos</h3><div className="mt-2 grid grid-cols-2 gap-2"><select aria-label="Tipo de tributo" value={tax.mode} onChange={(event) => setTax({ mode: event.target.value as TaxInput['mode'], value: tax.value })} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm"><option value="none">Não informado</option><option value="percentage">Percentual explícito</option><option value="fixed">Valor explícito</option></select>{tax.mode !== 'none' && <input aria-label="Valor do tributo" inputMode="decimal" value={tax.value} onChange={(event) => setTax({ ...tax, value: event.target.value })} placeholder={tax.mode === 'percentage' ? '0,00%' : 'R$ 0,00'} className="h-10 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" />}</div><p className="mt-2 text-xs text-slate-500">A alíquota ou valor deve ser informado pelo usuário autorizado.</p></div><div><h3 className="text-sm font-semibold text-slate-900">Parcelamento</h3><label className="mt-2 block text-xs font-semibold text-slate-700">Número de parcelas<input type="number" min="1" max="60" value={installmentsCount} onChange={(event) => setInstallmentsCount(Math.max(1, Math.min(60, Number(event.target.value) || 1)))} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" /></label><p className="mt-2 text-xs text-slate-500">As parcelas são distribuídas em centavos e fecham exatamente o total.</p></div></div>
    </Panel>
    <Panel><PanelTitle icon={Calculator} title="Investimento detalhado" description="Resumo atualizado localmente a partir dos itens e ajustes informados." /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[['Subtotal', calculation.grossCents], ['Descontos', -(calculation.itemDiscountCents + calculation.generalDiscountCents)], ['Adicionais', calculation.additionalExpensesCents], ['Total negociado', calculation.totalCents]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><p className={`mt-2 text-lg font-bold ${String(label) === 'Total negociado' ? 'text-emerald-800' : 'text-slate-900'}`}>{formatCents(Number(value))}</p></div>)}</div>{calculation.initialCents > 0 || calculation.monthlyCents > 0 ? <div className="mt-4 grid gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4 sm:grid-cols-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Valor inicial</p><p className="mt-1 font-semibold text-emerald-950">{formatCents(calculation.initialCents)}</p></div><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Valor mensal</p><p className="mt-1 font-semibold text-emerald-950">{formatCents(calculation.monthlyCents)}</p></div><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Valor projetado</p><p className="mt-1 font-semibold text-emerald-950">{formatCents(calculation.projectedCents)}</p></div></div> : null}<div className="mt-4"><p className="text-sm font-semibold text-slate-900">Parcelas calculadas</p><div className="mt-2 flex flex-wrap gap-2">{installmentValues.map((value, index) => <span key={`${index}-${value}`} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{index + 1}x {formatCents(value)}</span>)}</div></div>{calculation.informationalExpenses.length > 0 && <p className="mt-4 text-xs text-slate-600">Informativo, sem cobrança: {calculation.informationalExpenses.map((expense) => expense.label).join(', ')}.</p>}{calculation.errors.length > 0 && <div className="mt-4 space-y-1 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert"><p className="flex items-center gap-2 font-semibold"><CircleAlert className="size-4" /> Corrija antes de revisar a proposta:</p>{[...new Set(calculation.errors)].map((error) => <p key={error}>• {error}</p>)}</div>}</Panel>
  </div>
}

function DecimalField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="text-xs font-semibold text-slate-700">{label}<input value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></label>
}

function MoneyField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState(() => moneyValue(value))
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) setText(moneyValue(value))
  }, [value])
  return <label className="text-xs font-semibold text-slate-700">{label}<input value={text} onFocus={() => { focused.current = true }} onChange={(event) => {
    const next = event.target.value
    setText(next)
    const cents = next === '' ? 0 : parseMoneyCents(next)
    if (cents !== null) onChange(cents)
  }} onBlur={() => {
    focused.current = false
    const cents = text === '' ? 0 : parseMoneyCents(text)
    if (cents !== null) {
      onChange(cents)
      setText(moneyValue(cents))
    }
  }} inputMode="decimal" placeholder="R$ 0,00" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></label>
}
