import { useMemo, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Download, Eye, History, Plus, Save, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader, selectClassName, textareaClassName } from '@/components/shared/operational-ui'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DemoModeNotice } from '@/features/exam-quotes/components/demo-mode-notice'
import { ExamQuotePreview } from '@/features/exam-quotes/components/exam-quote-preview'
import { MoneyInput } from '@/features/exam-quotes/components/money-input'
import { calculateTotals, itemNetCents } from '@/features/exam-quotes/lib/calculations'
import {
  PAYMENT_METHOD_LABELS,
  QUOTE_STATUS_LABELS,
  deriveDates,
} from '@/features/exam-quotes/lib/format'
import { formatCents as money } from '@/features/exam-quotes/lib/money'
import { examQuoteSaveSchema } from '@/features/exam-quotes/lib/schema'
import { quoteFileName } from '@/features/exam-quotes/lib/numbering'
import { PROGRAM_TEMPLATES } from '@/features/exam-quotes/seed/defaults'
import type {
  ExamCatalogItem,
  ExamQuote,
  ExamQuoteClientOption,
  ExamQuoteItem,
  ExamQuotePaymentMethod,
  ExamQuoteProgram,
  ExamQuotePricingMode,
  ExamQuoteSaveInput,
  ExamQuoteSettings,
  ExamQuoteStatus,
} from '@/features/exam-quotes/types'

type ExamQuoteFormProps = {
  quote: ExamQuote
  settings: ExamQuoteSettings
  catalog: ExamCatalogItem[]
  clients: ExamQuoteClientOption[]
  pending: boolean
  revisionCount: number
  onSave: (input: ExamQuoteSaveInput) => void | Promise<void>
  onPreview: () => void
  onDownload: () => void
  onBack: () => void
  onDuplicate: () => void
  onHistory: () => void
}

const inputClassName = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10'
const labelClassName = 'text-xs font-semibold text-slate-700'

function statusVariant(status: ExamQuoteStatus): 'default' | 'secondary' | 'outline' | 'warning' {
  if (status === 'approved') return 'default'
  if (status === 'issued') return 'outline'
  if (status === 'rejected') return 'warning'
  return 'secondary'
}

function newItemId(): string {
  return `item-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`
}

function newProgramId(): string {
  return `program-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`
}

export default function ExamQuoteForm({
  quote,
  settings,
  catalog,
  clients,
  pending,
  revisionCount,
  onSave,
  onPreview,
  onDownload,
  onBack,
  onDuplicate,
  onHistory,
}: ExamQuoteFormProps) {
  const [draft, setDraft] = useState<ExamQuote>(quote)
  const [revisionReason, setRevisionReason] = useState('')
  const [catalogSearch, setCatalogSearch] = useState('')
  const [selectedCatalogId, setSelectedCatalogId] = useState('')
  const [programTemplate, setProgramTemplate] = useState('')
  const [showPreview, setShowPreview] = useState(false)

  const isPersisted = Boolean(draft.id)
  const isIssued = draft.status === 'issued' || draft.status === 'approved'
  const totals = calculateTotals(draft)
  const dueDate = deriveDates(draft.issueDate, draft.validityDays).dueDate
  const activeCatalog = useMemo(
    () =>
      catalog
        .filter((item) => item.active)
        .filter((item) => {
          const term = catalogSearch.trim().toLocaleLowerCase('pt-BR')
          if (!term) return true
          return `${item.code} ${item.description}`.toLocaleLowerCase('pt-BR').includes(term)
        }),
    [catalog, catalogSearch],
  )
  const canUseInstitutionalPage = settings.clinicImages.length > 0

  function update(patch: Partial<ExamQuote>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  function updateClient(patch: Partial<ExamQuote['client']>) {
    setDraft((current) => ({ ...current, client: { ...current.client, ...patch } }))
  }

  function updateItem(id: string, patch: Partial<ExamQuoteItem>) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }))
  }

  function updateProgram(id: string, patch: Partial<ExamQuoteProgram>) {
    setDraft((current) => ({
      ...current,
      programs: current.programs.map((program) => (program.id === id ? { ...program, ...patch } : program)),
    }))
  }

  function handleModeChange(mode: ExamQuotePricingMode) {
    if (mode === draft.pricingMode) return
    setDraft((current) => ({
      ...current,
      pricingMode: mode,
      discountCents: mode === 'unit_table' ? 0 : current.discountCents,
      additionCents: mode === 'unit_table' ? 0 : current.additionCents,
      items:
        mode === 'unit_table'
          ? current.items.map((item) => ({ ...item, quantity: 1, discountCents: 0 }))
          : current.items,
    }))
  }

  function handleClientChange(clientId: string) {
    if (!clientId) {
      updateClient({ clientId: null })
      return
    }
    const selected = clients.find((client) => client.id === clientId)
    if (!selected) return
    updateClient({
      clientId: selected.id,
      legalName: selected.legalName,
      taxId: selected.taxId,
      email: selected.email,
      phone: selected.phone,
      address: selected.address,
    })
  }

  function handleAddCatalogItem() {
    const source = activeCatalog.find((item) => item.id === selectedCatalogId)
    if (!source) {
      toast.error('Selecione um exame do catálogo.')
      return
    }
    const existing = draft.items.find((item) => item.catalogItemId === source.id)
    if (existing) {
      if (draft.pricingMode === 'quantitative') {
        updateItem(existing.id, { quantity: existing.quantity + 1 })
        toast.info('Exame já presente: quantidade incrementada.')
      } else {
        toast.info('Este exame já está na tabela unitária.')
      }
      return
    }
    const nextSort = draft.items.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 10
    setDraft((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          id: newItemId(),
          catalogItemId: source.id,
          code: source.code,
          description: source.description,
          category: source.category,
          unitPriceCents: source.unitPriceCents,
          quantity: 1,
          discountCents: 0,
          deliveryDays: source.deliveryDays,
          sortOrder: nextSort,
        },
      ],
    }))
    setSelectedCatalogId('')
    setCatalogSearch('')
  }

  function moveItem(id: string, direction: -1 | 1) {
    setDraft((current) => {
      const items = [...current.items].sort((a, b) => a.sortOrder - b.sortOrder)
      const index = items.findIndex((item) => item.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= items.length) return current
      const [moved] = items.splice(index, 1)
      items.splice(target, 0, moved)
      return { ...current, items: items.map((item, position) => ({ ...item, sortOrder: (position + 1) * 10 })) }
    })
  }

  function removeItem(id: string) {
    setDraft((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }))
  }

  function addProgram(description = '', priceCents: number | null = null) {
    const nextSort = draft.programs.reduce((max, program) => Math.max(max, program.sortOrder), 0) + 10
    setDraft((current) => ({
      ...current,
      programs: [...current.programs, { id: newProgramId(), description, priceCents, sortOrder: nextSort }],
    }))
  }

  function removeProgram(id: string) {
    setDraft((current) => ({ ...current, programs: current.programs.filter((program) => program.id !== id) }))
  }

  function togglePayment(method: ExamQuotePaymentMethod) {
    setDraft((current) => {
      const has = current.paymentMethods.includes(method)
      return {
        ...current,
        paymentMethods: has
          ? current.paymentMethods.filter((entry) => entry !== method)
          : [...current.paymentMethods, method],
      }
    })
  }

  function buildInput(status: ExamQuoteStatus): ExamQuoteSaveInput {
    return {
      id: draft.id || undefined,
      expectedVersion: draft.id ? draft.version : undefined,
      status,
      revisionReason: isIssued ? revisionReason.trim() || undefined : undefined,
      pricingMode: draft.pricingMode,
      client: draft.client,
      issueDate: draft.issueDate,
      validityDays: draft.validityDays,
      commercialOwner: draft.commercialOwner,
      title: draft.title,
      introText: draft.introText,
      notes: draft.notes,
      items: draft.items,
      programs: draft.programs,
      discountCents: draft.pricingMode === 'unit_table' ? 0 : draft.discountCents,
      additionCents: draft.pricingMode === 'unit_table' ? 0 : draft.additionCents,
      discountReason: draft.discountReason,
      paymentMethods: draft.paymentMethods,
      billingTerms: draft.billingTerms,
      specialConditions: draft.specialConditions,
      serviceHours: draft.serviceHours,
      schedulingPhone: draft.schedulingPhone,
      schedulingEmail: draft.schedulingEmail,
      additionalNotes: draft.additionalNotes,
      includeInstitutionalPage: canUseInstitutionalPage && draft.includeInstitutionalPage,
    }
  }

  async function submit(status: ExamQuoteStatus) {
    const input = buildInput(status)
    const parsed = examQuoteSaveSchema.safeParse(input)
    if (!parsed.success) {
      const first = parsed.error.issues[0]
      toast.error(first?.message ?? 'Revise os campos obrigatórios antes de salvar.')
      return
    }
    if (
      status !== 'draft' &&
      draft.items.some((item) => item.catalogItemId && !catalog.some((entry) => entry.id === item.catalogItemId && entry.priceApproved))
    ) {
      toast.error('Homologue os preços dos exames selecionados antes de emitir uma proposta definitiva.')
      return
    }
    try {
      await onSave(input)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar o orçamento.')
    }
  }

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        eyebrow="Comercial · Orçamentos de Exames"
        title={isPersisted ? `Orçamento ${draft.number}` : 'Novo orçamento de exames'}
        description={
          isPersisted
            ? `${draft.client.legalName || 'Cliente a definir'} · versão ${draft.version} · ${revisionCount} revisão(ões) registrada(s).`
            : 'O número é reservado ao salvar o primeiro rascunho. Valores ficam congelados a partir da emissão.'
        }
        actions={
          <>
            <Button variant="ghost" onClick={onBack}><ArrowLeft className="size-4" /> Voltar</Button>
            <Button variant="outline" onClick={() => void submit('draft')} disabled={pending || isIssued}>
              <Save className="size-4" /> Salvar rascunho
            </Button>
            <Button variant="outline" onClick={() => setShowPreview((current) => !current)}>
              <Eye className="size-4" /> {showPreview ? 'Ocultar prévia' : 'Prévia'}
            </Button>
            {isPersisted && (
              <>
                <Button variant="outline" onClick={onDuplicate}><Copy className="size-4" /> Duplicar</Button>
                <Button variant="outline" onClick={onDownload}><Download className="size-4" /> PDF</Button>
                <Button variant="outline" onClick={onHistory}><History className="size-4" /> Histórico</Button>
              </>
            )}
          </>
        }
      />

      <DemoModeNotice />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge variant={statusVariant(draft.status)}>{QUOTE_STATUS_LABELS[draft.status]}</Badge>
        <Badge variant="outline">{draft.pricingMode === 'quantitative' ? 'Orçamento quantitativo' : 'Tabela unitária'}</Badge>
        {draft.status === 'draft' && <span className="text-xs text-slate-500">Rascunhos podem ser editados livremente e excluídos.</span>}
        {isIssued && (
          <span className="text-xs text-amber-800">
            Proposta emitida: cada salvamento cria uma nova versão e preserva a anterior no histórico.
          </span>
        )}
      </div>

      {isIssued && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <label htmlFor="revision-reason" className="text-xs font-bold uppercase tracking-wider text-amber-900">
            Motivo da revisão
          </label>
          <input
            id="revision-reason"
            value={revisionReason}
            onChange={(event) => setRevisionReason(event.target.value)}
            placeholder="Ex.: renegociação de valores com o cliente"
            className="mt-1 h-10 w-full rounded-lg border border-amber-200 bg-white px-3 text-sm outline-none focus:border-amber-600"
          />
          <p className="mt-1 text-xs text-amber-900">Se ficar em branco, o sistema registra um motivo padrão.</p>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-slate-950">Cliente e identificação</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="client-picker" className={labelClassName}>Cliente cadastrado (CRM)</label>
                <select
                  id="client-picker"
                  value={draft.client.clientId ?? ''}
                  onChange={(event) => handleClientChange(event.target.value)}
                  className={`${selectClassName} mt-1 w-full`}
                >
                  <option value="">Cliente não cadastrado / prospecto</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.legalName}{client.source === 'sample' ? ' (exemplo)' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  Prospects podem ser orçados sem cadastro. Os dados ficam congelados no orçamento.
                </p>
              </div>
              <div>
                <label htmlFor="client-legal-name" className={labelClassName}>Razão social / nome *</label>
                <input id="client-legal-name" value={draft.client.legalName} onChange={(event) => updateClient({ legalName: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="client-tax-id" className={labelClassName}>CPF/CNPJ</label>
                <input id="client-tax-id" value={draft.client.taxId} onChange={(event) => updateClient({ taxId: event.target.value })} placeholder="Somente números ou formatado" className={`${inputClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="client-email" className={labelClassName}>E-mail</label>
                <input id="client-email" type="email" value={draft.client.email} onChange={(event) => updateClient({ email: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="client-phone" className={labelClassName}>Telefone</label>
                <input id="client-phone" value={draft.client.phone} onChange={(event) => updateClient({ phone: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="client-address" className={labelClassName}>Endereço</label>
                <input id="client-address" value={draft.client.address} onChange={(event) => updateClient({ address: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="issue-date" className={labelClassName}>Data do orçamento *</label>
                <input id="issue-date" type="date" value={draft.issueDate} onChange={(event) => update({ issueDate: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="validity-days" className={labelClassName}>Validade (dias) *</label>
                <input
                  id="validity-days"
                  type="number"
                  min={1}
                  max={365}
                  value={draft.validityDays}
                  onChange={(event) => update({ validityDays: Number(event.target.value) || 1 })}
                  className={`${inputClassName} mt-1`}
                />
                <p className="mt-1 text-xs text-slate-500">Válido até {new Date(`${dueDate}T12:00:00`).toLocaleDateString('pt-BR')}.</p>
              </div>
              <div>
                <label htmlFor="commercial-owner" className={labelClassName}>Responsável comercial *</label>
                <input id="commercial-owner" value={draft.commercialOwner} onChange={(event) => update({ commercialOwner: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-semibold text-slate-950">Modalidade do orçamento</h2>
                <p className="mt-1 text-sm text-slate-600">Defina como os valores serão apresentados ao cliente.</p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Modalidade do orçamento">
                <button
                  type="button"
                  onClick={() => handleModeChange('unit_table')}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold ${draft.pricingMode === 'unit_table' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500'}`}
                  aria-pressed={draft.pricingMode === 'unit_table'}
                >
                  MODO A · Tabela unitária
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('quantitative')}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold ${draft.pricingMode === 'quantitative' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500'}`}
                  aria-pressed={draft.pricingMode === 'quantitative'}
                >
                  MODO B · Quantitativo
                </button>
              </div>
            </div>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              {draft.pricingMode === 'quantitative'
                ? 'Quantidades, preço unitário, subtotal por exame e total global. Descontos e acréscimos são permitidos.'
                : 'Somente preço unitário por exame, sem quantidades e sem total global. Ao trocar para este modo, as quantidades voltam a 1.'}
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-semibold text-slate-950">Exames</h2>
                <p className="mt-1 text-sm text-slate-600">{draft.items.length} item(ns) · {totals.unitCount} aplicação(ões)</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  aria-label="Buscar exame no catálogo"
                  value={catalogSearch}
                  onChange={(event) => setCatalogSearch(event.target.value)}
                  placeholder="Filtrar catálogo por código ou nome"
                  className={inputClassName}
                />
                <select
                  aria-label="Selecionar exame do catálogo"
                  value={selectedCatalogId}
                  onChange={(event) => setSelectedCatalogId(event.target.value)}
                  className={selectClassName}
                >
                  <option value="">Selecione um exame</option>
                  {activeCatalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.code} · {item.description} · {money(item.unitPriceCents)}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="button" onClick={handleAddCatalogItem}><Plus className="size-4" /> Adicionar exame</Button>
            </div>

            {draft.items.length === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Nenhum exame adicionado. Selecione no catálogo acima.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {[...draft.items].sort((a, b) => a.sortOrder - b.sortOrder).map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_100px_130px_110px_90px_auto] lg:items-end">
                      <div>
                        <label htmlFor={`item-desc-${item.id}`} className={labelClassName}>Descrição</label>
                        <input
                          id={`item-desc-${item.id}`}
                          value={item.description}
                          onChange={(event) => updateItem(item.id, { description: event.target.value })}
                          className={`${inputClassName} mt-1`}
                        />
                        <p className="mt-1 text-[11px] text-slate-500">{item.code} · {item.category}</p>
                      </div>
                      {draft.pricingMode === 'quantitative' && (
                        <div>
                          <label htmlFor={`item-qty-${item.id}`} className={labelClassName}>Qtd</label>
                          <input
                            id={`item-qty-${item.id}`}
                            type="number"
                            min={1}
                            max={100000}
                            value={item.quantity}
                            onChange={(event) => updateItem(item.id, { quantity: Math.max(1, Number(event.target.value) || 1) })}
                            className={`${inputClassName} mt-1 text-center`}
                          />
                        </div>
                      )}
                      <div>
                        <label htmlFor={`item-price-${item.id}`} className={labelClassName}>Valor unitário</label>
                        <MoneyInput id={`item-price-${item.id}`} valueCents={item.unitPriceCents} onCommit={(cents) => updateItem(item.id, { unitPriceCents: cents ?? 0 })} />
                      </div>
                      {draft.pricingMode === 'quantitative' ? (
                        <div>
                          <label htmlFor={`item-discount-${item.id}`} className={labelClassName}>Desconto</label>
                          <MoneyInput id={`item-discount-${item.id}`} valueCents={item.discountCents} onCommit={(cents) => updateItem(item.id, { discountCents: cents ?? 0 })} />
                        </div>
                      ) : (
                        <div>
                          <label htmlFor={`item-days-${item.id}`} className={labelClassName}>Prazo (dias)</label>
                          <input
                            id={`item-days-${item.id}`}
                            type="number"
                            min={0}
                            max={365}
                            value={item.deliveryDays}
                            onChange={(event) => updateItem(item.id, { deliveryDays: Math.max(0, Number(event.target.value) || 0) })}
                            className={`${inputClassName} mt-1 text-center`}
                          />
                        </div>
                      )}
                      <div>
                        <p className={labelClassName}>Subtotal</p>
                        <p className="mt-2 text-sm font-semibold tabular-nums text-slate-900">
                          {draft.pricingMode === 'quantitative' ? money(itemNetCents(item)) : '—'}
                        </p>
                      </div>
                      <div className="flex gap-1 lg:justify-end">
                        <Button type="button" variant="ghost" size="icon" onClick={() => moveItem(item.id, -1)} aria-label="Mover exame para cima"><ArrowUp className="size-4" /></Button>
                        <Button type="button" variant="ghost" size="icon" onClick={() => moveItem(item.id, 1)} aria-label="Mover exame para baixo"><ArrowDown className="size-4" /></Button>
                        <Button type="button" variant="ghost" size="icon" onClick={() => removeItem(item.id)} aria-label="Remover exame"><Trash2 className="size-4 text-red-600" /></Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {draft.pricingMode === 'quantitative' && (
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="quote-discount" className={labelClassName}>Desconto comercial</label>
                  <MoneyInput id="quote-discount" valueCents={draft.discountCents} onCommit={(cents) => update({ discountCents: cents ?? 0 })} />
                </div>
                <div>
                  <label htmlFor="quote-addition" className={labelClassName}>Acréscimo</label>
                  <MoneyInput id="quote-addition" valueCents={draft.additionCents} onCommit={(cents) => update({ additionCents: cents ?? 0 })} />
                </div>
                <div>
                  <label htmlFor="discount-reason" className={labelClassName}>Justificativa do desconto</label>
                  <input id="discount-reason" value={draft.discountReason} onChange={(event) => update({ discountReason: event.target.value })} className={`${inputClassName} mt-1`} />
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-slate-950">Programas e serviços complementares</h2>
            <p className="mt-1 text-sm text-slate-600">Opcional. Use “sob consulta” quando o valor depender de avaliação técnica.</p>

            <div className="mt-4 flex flex-wrap gap-2">
              <select
                aria-label="Modelo de programa"
                value={programTemplate}
                onChange={(event) => setProgramTemplate(event.target.value)}
                className={`${selectClassName} min-w-[260px] flex-1`}
              >
                <option value="">Selecione um modelo (opcional)</option>
                {PROGRAM_TEMPLATES.map((template) => (
                  <option key={template} value={template}>{template}</option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  addProgram(programTemplate, null)
                  setProgramTemplate('')
                }}
              >
                <Plus className="size-4" /> Adicionar modelo
              </Button>
              <Button type="button" variant="outline" onClick={() => addProgram('', null)}>
                <Plus className="size-4" /> Programa personalizado
              </Button>
            </div>

            {draft.programs.length > 0 && (
              <div className="mt-4 space-y-3">
                {[...draft.programs].sort((a, b) => a.sortOrder - b.sortOrder).map((program) => (
                  <div key={program.id} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-[minmax(0,1fr)_160px_auto] sm:items-end">
                    <div>
                      <label htmlFor={`program-desc-${program.id}`} className={labelClassName}>Descrição</label>
                      <input id={`program-desc-${program.id}`} value={program.description} onChange={(event) => updateProgram(program.id, { description: event.target.value })} className={`${inputClassName} mt-1`} />
                    </div>
                    <div>
                      <label htmlFor={`program-price-${program.id}`} className={labelClassName}>Valor (vazio = sob consulta)</label>
                      <MoneyInput id={`program-price-${program.id}`} valueCents={program.priceCents} allowEmpty onCommit={(cents) => updateProgram(program.id, { priceCents: cents })} />
                    </div>
                    <Button type="button" variant="ghost" size="icon" onClick={() => removeProgram(program.id)} aria-label="Remover programa"><Trash2 className="size-4 text-red-600" /></Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-slate-950">Condições comerciais e observações</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <p className={labelClassName}>Formas de pagamento *</p>
                <div className="mt-2 flex flex-wrap gap-4">
                  {(Object.keys(PAYMENT_METHOD_LABELS) as ExamQuotePaymentMethod[]).map((method) => (
                    <label key={method} className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={draft.paymentMethods.includes(method)} onChange={() => togglePayment(method)} className="size-4 accent-emerald-700" />
                      {PAYMENT_METHOD_LABELS[method]}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="service-hours" className={labelClassName}>Horário de atendimento</label>
                <input id="service-hours" value={draft.serviceHours} onChange={(event) => update({ serviceHours: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="scheduling-phone" className={labelClassName}>Telefone para agendamento</label>
                <input id="scheduling-phone" value={draft.schedulingPhone} onChange={(event) => update({ schedulingPhone: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="scheduling-email" className={labelClassName}>E-mail para agendamento</label>
                <input id="scheduling-email" type="email" value={draft.schedulingEmail} onChange={(event) => update({ schedulingEmail: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="title" className={labelClassName}>Título da proposta *</label>
                <input id="title" value={draft.title} onChange={(event) => update({ title: event.target.value })} className={`${inputClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="intro-text" className={labelClassName}>Texto de abertura</label>
                <textarea id="intro-text" value={draft.introText} onChange={(event) => update({ introText: event.target.value })} className={`${textareaClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="billing-terms" className={labelClassName}>Condições de pagamento</label>
                <textarea id="billing-terms" value={draft.billingTerms} onChange={(event) => update({ billingTerms: event.target.value })} className={`${textareaClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="special-conditions" className={labelClassName}>Condições especiais</label>
                <textarea id="special-conditions" value={draft.specialConditions} onChange={(event) => update({ specialConditions: event.target.value })} className={`${textareaClassName} mt-1`} />
              </div>
              <div>
                <label htmlFor="notes" className={labelClassName}>Observações padrão</label>
                <textarea id="notes" value={draft.notes} onChange={(event) => update({ notes: event.target.value })} className={`${textareaClassName} mt-1`} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="additional-notes" className={labelClassName}>Observações adicionais desta proposta</label>
                <textarea id="additional-notes" value={draft.additionalNotes} onChange={(event) => update({ additionalNotes: event.target.value })} className={`${textareaClassName} mt-1`} />
              </div>
            </div>

            <label className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={canUseInstitutionalPage && draft.includeInstitutionalPage}
                disabled={!canUseInstitutionalPage}
                onChange={(event) => update({ includeInstitutionalPage: event.target.checked })}
                className="mt-0.5 size-4 accent-emerald-700"
              />
              <span>
                Incluir página institucional com fotos da clínica
                {!canUseInstitutionalPage && (
                  <span className="block text-xs text-slate-500">
                    Desabilitada até que imagens oficiais sejam cadastradas em Configurações. Nenhuma imagem é inventada.
                  </span>
                )}
              </span>
            </label>
          </section>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-slate-950">Resumo</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Exames</dt><dd>{totals.itemCount}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Aplicações</dt><dd>{draft.pricingMode === 'quantitative' ? totals.unitCount : '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{money(totals.grossCents)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Descontos</dt><dd>- {money(totals.itemDiscountCents + totals.quoteDiscountCents)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Acréscimos</dt><dd>{money(totals.additionCents)}</dd></div>
              {draft.programs.length > 0 && (
                <div className="flex justify-between"><dt className="text-slate-500">Programas</dt><dd>{money(draft.programs.reduce((sum, program) => sum + (program.priceCents ?? 0), 0))}</dd></div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-emerald-900">
                <dt>{draft.pricingMode === 'quantitative' ? 'Total' : 'Sem total global'}</dt>
                <dd>{draft.pricingMode === 'quantitative' ? money(totals.netCents) : 'MODO A'}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">
              Os valores são gravados como retrato comercial. Alterações futuras no catálogo não modificam propostas emitidas.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-slate-950">Situação da proposta</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {draft.status === 'draft' && (
                <Button onClick={() => void submit('issued')} disabled={pending}><Send className="size-4" /> Emitir proposta</Button>
              )}
              {draft.status === 'issued' && (
                <>
                  <Button onClick={() => void submit('approved')} disabled={pending}>Aprovar</Button>
                  <Button variant="outline" onClick={() => void submit('rejected')} disabled={pending}>Rejeitar</Button>
                  <Button variant="outline" onClick={() => void submit('cancelled')} disabled={pending}>Cancelar</Button>
                  <Button variant="outline" onClick={() => void submit('issued')} disabled={pending}><Save className="size-4" /> Salvar revisão</Button>
                </>
              )}
              {draft.status === 'approved' && (
                <>
                  <Button variant="outline" onClick={() => void submit('cancelled')} disabled={pending}>Cancelar proposta</Button>
                </>
              )}
              {(draft.status === 'rejected' || draft.status === 'cancelled') && (
                <p className="text-sm text-slate-600">Proposta encerrada. Duplique para iniciar uma nova negociação.</p>
              )}
            </div>
            {draft.status === 'draft' && (
              <p className="mt-3 text-xs text-slate-500">Ao emitir, o conteúdo atual vira a versão 1 e não poderá mais ser excluído.</p>
            )}
          </section>

          {showPreview && (
            <section className="rounded-2xl border border-slate-200 bg-slate-100 p-3 shadow-sm">
              <p className="mb-2 text-xs font-semibold text-slate-600">Prévia da primeira página</p>
              <div className="max-h-[560px] overflow-auto rounded-lg bg-white p-2 shadow-inner">
                <div className="origin-top scale-[0.42] sm:scale-[0.55]">
                  <div className="w-[210mm]">
                    <ExamQuotePreview quote={draft} settings={settings} />
                  </div>
                </div>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-slate-950">Arquivo</h2>
            <p className="mt-2 break-all text-xs text-slate-500">
              {quoteFileName(draft.number, draft.client.legalName)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              A prévia completa abre em página dedicada antes do download. A página institucional só é incluída quando
              habilitada e com imagens oficiais.
            </p>
          </section>
        </aside>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-200 pt-5">
        <Button variant="ghost" onClick={onBack}><ArrowLeft className="size-4" /> Voltar à lista</Button>
        <Button variant="outline" onClick={onPreview}><Eye className="size-4" /> Abrir prévia completa</Button>
        {isPersisted && <Button variant="outline" onClick={onDownload}><Download className="size-4" /> Baixar PDF</Button>}
        {isIssued && <p className="self-center text-xs text-amber-800">Salvamentos desta proposta emitida geram histórico.</p>}
      </div>
    </div>
  )
}
