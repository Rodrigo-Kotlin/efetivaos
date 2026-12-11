import { supabase } from '@/lib/supabase'
import { calculateTotals } from '@/features/exam-quotes/lib/calculations'
import { effectiveStatus } from '@/features/exam-quotes/lib/format'
import { validateExamQuoteSaveInput } from '@/features/exam-quotes/lib/schema'
import type {
  ExamCatalogItem,
  ExamCatalogItemInput,
  ExamQuote,
  ExamQuoteFilters,
  ExamQuoteItem,
  ExamQuoteProgram,
  ExamQuoteRevision,
  ExamQuoteSaveInput,
  ExamQuoteSettings,
  ExamQuoteStatus,
} from '@/features/exam-quotes/types'
import type {
  Database,
  ExamCatalogItemRow,
  ExamQuoteImageRow,
  ExamQuoteItemRow,
  ExamQuoteProgramRow,
  ExamQuoteRow,
  ExamQuoteRevisionRow,
  ExamQuoteSettingsRow,
  Json,
} from '@/types/database'

// ---------------------------------------------------------------------------
// Authoritative Supabase repository.
//
// Reads use the RLS-protected tables/views. Every write to a quote, its items,
// its programs or its revisions goes through a server-side RPC that allocates
// numbers, enforces status transitions and records revision snapshots. The
// browser never sends a number, a version bump or a revision snapshot.
// ---------------------------------------------------------------------------

type QuoteRowWithChildren = ExamQuoteRow & {
  exam_quote_items: ExamQuoteItemRow[] | null
  exam_quote_programs: ExamQuoteProgramRow[] | null
}

const QUOTE_COLUMNS = '*, exam_quote_items(*), exam_quote_programs(*)'

type ServerError = { code?: string; message?: string; details?: string; hint?: string }

export type ExamQuoteError = Error & {
  code?: string
  kind?: 'conflict' | 'timeout' | 'server'
}

export function isExamQuoteConflictError(error: unknown): boolean {
  const candidate = error as Partial<ExamQuoteError> | null
  return candidate?.code === '40001'
}

export function isExamQuoteTimeoutError(error: unknown): boolean {
  const candidate = error as Partial<ExamQuoteError> | null
  const message = candidate?.message?.toLowerCase() ?? ''
  return (
    candidate?.code === 'TIMEOUT' ||
    message.includes('upstream request timeout') ||
    message.includes('network request failed') ||
    message.includes('failed to fetch') ||
    message.includes('timeout')
  )
}

function domainError(message: string, code?: string): ExamQuoteError {
  const error = new Error(message) as ExamQuoteError
  error.code = code
  error.kind = code === '40001' ? 'conflict' : code === 'TIMEOUT' ? 'timeout' : 'server'
  return error
}

function friendlyError(error: ServerError, operation: string): Error {
  const message = error.message?.trim()
  // PostgREST forwards SQLSTATE and the RAISE EXCEPTION message. Domain
  // messages are already written for the operator, so preserve them.
  if (
    message &&
    (error.code === '42501' ||
      error.code === '22023' ||
      error.code === '22007' ||
      error.code === '40001' ||
      error.code === 'P0002')
  ) {
    return domainError(message, error.code)
  }
  if (error.code === '23505') {
    return new Error('Já existe um registro com este código ou numeração. Recarregue e tente novamente.')
  }
  if (error.code === '23503') {
    return new Error('O registro possui vínculos e não pode ser alterado desta forma.')
  }
  if (error.code === 'PGRST116') {
    return new Error('Orçamento não encontrado.')
  }
  if (message) {
    if (isExamQuoteTimeoutError(error)) {
      return domainError(
        'A solicitação demorou além do limite do servidor. O resultado pode ter sido concluído; o estado atual será consultado antes de qualquer nova tentativa.',
        'TIMEOUT',
      )
    }
    return new Error(`Não foi possível ${operation}. ${message}`)
  }
  return new Error(`Não foi possível ${operation}. Verifique a conexão com o servidor e tente novamente.`)
}

function numberValue(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0
  return typeof value === 'number' ? value : Number(value)
}

function mapItem(row: ExamQuoteItemRow): ExamQuoteItem {
  return {
    id: row.id,
    catalogItemId: row.catalog_item_id,
    code: row.code,
    description: row.description,
    category: row.category,
    unitPriceCents: numberValue(row.unit_price_cents),
    quantity: row.quantity,
    discountCents: numberValue(row.discount_cents),
    deliveryDays: row.delivery_days,
    sortOrder: row.sort_order,
  }
}

function mapProgram(row: ExamQuoteProgramRow): ExamQuoteProgram {
  return {
    id: row.id,
    description: row.description,
    priceCents: row.price_cents === null ? null : numberValue(row.price_cents),
    sortOrder: row.sort_order,
  }
}

/** Exported for unit tests: mapping from persisted rows to the domain contract. */
export function mapQuote(row: ExamQuoteRow, items: ExamQuoteItemRow[], programs: ExamQuoteProgramRow[]): ExamQuote {
  return {
    id: row.id,
    number: row.number,
    numberPattern: row.number_pattern,
    numberYear: row.number_year,
    numberSequence: numberValue(row.number_sequence),
    version: row.version,
    status: row.status as ExamQuoteStatus,
    pricingMode: row.pricing_mode,
    client: {
      clientId: row.client_id,
      legalName: row.client_legal_name,
      taxId: row.client_tax_id ?? '',
      email: row.client_email ?? '',
      phone: row.client_phone ?? '',
      address: row.client_address ?? '',
    },
    issueDate: row.issue_date,
    validityDays: row.validity_days,
    dueDate: row.due_date,
    commercialOwner: row.commercial_owner,
    title: row.title,
    introText: row.intro_text ?? '',
    notes: row.notes ?? '',
    items: [...items].sort((a, b) => a.sort_order - b.sort_order).map(mapItem),
    programs: [...programs].sort((a, b) => a.sort_order - b.sort_order).map(mapProgram),
    discountCents: numberValue(row.discount_cents),
    additionCents: numberValue(row.addition_cents),
    discountReason: row.discount_reason ?? '',
    paymentMethods: (row.payment_methods ?? []) as ExamQuote['paymentMethods'],
    billingTerms: row.billing_terms ?? '',
    specialConditions: row.special_conditions ?? '',
    serviceHours: row.service_hours ?? '',
    schedulingPhone: row.scheduling_phone ?? '',
    schedulingEmail: row.scheduling_email ?? '',
    additionalNotes: row.additional_notes ?? '',
    includeInstitutionalPage: row.include_institutional_page,
    issuedAt: row.issued_at,
    approvedAt: row.approved_at,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    createdBy: row.created_by,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  }
}

/** Exported for unit tests: historical snapshots are immutable server payloads. */
export function mapSnapshot(snapshot: Json): ExamQuote {
  const raw = snapshot as unknown as ExamQuoteRow & {
    items?: ExamQuoteItemRow[]
    programs?: ExamQuoteProgramRow[]
  }
  return mapQuote(raw, raw.items ?? [], raw.programs ?? [])
}

function mapCatalogItem(row: ExamCatalogItemRow): ExamCatalogItem {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    category: row.category,
    unitPriceCents: numberValue(row.unit_price_cents),
    deliveryDays: row.delivery_days,
    active: row.active,
    priceApproved: row.price_approved ?? false,
    priceApprovedAt: row.price_approved_at ?? null,
    priceApprovedBy: row.price_approved_by ?? null,
    sortOrder: row.sort_order,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapSettings(row: ExamQuoteSettingsRow, images: ExamQuoteImageRow[]): ExamQuoteSettings {
  return {
    id: 'default',
    companyName: row.company_name,
    legalName: row.legal_name ?? '',
    taxId: row.tax_id ?? '',
    address: row.address ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    schedulingPhone: row.scheduling_phone ?? '',
    schedulingEmail: row.scheduling_email ?? '',
    businessHours: row.business_hours ?? '',
    institutionalText: row.institutional_text ?? '',
    defaultIntroText: row.default_intro_text ?? '',
    defaultNotes: row.default_notes ?? '',
    defaultPaymentTerms: row.default_payment_terms ?? '',
    defaultSpecialConditions: row.default_special_conditions ?? '',
    defaultValidityDays: row.default_validity_days,
    numberPattern: row.number_pattern,
    logoDataUrl: row.logo_data_url,
    clinicImages: [...images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((image) => ({ id: image.id, dataUrl: image.data_url, caption: image.caption ?? '' })),
    includeInstitutionalPageDefault: row.include_institutional_page_default,
    updatedAt: row.updated_at,
  }
}

function buildPayload(input: ExamQuoteSaveInput): Json {
  return {
    pricingMode: input.pricingMode,
    client: {
      clientId: input.client.clientId,
      legalName: input.client.legalName,
      taxId: input.client.taxId,
      email: input.client.email,
      phone: input.client.phone,
      address: input.client.address,
    },
    issueDate: input.issueDate,
    validityDays: input.validityDays,
    commercialOwner: input.commercialOwner,
    title: input.title,
    introText: input.introText,
    notes: input.notes,
    discountCents: input.discountCents,
    additionCents: input.additionCents,
    discountReason: input.discountReason,
    paymentMethods: input.paymentMethods,
    billingTerms: input.billingTerms,
    specialConditions: input.specialConditions,
    serviceHours: input.serviceHours,
    schedulingPhone: input.schedulingPhone,
    schedulingEmail: input.schedulingEmail,
    additionalNotes: input.additionalNotes,
    includeInstitutionalPage: input.includeInstitutionalPage,
    items: input.items.map((item, index) => ({
      catalogItemId: item.catalogItemId,
      code: item.code,
      description: item.description,
      category: item.category,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
      discountCents: item.discountCents,
      deliveryDays: item.deliveryDays,
      sortOrder: item.sortOrder || (index + 1) * 10,
    })),
    programs: input.programs.map((program, index) => ({
      description: program.description,
      priceCents: program.priceCents,
      sortOrder: program.sortOrder || (index + 1) * 10,
    })),
  } as unknown as Json
}

export async function readExamQuoteSettings(): Promise<ExamQuoteSettings> {
  const { data, error } = await supabase.from('exam_quote_settings').select('*').eq('id', 'default').maybeSingle()
  if (error) throw friendlyError(error, 'carregar as configurações dos orçamentos')
  if (!data) throw new Error('Configurações dos orçamentos não encontradas no servidor. Execute a migração do módulo.')

  const imagesResult = await supabase
    .from('exam_quote_images')
    .select('*')
    .eq('settings_id', 'default')
    .order('sort_order', { ascending: true })

  if (imagesResult.error) throw friendlyError(imagesResult.error, 'carregar as imagens institucionais')

  return mapSettings(data, imagesResult.data ?? [])
}

export async function saveExamQuoteSettings(settings: ExamQuoteSettings): Promise<ExamQuoteSettings> {
  const payload: Database['public']['Tables']['exam_quote_settings']['Update'] = {
    company_name: settings.companyName.trim(),
    legal_name: settings.legalName.trim() || null,
    tax_id: settings.taxId.trim() || null,
    address: settings.address.trim() || null,
    phone: settings.phone.trim() || null,
    email: settings.email.trim() || null,
    scheduling_phone: settings.schedulingPhone.trim() || null,
    scheduling_email: settings.schedulingEmail.trim() || null,
    business_hours: settings.businessHours.trim() || null,
    institutional_text: settings.institutionalText.trim() || null,
    default_intro_text: settings.defaultIntroText.trim() || null,
    default_notes: settings.defaultNotes.trim() || null,
    default_payment_terms: settings.defaultPaymentTerms.trim() || null,
    default_special_conditions: settings.defaultSpecialConditions.trim() || null,
    default_validity_days: settings.defaultValidityDays,
    number_pattern: settings.numberPattern.trim(),
    logo_data_url: settings.logoDataUrl,
    include_institutional_page_default: settings.includeInstitutionalPageDefault,
  }

  const { error } = await supabase.from('exam_quote_settings').update(payload).eq('id', 'default')
  if (error) throw friendlyError(error, 'salvar as configurações dos orçamentos')

  const deleteResult = await supabase.from('exam_quote_images').delete().eq('settings_id', 'default')
  if (deleteResult.error) throw friendlyError(deleteResult.error, 'atualizar as imagens institucionais')

  if (settings.clinicImages.length > 0) {
    const rows: Database['public']['Tables']['exam_quote_images']['Insert'][] = settings.clinicImages.map(
      (image, index) => ({
        settings_id: 'default',
        data_url: image.dataUrl,
        caption: image.caption.trim() || null,
        sort_order: (index + 1) * 10,
      }),
    )
    const insertResult = await supabase.from('exam_quote_images').insert(rows)
    if (insertResult.error) throw friendlyError(insertResult.error, 'salvar as imagens institucionais')
  }

  return readExamQuoteSettings()
}

export async function listExamCatalogItems(options?: { includeInactive?: boolean }): Promise<ExamCatalogItem[]> {
  let query = supabase.from('exam_catalog_items').select('*')
  if (!options?.includeInactive) query = query.eq('active', true)
  const { data, error } = await query
    .order('sort_order', { ascending: true })
    .order('description', { ascending: true })

  if (error) throw friendlyError(error, 'carregar o catálogo de exames')
  return (data ?? []).map(mapCatalogItem)
}

export async function saveExamCatalogItem(
  input: ExamCatalogItemInput,
): Promise<ExamCatalogItem> {
  const code = input.code.trim().toUpperCase()
  const description = input.description.trim()

  if (input.id) {
    const payload: Database['public']['Tables']['exam_catalog_items']['Update'] = {
      code,
      description,
      category: input.category,
      unit_price_cents: Math.max(0, Math.round(input.unitPriceCents)),
      delivery_days: Math.max(0, Math.trunc(input.deliveryDays)),
      active: input.active,
      sort_order: Math.max(0, Math.trunc(input.sortOrder)),
      notes: input.notes?.trim() || null,
    }
    const { data, error } = await supabase
      .from('exam_catalog_items')
      .update(payload)
      .eq('id', input.id)
      .select('*')
      .single()
    if (error) throw friendlyError(error, 'salvar o exame do catálogo')
    return mapCatalogItem(data)
  }

  if (!code) throw new Error('Informe o código do exame.')

  const payload: Database['public']['Tables']['exam_catalog_items']['Insert'] = {
    code,
    description,
    category: input.category,
    unit_price_cents: Math.max(0, Math.round(input.unitPriceCents)),
    delivery_days: Math.max(0, Math.trunc(input.deliveryDays)),
    active: input.active,
    sort_order: Math.max(0, Math.trunc(input.sortOrder)),
    notes: input.notes?.trim() || null,
  }
  const { data, error } = await supabase.from('exam_catalog_items').insert(payload).select('*').single()
  if (error) throw friendlyError(error, 'criar o exame do catálogo')
  return mapCatalogItem(data)
}

export async function approveExamCatalogItemPrice(id: string): Promise<ExamCatalogItem> {
  const { data, error } = await supabase.rpc('approve_exam_catalog_item_price', { p_item_id: id })
  if (error) throw friendlyError(error, 'homologar o preço do exame')
  return mapCatalogItem(data)
}

function mapQuoteRows(rows: QuoteRowWithChildren[]): ExamQuote[] {
  return rows.map((row) => mapQuote(row, row.exam_quote_items ?? [], row.exam_quote_programs ?? []))
}

export async function listExamQuotes(filters?: ExamQuoteFilters): Promise<ExamQuote[]> {
  const { data, error } = await supabase
    .from('exam_quotes')
    .select(QUOTE_COLUMNS)
    .order('issue_date', { ascending: false })
    .order('number', { ascending: false })

  if (error) throw friendlyError(error, 'carregar os orçamentos de exames')

  const quotes = mapQuoteRows((data ?? []) as unknown as QuoteRowWithChildren[])
  const status = filters?.status ?? 'all'
  const search = filters?.search?.trim().toLocaleLowerCase('pt-BR') ?? ''

  return quotes.filter((quote) => {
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
}

export async function getExamQuote(id: string): Promise<ExamQuote | null> {
  const { data, error } = await supabase.from('exam_quotes').select(QUOTE_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw friendlyError(error, 'carregar o orçamento')
  if (!data) return null
  const row = data as unknown as QuoteRowWithChildren
  return mapQuote(row, row.exam_quote_items ?? [], row.exam_quote_programs ?? [])
}

export async function listExamQuoteRevisions(quoteId: string): Promise<ExamQuoteRevision[]> {
  const { data, error } = await supabase
    .from('exam_quote_revisions')
    .select('*')
    .eq('quote_id', quoteId)
    .order('version', { ascending: false })

  if (error) throw friendlyError(error, 'carregar o histórico de revisões')

  return (data ?? []).map((row: ExamQuoteRevisionRow) => ({
    id: row.id,
    quoteId: row.quote_id,
    version: row.version,
    reason: row.reason,
    snapshot: mapSnapshot(row.snapshot),
    createdAt: row.created_at,
    createdBy: row.created_by,
  }))
}

export async function saveExamQuote(input: ExamQuoteSaveInput): Promise<ExamQuote> {
  const parsed = validateExamQuoteSaveInput(input)
  const totals = calculateTotals(parsed)
  if (totals.netCents <= 0 && parsed.items.length > 0) {
    throw new Error('O valor final do orçamento precisa ser maior que zero.')
  }

  const { data, error } = await supabase.rpc('submit_exam_quote', {
    p_quote_id: parsed.id ?? null,
    p_expected_version: parsed.expectedVersion ?? null,
    p_status: parsed.status,
    p_revision_reason: parsed.revisionReason?.trim() || null,
    p_payload: buildPayload(parsed),
  })

  if (error) throw friendlyError(error, 'salvar o orçamento')
  if (!data) throw new Error('O servidor não retornou o orçamento salvo. Recarregue a lista.')

  const saved = await getExamQuote(data.id)
  if (!saved) throw new Error('Orçamento salvo, mas não foi possível recarregá-lo. Atualize a página.')
  return saved
}

export async function duplicateExamQuote(id: string): Promise<ExamQuote> {
  const { data, error } = await supabase.rpc('duplicate_exam_quote', { p_quote_id: id })
  if (error) throw friendlyError(error, 'duplicar o orçamento')
  if (!data) throw new Error('O servidor não retornou a cópia do orçamento.')

  const copy = await getExamQuote(data.id)
  if (!copy) throw new Error('Cópia criada, mas não foi possível recarregá-la. Atualize a página.')
  return copy
}

export async function deleteExamQuoteDraft(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_exam_quote_draft', { p_quote_id: id })
  if (error) throw friendlyError(error, 'excluir o rascunho')
}
