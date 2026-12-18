import { supabase } from '@/lib/supabase'
import { parseScaledDecimal } from '../pricing/calculator'
import type { QuoteItemDraft } from '../pricing/types'
import { sanitizeTechnicalText } from '../technical/sanitize'
import type { TechnicalSection } from '../technical/types'
import type { EngineeringRevisionRow, EngineeringProposalItemRow, EngineeringProposalSectionRow, EngineeringProposalRow, EngineeringServiceCategoryRow, EngineeringServiceRow, Json } from '@/types/database'
import type { EngineeringProposalDraftInput, EngineeringProposalRecord, EngineeringRepository, EngineeringRevision, SaveEngineeringCategoryInput, SaveEngineeringServiceInput } from './types'
import type { EngineeringCatalogCategory, EngineeringService, PricingMode } from '../types'
import { ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE, isEngineeringSchemaUnavailableError } from './availability'

export function friendly(error: { message?: string; code?: string }, action: string): Error {
  if (isEngineeringSchemaUnavailableError(error)) return new Error(ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE)
  if (error.code === '40001' || error.message?.includes('40001')) return new Error('A proposta foi alterada em outra tela. Recarregue antes de salvar.')
  if (error.code === '42501') return new Error('Você não tem permissão para executar esta operação nesta proposta.')
  if (error.message?.toLowerCase().includes('fetch')) return new Error('Falha de conexão. Verifique sua rede e tente novamente.')
  return new Error(error.message ? `Não foi possível ${action}: ${error.message}` : `Não foi possível ${action}.`)
}

function catalogFriendly(error: { message?: string; code?: string }, action: string): Error {
  if (isEngineeringSchemaUnavailableError(error)) return new Error(ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE)
  if (error.code === '40001' || error.message?.includes('engineering_catalog_revision_conflict')) {
    return new Error('O catálogo foi alterado em outra tela. Recarregue os dados antes de salvar novamente.')
  }
  if (error.code === '42501') return new Error('Apenas Admin pode administrar o catálogo.')
  if (error.code === '23505') return new Error('Já existe um registro do catálogo com esse código.')
  if (error.message?.includes('engineering_category_has_active_services')) {
    return new Error('Desative os serviços ativos desta categoria antes de desativá-la.')
  }
  if (error.message?.includes('engineering_active_service_requires_active_category')) {
    return new Error('Serviços só podem ser associados ou ativados em categorias ativas.')
  }
  if (error.code === '23503') return new Error('A categoria selecionada não existe mais. Recarregue o catálogo.')
  if (error.code === 'P0002') return new Error('O registro foi removido ou não existe mais. Recarregue o catálogo.')
  if (error.code === '22023') return new Error('Revise os campos informados e tente novamente.')
  if (error.message?.toLowerCase().includes('fetch')) return new Error('Falha de conexão. Verifique sua rede e tente novamente.')
  return new Error(error.message ? `Não foi possível ${action}: ${error.message}` : `Não foi possível ${action}.`)
}

const pricingModes = new Set<PricingMode>(['fixed', 'quantity_unit', 'per_participant', 'per_group', 'project_global', 'implementation_recurring'])

function mapCategory(row: EngineeringServiceCategoryRow): EngineeringCatalogCategory {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    active: row.active,
    sortOrder: row.sort_order,
    revision: row.revision,
  }
}

function mapService(row: EngineeringServiceRow): EngineeringService {
  if (!pricingModes.has(row.default_pricing_mode as PricingMode)) {
    throw new Error(`Modo de cobrança desconhecido no catálogo: ${row.default_pricing_mode}`)
  }
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    acronym: row.code,
    commercialDescription: row.short_description ?? '',
    billingUnit: row.default_unit,
    defaultPricingMode: row.default_pricing_mode as PricingMode,
    technicalScope: row.technical_description ?? '',
    suggestedDeliverables: [],
    active: row.active,
    revision: row.revision,
    sortOrder: row.sort_order,
  }
}

function readDocument(value: Json | null) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as unknown as EngineeringProposalDraftInput['renderDocument']
  return null
}

function mapProposal(row: EngineeringProposalRow): EngineeringProposalRecord {
  const renderDocument = readDocument(row.render_document_json)
  const persistedValue = renderDocument?.commercial?.totalCents
  return {
    id: row.id,
    number: row.proposal_number ?? 'RASCUNHO',
    client: row.client_name_snapshot,
    category: 'Engenharia SST',
    title: row.title,
    kind: row.proposal_kind,
    status: row.status === 'ready' ? 'negotiation' : row.status === 'accepted' ? 'approved' : row.status,
    valueCents: typeof persistedValue === 'number' && Number.isSafeInteger(persistedValue) ? persistedValue : 0,
    updatedAt: row.updated_at,
    owner: row.owner_id,
    clientId: row.client_id,
    expectedUpdatedAt: row.expected_updated_at,
    revision: row.current_revision,
  }
}

function dimension(value: string, scale = 1) {
  const scaled = typeof value === 'string' ? parseScaledDecimal(value, scale) : null
  if (scaled === null) throw new Error('Dimensionamento comercial inválido.')
  return scaled / scale
}

function amount(cents: number) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents >= 100_000_000_000_000) throw new Error('Preço inválido.')
  return cents / 100
}

function amountToCents(value: number | string) {
  const cents = parseScaledDecimal(String(value), 100)
  if (cents === null) throw new Error('Valor monetário persistido inválido.')
  return cents
}

export function serializeEngineeringProposalItems(items: NonNullable<EngineeringProposalDraftInput['items']>) {
  return items.map((item, sortOrder) => ({
    sort_order: sortOrder,
    service_id: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.serviceId) ? item.serviceId : null,
    description_snapshot: sanitizeTechnicalText(item.description),
    pricing_mode: item.mode,
    quantity: item.mode === 'per_participant' ? dimension(item.participants) : item.mode === 'per_group' ? dimension(item.groups) : dimension(item.quantity, 1000),
    unit_label: sanitizeTechnicalText(item.unitLabel),
    unit_price: amount(item.mode === 'per_participant' ? item.participantPriceCents : item.mode === 'per_group' ? item.groupPriceCents : item.unitPriceCents),
    global_price: amount(item.globalPriceCents),
    implementation_price: amount(item.implementationCents),
    recurring_price: amount(item.monthlyCents),
    recurring_period: dimension(item.months),
    extra_employee_price: amount(item.extraEmployeeCents),
    franchise_employees: dimension(item.franchiseEmployees),
    estimated_employees: dimension(item.estimatedEmployees),
    discount_amount: amount(item.discountCents),
    included_flag: item.included ?? false,
    internal_note: item.internalNote ?? null,
    commercial_note: item.commercialNote ?? null,
  }))
}

export const supabaseEngineeringRepository: EngineeringRepository = {
  async listProposals(filters) {
    let query = supabase.from('engineering_proposals').select('*').order('updated_at', { ascending: false })
    const statusMap = { draft: 'draft', issued: 'issued', negotiation: 'ready', approved: 'accepted', rejected: 'rejected', cancelled: 'cancelled' } as const
    if (filters?.status && filters.status !== 'all') query = query.eq('status', statusMap[filters.status])
    if (filters?.search?.trim()) query = query.or(`title.ilike.%${filters.search.trim()}%,proposal_number.ilike.%${filters.search.trim()}%,client_name_snapshot.ilike.%${filters.search.trim()}%`)
    const { data, error } = await query
    if (error) throw friendly(error, 'carregar propostas')
    return (data as EngineeringProposalRow[] | null ?? []).map(mapProposal)
  },
  async getProposal(id) {
    const { data, error } = await supabase.from('engineering_proposals').select('*').eq('id', id).maybeSingle()
    if (error) throw friendly(error, 'carregar a proposta')
    if (!data) return null

    const [{ data: itemRows, error: itemsError }, { data: sectionRows, error: sectionsError }] = await Promise.all([
      supabase.from('engineering_proposal_items').select('*').eq('proposal_id', id).order('sort_order', { ascending: true }),
      supabase.from('engineering_proposal_sections').select('*').eq('proposal_id', id).order('sort_order', { ascending: true }),
    ])
    if (itemsError || sectionsError) throw friendly(itemsError ?? sectionsError ?? {}, 'carregar o conteúdo da proposta')

    const row = data as EngineeringProposalRow
    const renderDocument = readDocument(row.render_document_json)
    const items = ((itemRows ?? []) as EngineeringProposalItemRow[]).map((item): QuoteItemDraft => ({
      id: item.id,
      serviceId: item.service_id ?? '',
      description: item.description_snapshot,
      mode: item.pricing_mode,
      unitLabel: item.unit_label,
      quantity: String(item.quantity),
      unitPriceCents: amountToCents(item.unit_price),
      participants: item.pricing_mode === 'per_participant' ? String(item.quantity) : '1',
      participantPriceCents: item.pricing_mode === 'per_participant' ? amountToCents(item.unit_price) : 0,
      groups: item.pricing_mode === 'per_group' ? String(item.quantity) : '1',
      groupPriceCents: item.pricing_mode === 'per_group' ? amountToCents(item.unit_price) : 0,
      globalPriceCents: amountToCents(item.global_price),
      implementationCents: amountToCents(item.implementation_price),
      monthlyCents: amountToCents(item.recurring_price),
      months: String(item.recurring_period),
      franchiseEmployees: String(item.franchise_employees),
      estimatedEmployees: String(item.estimated_employees),
      extraEmployeeCents: amountToCents(item.extra_employee_price),
      discountCents: amountToCents(item.discount_amount),
      included: item.included_flag,
      internalNote: item.internal_note ?? '',
      commercialNote: item.commercial_note ?? '',
    }))
    const sections = ((sectionRows ?? []) as EngineeringProposalSectionRow[]).map((section): TechnicalSection => {
      const content = section.content_json && typeof section.content_json === 'object' && !Array.isArray(section.content_json)
        ? section.content_json as { content?: unknown; required?: unknown }
        : {}
      return {
        id: section.id,
        key: section.section_key,
        title: section.title,
        content: typeof content.content === 'string' ? content.content : '',
        required: content.required === true,
        visible: section.visibility,
      }
    })
    const record = mapProposal(row)
    return {
      ...record,
      draft: {
        id,
        expectedUpdatedAt: row.expected_updated_at,
        title: row.title,
        objective: row.objective ?? '',
        kind: row.proposal_kind,
        clientId: row.client_id,
        clientName: row.client_name_snapshot,
        items,
        sections,
        renderDocument: renderDocument ?? null,
      },
    }
  },
  async saveDraft(input) {
    const items = serializeEngineeringProposalItems(input.items ?? [])
    const sections = (input.sections ?? []).map((section, sortOrder) => ({
      section_key: section.key,
      title: section.title,
      content_json: { content: section.content, required: section.required },
      sort_order: sortOrder,
      visibility: section.visible,
    }))
    const { data, error } = await supabase.rpc('save_engineering_proposal_draft', {
      p_proposal_id: input.id ?? null,
      p_expected_updated_at: input.expectedUpdatedAt ?? null,
      p_payload: {
        title: input.title,
        objective: input.objective ?? null,
        proposal_kind: input.kind,
        client_id: input.clientId ?? null,
        client_name_snapshot: input.clientName ?? null,
        items,
        sections,
        render_document: input.renderDocument ?? null,
        adjustment: input.renderDocument?.adjustment ?? { mode: 'fixed', value: '' },
        expenses: input.renderDocument?.expenses ?? [],
        tax: input.renderDocument?.tax ?? { mode: 'none', value: '' },
        installments: input.renderDocument?.commercial ? {
          count: input.renderDocument.commercial.installmentValuesCents.length,
          valuesCents: input.renderDocument.commercial.installmentValuesCents,
        } : { count: 1, valuesCents: [0] },
        conditions: input.renderDocument?.conditions ?? {},
      } as Json,
    })
    if (error) throw friendly(error, 'salvar o rascunho')
    if (!data) throw new Error('O servidor não retornou o rascunho salvo.')
    return mapProposal(data as EngineeringProposalRow)
  },
  async publish(id, expectedUpdatedAt, reason) {
    const { data, error } = await supabase.rpc('publish_engineering_proposal_revision', { p_proposal_id: id, p_expected_updated_at: expectedUpdatedAt, p_reason: reason })
    if (error) throw friendly(error, 'emitir a proposta')
    if (!data) throw new Error('O servidor não retornou a proposta emitida.')
    return mapProposal(data as EngineeringProposalRow)
  },
  async revise(id, reason) {
    const { data, error } = await supabase.rpc('revise_engineering_proposal', { p_proposal_id: id, p_reason: reason })
    if (error) throw friendly(error, 'abrir a revisão')
    if (!data) throw new Error('O servidor não retornou a revisão.')
    return mapProposal(data as EngineeringProposalRow)
  },
  async cancelDraft(id, reason) {
    const { data, error } = await supabase.rpc('cancel_engineering_proposal_draft', { p_proposal_id: id, p_reason: reason })
    if (error) throw friendly(error, 'cancelar o rascunho')
    if (!data) throw new Error('O servidor não retornou o rascunho cancelado.')
    return mapProposal(data as EngineeringProposalRow)
  },
  async duplicate(id) {
    const { data, error } = await supabase.rpc('duplicate_engineering_proposal', { p_proposal_id: id })
    if (error) throw friendly(error, 'duplicar a proposta')
    if (!data) throw new Error('O servidor não retornou a cópia.')
    return mapProposal(data as EngineeringProposalRow)
  },
  async listRevisions(id) {
    const { data, error } = await supabase.from('engineering_proposal_revisions').select('*').eq('proposal_id', id).order('revision_number', { ascending: false })
    if (error) throw friendly(error, 'carregar o histórico')
    return (data as EngineeringRevisionRow[] | null ?? []).map((row): EngineeringRevision => {
      const snapshot = row.snapshot_json
      const proposal = snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)
        ? (snapshot as Record<string, unknown>).proposal
        : null
      const proposalNumber = proposal && typeof proposal === 'object' && !Array.isArray(proposal)
        ? (proposal as Record<string, unknown>).proposal_number
        : null
      return {
        id: row.id,
        proposalId: row.proposal_id,
        revision: row.revision_number,
        reason: row.reason,
        status: row.status as EngineeringRevision['status'],
        snapshot,
        snapshotHash: row.snapshot_hash,
        createdAt: row.created_at,
        publishedAt: row.published_at,
        proposalNumber: typeof proposalNumber === 'string' ? proposalNumber : null,
      }
    })
  },
  async getRevision(id, revisionNumber) {
    const revisions = await this.listRevisions(id)
    return revisions.find((revision) => revision.revision === revisionNumber) ?? null
  },
  async listServices(options) {
    const categoryQuery = supabase.from('engineering_service_categories').select('*')
    let query = supabase.from('engineering_services').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true })
    if (!options?.includeInactive) query = query.eq('active', true)
    const [{ data, error }, { data: categories, error: categoryError }] = await Promise.all([query, categoryQuery])
    if (error || categoryError) throw friendly(error ?? categoryError ?? { message: 'erro desconhecido' }, 'carregar o catálogo')
    const categoryById = new Map((categories as EngineeringServiceCategoryRow[] | null ?? []).map((category) => [category.id, category]))
    return (data as EngineeringServiceRow[] | null ?? [])
      .filter((row) => options?.includeInactive || (row.active && categoryById.get(row.category_id)?.active === true))
      .map(mapService)
  },
  async listCategories(options) {
    let query = supabase.from('engineering_service_categories').select('*').order('sort_order', { ascending: true }).order('name', { ascending: true })
    if (!options?.includeInactive) query = query.eq('active', true)
    const { data, error } = await query
    if (error) throw friendly(error, 'carregar categorias')
    return (data as EngineeringServiceCategoryRow[] | null ?? [])
      .filter((category) => options?.includeInactive || category.active)
      .map(mapCategory)
  },
  async saveCategory(input: SaveEngineeringCategoryInput) {
    const { data, error } = await supabase.rpc('engineering_catalog_save_category', {
      p_category_id: input.categoryId,
      p_expected_revision: input.expectedRevision,
      p_code: input.code,
      p_name: input.name,
      p_description: input.description,
      p_sort_order: input.sortOrder,
    })
    if (error) throw catalogFriendly(error, 'salvar a categoria')
    if (!data) throw new Error('O servidor não retornou a categoria salva.')
    return mapCategory(data as EngineeringServiceCategoryRow)
  },
  async setCategoryActive(id: string, active: boolean, expectedRevision: number) {
    const { data, error } = await supabase.rpc('engineering_catalog_set_category_active', {
      p_category_id: id, p_active: active, p_expected_revision: expectedRevision,
    })
    if (error) throw catalogFriendly(error, 'alterar a categoria')
    if (!data) throw new Error('O servidor não retornou a categoria atualizada.')
    return mapCategory(data as EngineeringServiceCategoryRow)
  },
  async saveService(input: SaveEngineeringServiceInput) {
    const { data, error } = await supabase.rpc('engineering_catalog_save_service', {
      p_service_id: input.serviceId,
      p_expected_revision: input.expectedRevision,
      p_category_id: input.categoryId,
      p_code: input.code,
      p_name: input.name,
      p_short_description: input.shortDescription,
      p_technical_description: input.technicalDescription,
      p_default_unit: input.defaultUnit,
      p_default_pricing_mode: input.defaultPricingMode,
      p_sort_order: input.sortOrder,
    })
    if (error) throw catalogFriendly(error, 'salvar o serviço')
    if (!data) throw new Error('O servidor não retornou o serviço salvo.')
    return mapService(data as EngineeringServiceRow)
  },
  async setServiceActive(id: string, active: boolean, expectedRevision: number) {
    const { data, error } = await supabase.rpc('engineering_catalog_set_service_active', {
      p_service_id: id, p_active: active, p_expected_revision: expectedRevision,
    })
    if (error) throw catalogFriendly(error, 'alterar o serviço')
    if (!data) throw new Error('O servidor não retornou o serviço atualizado.')
    return mapService(data as EngineeringServiceRow)
  },
}
