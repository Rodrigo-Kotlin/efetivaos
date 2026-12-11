import type {
  ExamCatalogItem,
  ExamCatalogItemInput,
  ExamQuote,
  ExamQuoteFilters,
  ExamQuoteRevision,
  ExamQuoteSaveInput,
  ExamQuoteSettings,
  ExamQuoteStatus,
} from '@/features/exam-quotes/types'
import { calculateTotals } from '@/features/exam-quotes/lib/calculations'
import { deriveDates, effectiveStatus } from '@/features/exam-quotes/lib/format'
import { nextLocalSequence, renderNumberPattern } from '@/features/exam-quotes/lib/numbering'
import { examQuoteSaveSchema, validateExamQuoteSettings } from '@/features/exam-quotes/lib/schema'
import { DEFAULT_EXAM_QUOTE_SETTINGS, EXAM_CATALOG_SEED } from '@/features/exam-quotes/seed/defaults'
import { buildSeedQuotes } from '@/features/exam-quotes/seed/sample-quotes'

// ---------------------------------------------------------------------------
// Local demonstration repository.
//
// The module ships with an offline repository so the UI, calculations and PDF
// can be reviewed without touching production data. The future server mode is
// described in supabase/migrations/20261209000100_create_exam_quotes.sql and
// allocates numbers atomically in Postgres (never in the browser).
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'efetiva-os:exam-quotes:v1'
const LOCK_NAME = 'efetiva-os:exam-quotes-store'

export type ExamQuoteStoreState = {
  schemaVersion: 1
  seededAt: string
  settings: ExamQuoteSettings
  catalog: ExamCatalogItem[]
  quotes: ExamQuote[]
  revisions: ExamQuoteRevision[]
  counters: Record<string, number>
}

function nowIso(): string {
  return new Date().toISOString()
}

function newId(prefix: string): string {
  const cryptoObject = globalThis.crypto
  if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
    return `${prefix}-${cryptoObject.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function buildSeedCatalog(): ExamCatalogItem[] {
  const timestamp = '2026-12-09T12:00:00.000Z'
  return EXAM_CATALOG_SEED.map((entry) => ({
    id: `catalog-${entry.code.toLowerCase()}`,
    code: entry.code,
    description: entry.description,
    category: entry.category,
    unitPriceCents: entry.unitPriceCents,
    deliveryDays: entry.deliveryDays,
    active: true,
    priceApproved: false,
    priceApprovedAt: null,
    priceApprovedBy: null,
    sortOrder: entry.sortOrder,
    notes: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  }))
}

export function buildInitialStore(): ExamQuoteStoreState {
  const settings = { ...DEFAULT_EXAM_QUOTE_SETTINGS, clinicImages: [] }
  const catalog = buildSeedCatalog()
  const seed = buildSeedQuotes(settings, catalog)
  return {
    schemaVersion: 1,
    seededAt: nowIso(),
    settings,
    catalog,
    quotes: seed.quotes,
    revisions: seed.revisions,
    counters: {},
  }
}

function readStore(): ExamQuoteStoreState {
  if (typeof window === 'undefined' || !window.localStorage) return buildInitialStore()
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    const initial = buildInitialStore()
    writeStore(initial)
    return initial
  }
  try {
    const parsed = JSON.parse(raw) as ExamQuoteStoreState
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.quotes) || !Array.isArray(parsed.catalog)) {
      throw new Error('Formato de armazenamento incompatível.')
    }
    return parsed
  } catch {
    // Preserve the unreadable payload before resetting, so a corrupted demo
    // store can still be inspected instead of being silently destroyed.
    try {
      window.localStorage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, raw)
    } catch {
      // Storage may be full or unavailable; the reset below still proceeds.
    }
    const initial = buildInitialStore()
    writeStore(initial)
    return initial
  }
}

function writeStore(state: ExamQuoteStoreState): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

async function withStore<T>(operation: (state: ExamQuoteStoreState) => T): Promise<T> {
  const run = () => {
    const state = readStore()
    const result = operation(state)
    writeStore(state)
    return result
  }

  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (locks && typeof locks.request === 'function') {
    return locks.request(LOCK_NAME, run) as Promise<T>
  }
  return Promise.resolve(run())
}

export function resetLocalRepository(): Promise<ExamQuoteStoreState> {
  return withStore((state) => {
    const initial = buildInitialStore()
    Object.assign(state, initial)
    return initial
  })
}

export function readExamQuoteSettings(): ExamQuoteSettings {
  return readStore().settings
}

export function saveExamQuoteSettings(settings: ExamQuoteSettings): Promise<ExamQuoteSettings> {
  return withStore((state) => {
    const validated = validateExamQuoteSettings({ ...settings, updatedAt: nowIso() })
    state.settings = validated
    return validated
  })
}

export function listExamCatalogItems(options?: { includeInactive?: boolean }): ExamCatalogItem[] {
  const catalog = readStore().catalog
  const filtered = options?.includeInactive ? catalog : catalog.filter((item) => item.active)
  return [...filtered].sort((a, b) => a.sortOrder - b.sortOrder || a.description.localeCompare(b.description, 'pt-BR'))
}

export function saveExamCatalogItem(
  input: ExamCatalogItemInput,
): Promise<ExamCatalogItem> {
  return withStore((state) => {
    const timestamp = nowIso()
    const existingIndex = input.id ? state.catalog.findIndex((item) => item.id === input.id) : -1
    if (existingIndex >= 0) {
      const existing = state.catalog[existingIndex]
      const priceChanged = existing.unitPriceCents !== Math.max(0, Math.round(input.unitPriceCents))
      const updated: ExamCatalogItem = {
        ...existing,
        code: input.code.trim().toUpperCase(),
        description: input.description.trim(),
        category: input.category,
        unitPriceCents: Math.max(0, Math.round(input.unitPriceCents)),
        deliveryDays: Math.max(0, Math.trunc(input.deliveryDays)),
        active: input.active,
        priceApproved: priceChanged ? false : existing.priceApproved,
        priceApprovedAt: priceChanged ? null : existing.priceApprovedAt,
        priceApprovedBy: priceChanged ? null : existing.priceApprovedBy,
        sortOrder: Math.max(0, Math.trunc(input.sortOrder)),
        notes: input.notes?.trim() || null,
        updatedAt: timestamp,
      }
      state.catalog[existingIndex] = updated
      return updated
    }

    const code = (input.code.trim() || nextCatalogCode(state.catalog)).toUpperCase()
    if (state.catalog.some((item) => item.code === code)) {
      throw new Error(`Já existe um exame com o código ${code}.`)
    }
    const created: ExamCatalogItem = {
      id: newId('catalog'),
      code,
      description: input.description.trim(),
      category: input.category,
      unitPriceCents: Math.max(0, Math.round(input.unitPriceCents)),
      deliveryDays: Math.max(0, Math.trunc(input.deliveryDays)),
      active: input.active,
      priceApproved: false,
      priceApprovedAt: null,
      priceApprovedBy: null,
      sortOrder: Math.max(0, Math.trunc(input.sortOrder)),
      notes: input.notes?.trim() || null,
      createdAt: timestamp,
      updatedAt: timestamp,
    }
    state.catalog.push(created)
    return created
  })
}

export function approveExamCatalogItemPrice(id: string): Promise<ExamCatalogItem> {
  return withStore((state) => {
    const index = state.catalog.findIndex((item) => item.id === id)
    if (index < 0) throw new Error('Exame de catálogo não encontrado.')
    const approved = {
      ...state.catalog[index],
      priceApproved: true,
      priceApprovedAt: nowIso(),
      priceApprovedBy: 'local-demo-admin',
      updatedAt: nowIso(),
    }
    state.catalog[index] = approved
    return approved
  })
}

export function nextCatalogCode(catalog: ExamCatalogItem[]): string {
  const highest = catalog.reduce((max, item) => {
    const match = /^EXA-(\d+)$/.exec(item.code)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  return `EXA-${String(highest + 1).padStart(3, '0')}`
}

export function listExamQuotes(filters?: ExamQuoteFilters): ExamQuote[] {
  const quotes = readStore().quotes
  const status = filters?.status ?? 'all'
  const search = filters?.search?.trim().toLocaleLowerCase('pt-BR') ?? ''
  return quotes
    .filter((quote) => {
      if (status !== 'all') {
        if (status === 'expired') {
          if (effectiveStatus(quote) !== 'expired') return false
        } else if (quote.status !== status) {
          return false
        }
      }
      if (filters?.owner && quote.commercialOwner !== filters.owner) return false
      if (filters?.issuedFrom && quote.issueDate < filters.issuedFrom) return false
      if (filters?.issuedTo && quote.issueDate > filters.issuedTo) return false
      if (search) {
        const haystack = [
          quote.number,
          quote.client.legalName,
          quote.client.taxId,
          quote.title,
          quote.commercialOwner,
        ]
          .join(' ')
          .toLocaleLowerCase('pt-BR')
        if (!haystack.includes(search)) return false
      }
      return true
    })
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number))
}

export function getExamQuote(id: string): ExamQuote | null {
  return readStore().quotes.find((quote) => quote.id === id) ?? null
}

export function listExamQuoteRevisions(quoteId: string): ExamQuoteRevision[] {
  return readStore()
    .revisions.filter((revision) => revision.quoteId === quoteId)
    .sort((a, b) => b.version - a.version)
}

function allocateNumber(state: ExamQuoteStoreState, issueDate: string): { number: string; sequence: number; year: number } {
  const year = Number(issueDate.slice(0, 4)) || new Date().getFullYear()
  const month = Number(issueDate.slice(5, 7)) || undefined
  const pattern = state.settings.numberPattern
  const stored = state.counters[String(year)] ?? 0
  const derived = nextLocalSequence(
    state.quotes.map((quote) => quote.number),
    pattern,
    { year, month },
  )
  const sequence = Math.max(stored + 1, derived)
  state.counters[String(year)] = sequence
  return { number: renderNumberPattern(pattern, { year, month, sequence }), sequence, year }
}

function isIssuedStatus(status: ExamQuoteStatus): boolean {
  return status === 'issued' || status === 'approved'
}

// Once a proposal leaves draft it must never return to draft, otherwise it
// could be deleted and its revision trail discarded. Cancelled/rejected are
// terminal except for cancellation itself.
const ALLOWED_STATUS_TRANSITIONS: Record<ExamQuoteStatus, ExamQuoteStatus[]> = {
  draft: ['draft', 'issued', 'cancelled'],
  issued: ['issued', 'approved', 'rejected', 'cancelled'],
  approved: ['approved', 'cancelled'],
  rejected: ['rejected', 'cancelled'],
  cancelled: ['cancelled'],
}

function assertStatusTransition(from: ExamQuoteStatus, to: ExamQuoteStatus): void {
  if (!ALLOWED_STATUS_TRANSITIONS[from].includes(to)) {
    throw new Error(
      `Transição de status não permitida (${from} → ${to}). Propostas emitidas não voltam a rascunho; duplique a proposta para um novo orçamento.`,
    )
  }
}

export function saveExamQuote(input: ExamQuoteSaveInput): Promise<ExamQuote> {
  return withStore((state) => {
    const parsed = examQuoteSaveSchema.parse(input) as ExamQuoteSaveInput
    const timestamp = nowIso()
    const dates = deriveDates(parsed.issueDate, parsed.validityDays)
    const existing = parsed.id ? state.quotes.find((quote) => quote.id === parsed.id) : undefined

    if (parsed.id && !existing) {
      throw new Error('Orçamento não encontrado. Ele pode ter sido removido em outra aba.')
    }

    if (existing && parsed.expectedVersion !== undefined && existing.version !== parsed.expectedVersion) {
      throw new Error(
        `Este orçamento foi alterado em outra sessão (versão ${existing.version}). Recarregue antes de salvar.`,
      )
    }

    if (existing) assertStatusTransition(existing.status, parsed.status)

    const revisionNeeded = Boolean(existing && isIssuedStatus(existing.status))
    let version = existing?.version ?? 1
    if (revisionNeeded) {
      version += 1
      const reason =
        parsed.revisionReason?.trim() ||
        (existing!.status !== parsed.status
          ? `Alteração de status para ${parsed.status}.`
          : 'Revisão de proposta emitida.')
      state.revisions.push({
        id: newId('revision'),
        quoteId: existing!.id,
        version: existing!.version,
        reason,
        snapshot: existing!,
        createdAt: timestamp,
        createdBy: existing!.updatedBy,
      })
    }

    let number = existing?.number
    let numberSequence = existing?.numberSequence
    let numberYear = existing?.numberYear
    if (!existing) {
      const allocated = allocateNumber(state, parsed.issueDate)
      number = allocated.number
      numberSequence = allocated.sequence
      numberYear = allocated.year
    }

    const totals = calculateTotals(parsed)
    if (totals.netCents <= 0 && parsed.items.length > 0) {
      throw new Error('O valor final do orçamento precisa ser maior que zero.')
    }

    const quote: ExamQuote = {
      id: existing?.id ?? newId('quote'),
      number: number!,
      numberPattern: existing?.numberPattern ?? state.settings.numberPattern,
      numberYear: numberYear!,
      numberSequence: numberSequence!,
      version,
      status: parsed.status,
      pricingMode: parsed.pricingMode,
      client: parsed.client,
      issueDate: dates.issueDate,
      validityDays: dates.validityDays,
      dueDate: dates.dueDate,
      commercialOwner: parsed.commercialOwner,
      title: parsed.title,
      introText: parsed.introText,
      notes: parsed.notes,
      items: parsed.items.map((item, index) => ({ ...item, sortOrder: item.sortOrder || (index + 1) * 10 })),
      programs: parsed.programs.map((program, index) => ({ ...program, sortOrder: program.sortOrder || (index + 1) * 10 })),
      discountCents: parsed.pricingMode === 'unit_table' ? 0 : parsed.discountCents,
      additionCents: parsed.pricingMode === 'unit_table' ? 0 : parsed.additionCents,
      discountReason: parsed.discountReason,
      paymentMethods: parsed.paymentMethods,
      billingTerms: parsed.billingTerms,
      specialConditions: parsed.specialConditions,
      serviceHours: parsed.serviceHours,
      schedulingPhone: parsed.schedulingPhone,
      schedulingEmail: parsed.schedulingEmail,
      additionalNotes: parsed.additionalNotes,
      includeInstitutionalPage: parsed.includeInstitutionalPage,
      issuedAt:
        isIssuedStatus(parsed.status) || parsed.status === 'approved'
          ? existing?.issuedAt ?? timestamp
          : existing?.issuedAt ?? null,
      approvedAt: parsed.status === 'approved' ? existing?.approvedAt ?? timestamp : existing?.approvedAt ?? null,
      cancelledAt: parsed.status === 'cancelled' ? existing?.cancelledAt ?? timestamp : existing?.cancelledAt ?? null,
      createdAt: existing?.createdAt ?? timestamp,
      createdBy: existing?.createdBy ?? null,
      updatedAt: timestamp,
      updatedBy: existing?.updatedBy ?? null,
    }

    if (existing) {
      const index = state.quotes.findIndex((entry) => entry.id === existing.id)
      state.quotes[index] = quote
    } else {
      state.quotes.push(quote)
    }
    return quote
  })
}

export function duplicateExamQuote(id: string): Promise<ExamQuote> {
  const source = getExamQuote(id)
  if (!source) return Promise.reject(new Error('Orçamento não encontrado para duplicar.'))
  const items = source.items.map((item) => ({ ...item, id: newId('item') }))
  return saveExamQuote({
    status: 'draft',
    pricingMode: source.pricingMode,
    client: source.client,
    issueDate: new Date().toISOString().slice(0, 10),
    validityDays: source.validityDays,
    commercialOwner: source.commercialOwner,
    title: `${source.title} (cópia)`,
    introText: source.introText,
    notes: source.notes,
    items,
    programs: source.programs.map((program) => ({ ...program, id: newId('program') })),
    discountCents: source.discountCents,
    additionCents: source.additionCents,
    discountReason: source.discountReason,
    paymentMethods: source.paymentMethods,
    billingTerms: source.billingTerms,
    specialConditions: source.specialConditions,
    serviceHours: source.serviceHours,
    schedulingPhone: source.schedulingPhone,
    schedulingEmail: source.schedulingEmail,
    additionalNotes: source.additionalNotes,
    includeInstitutionalPage: source.includeInstitutionalPage,
  })
}

export function deleteExamQuoteDraft(id: string): Promise<void> {
  return withStore((state) => {
    const quote = state.quotes.find((entry) => entry.id === id)
    if (!quote) throw new Error('Orçamento não encontrado.')
    if (quote.status !== 'draft') {
      throw new Error('Somente rascunhos podem ser excluídos. Cancele a proposta emitida para preservar o histórico.')
    }
    state.quotes = state.quotes.filter((entry) => entry.id !== id)
    state.revisions = state.revisions.filter((revision) => revision.quoteId !== id)
  })
}
