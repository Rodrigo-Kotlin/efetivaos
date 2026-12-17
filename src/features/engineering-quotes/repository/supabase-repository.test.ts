import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = vi.hoisted(() => ({
  tables: {} as Record<string, unknown>,
  rpcResult: { data: null as unknown, error: null as unknown },
  rpcCalls: [] as Array<{ name: string; args: Record<string, unknown> }>,
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        maybeSingle: async () => ({ data: mockState.tables[table] ?? null, error: null }),
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
          Promise.resolve({ data: mockState.tables[table] ?? [], error: null }).then(resolve, reject),
      }
      return query
    },
    rpc: (name: string, args: Record<string, unknown>) => {
      mockState.rpcCalls.push({ name, args })
      return Promise.resolve(mockState.rpcResult)
    },
  },
}))

import { supabaseEngineeringRepository } from './supabase-repository'
import type { EngineeringProposalRow } from '@/types/database'

const proposalRow: EngineeringProposalRow = {
  id: 'e005f73a-f1c8-4d53-8436-18f13545d330',
  proposal_number: null,
  proposal_year: 2026,
  number_sequence: null,
  client_id: null,
  client_name_snapshot: 'Cliente de teste',
  template_id: null,
  template_version_id: null,
  proposal_kind: 'objective',
  status: 'draft',
  title: 'Proposta de teste',
  objective: 'Objetivo persistido',
  currency: 'BRL',
  current_revision: 2,
  expected_updated_at: '2026-12-15T12:00:00.000Z',
  render_document_json: null,
  commercial_adjustment_json: { mode: 'fixed', value: '' },
  commercial_expenses_json: [],
  commercial_tax_json: { mode: 'none', value: '' },
  commercial_installments_json: { count: 1, valuesCents: [0] },
  issued_at: null,
  valid_until: null,
  owner_id: '6a4bf093-28ea-4e8c-a353-dfd143e460b8',
  created_at: '2026-12-15T11:00:00.000Z',
  created_by: null,
  updated_at: '2026-12-15T12:00:00.000Z',
  updated_by: null,
}

describe('Supabase Engineering repository (mocked)', () => {
  beforeEach(() => {
    mockState.tables = {}
    mockState.rpcResult = { data: proposalRow, error: null }
    mockState.rpcCalls = []
  })

  it('creates a draft through the existing RPC and returns its server identity/CAS timestamp', async () => {
    const saved = await supabaseEngineeringRepository.saveDraft({
      title: 'Proposta de teste',
      kind: 'objective',
      clientName: 'Cliente de teste',
      items: [],
      sections: [],
    })

    expect(mockState.rpcCalls).toHaveLength(1)
    expect(mockState.rpcCalls[0].name).toBe('save_engineering_proposal_draft')
    expect(mockState.rpcCalls[0].args).toMatchObject({
      p_proposal_id: null,
      p_expected_updated_at: null,
      p_payload: { title: 'Proposta de teste', proposal_kind: 'objective' },
    })
    expect(saved.id).toBe(proposalRow.id)
    expect(saved.expectedUpdatedAt).toBe(proposalRow.expected_updated_at)
    expect(saved.revision).toBe(2)
  })

  it('loads header and ordered child records for edit rehydration', async () => {
    mockState.tables.engineering_proposals = proposalRow
    mockState.tables.engineering_proposal_items = [{
      id: 'item-row-1',
      proposal_id: proposalRow.id,
      sort_order: 0,
      service_id: null,
      description_snapshot: 'Serviço persistido',
      category_snapshot: null,
      pricing_mode: 'fixed',
      quantity: '1',
      unit_label: 'projeto',
      unit_price: '125.50',
      global_price: '0.00',
      implementation_price: '0.00',
      recurring_price: '0.00',
      recurring_period: 0,
      extra_employee_price: '0.00',
      franchise_employees: 0,
      estimated_employees: 0,
      discount_amount: '0.00',
      included_flag: false,
      internal_note: null,
      commercial_note: 'Comercial',
      created_at: proposalRow.created_at,
      created_by: null,
      updated_at: proposalRow.updated_at,
      updated_by: null,
    }]
    mockState.tables.engineering_proposal_sections = [{
      id: 'section-row-1',
      proposal_id: proposalRow.id,
      section_key: 'objective',
      title: 'Objetivo',
      content_json: { content: 'Texto salvo', required: true },
      sort_order: 0,
      visibility: true,
      source_template_version_id: null,
      created_at: proposalRow.created_at,
      created_by: null,
      updated_at: proposalRow.updated_at,
      updated_by: null,
    }]

    const loaded = await supabaseEngineeringRepository.getProposal(proposalRow.id)

    expect(loaded?.draft).toMatchObject({
      id: proposalRow.id,
      expectedUpdatedAt: proposalRow.expected_updated_at,
      title: proposalRow.title,
      clientName: proposalRow.client_name_snapshot,
      items: [{ description: 'Serviço persistido', unitPriceCents: 12550, commercialNote: 'Comercial' }],
      sections: [{ key: 'objective', title: 'Objetivo', content: 'Texto salvo', required: true, visible: true }],
    })
  })

  it('sends expected_updated_at on edits and translates CAS conflicts', async () => {
    mockState.rpcResult = { data: null, error: { code: '40001', message: 'stale proposal' } }
    await expect(supabaseEngineeringRepository.saveDraft({
      id: proposalRow.id,
      expectedUpdatedAt: proposalRow.expected_updated_at,
      title: 'Proposta atualizada',
      kind: 'objective',
    })).rejects.toThrow('A proposta foi alterada em outra tela')

    expect(mockState.rpcCalls[0].args).toMatchObject({
      p_proposal_id: proposalRow.id,
      p_expected_updated_at: proposalRow.expected_updated_at,
    })
  })

  it('does not turn query failures into empty successful results', async () => {
    const { friendly } = await import('./supabase-repository')
    expect(friendly({ message: 'permission denied', code: '42501' }, 'carregar propostas').message)
      .toBe('Você não tem permissão para executar esta operação nesta proposta.')
    expect(friendly({ message: 'Failed to fetch' }, 'carregar propostas').message)
      .toBe('Falha de conexão. Verifique sua rede e tente novamente.')
  })

  it('uses the existing duplicate RPC and returns only the backend identity', async () => {
    mockState.rpcResult = { data: { ...proposalRow, id: 'copy-id', title: 'Cópia — Proposta de teste' }, error: null }
    const copy = await supabaseEngineeringRepository.duplicate(proposalRow.id)
    expect(mockState.rpcCalls).toEqual([{ name: 'duplicate_engineering_proposal', args: { p_proposal_id: proposalRow.id } }])
    expect(copy).toMatchObject({ id: 'copy-id', number: 'RASCUNHO', status: 'draft' })
  })

  it('issues with CAS and delegates official numbering to the publish RPC', async () => {
    mockState.rpcResult = { data: { ...proposalRow, proposal_number: 'ENG-2026-00008', status: 'issued', current_revision: 3 }, error: null }
    const issued = await supabaseEngineeringRepository.publish(proposalRow.id, proposalRow.expected_updated_at, 'Emissão teste')
    expect(mockState.rpcCalls).toEqual([{
      name: 'publish_engineering_proposal_revision',
      args: { p_proposal_id: proposalRow.id, p_expected_updated_at: proposalRow.expected_updated_at, p_reason: 'Emissão teste' },
    }])
    expect(issued).toMatchObject({ number: 'ENG-2026-00008', status: 'issued', revision: 3 })
  })

  it('preserves backend rejection and permission errors for lifecycle operations', async () => {
    mockState.rpcResult = { data: null, error: { code: '22023', message: 'Resumo financeiro diverge do cálculo server-side.' } }
    await expect(supabaseEngineeringRepository.publish(proposalRow.id, proposalRow.expected_updated_at, 'Emissão'))
      .rejects.toThrow('Resumo financeiro diverge do cálculo server-side.')

    mockState.rpcResult = { data: null, error: { code: '42501', message: 'Somente rascunho do usuario pode ser cancelado.' } }
    await expect(supabaseEngineeringRepository.cancelDraft(proposalRow.id, 'Motivo válido'))
      .rejects.toThrow('Você não tem permissão')
  })

  it('calls revision and cancellation RPCs with explicit reasons', async () => {
    await supabaseEngineeringRepository.revise(proposalRow.id, 'Corrigir escopo')
    await supabaseEngineeringRepository.cancelDraft(proposalRow.id, 'Solicitação do cliente')
    expect(mockState.rpcCalls).toEqual([
      { name: 'revise_engineering_proposal', args: { p_proposal_id: proposalRow.id, p_reason: 'Corrigir escopo' } },
      { name: 'cancel_engineering_proposal_draft', args: { p_proposal_id: proposalRow.id, p_reason: 'Solicitação do cliente' } },
    ])
  })

  it('loads historical revisions with official number from the frozen snapshot', async () => {
    mockState.tables.engineering_proposal_revisions = [{
      id: 'revision-8',
      proposal_id: proposalRow.id,
      revision_number: 8,
      reason: 'Emissão inicial',
      status: 'issued',
      snapshot_json: { proposal: { proposal_number: 'ENG-2026-00008' }, render_document: { title: 'Congelado' } },
      snapshot_hash: 'sha256-value',
      created_by: proposalRow.owner_id,
      created_at: '2026-12-15T12:00:00.000Z',
      published_at: '2026-12-15T12:01:00.000Z',
      pdf_asset_path: null,
      pdf_hash: null,
    }]
    const revisions = await supabaseEngineeringRepository.listRevisions(proposalRow.id)
    expect(revisions[0]).toMatchObject({
      revision: 8,
      proposalNumber: 'ENG-2026-00008',
      publishedAt: '2026-12-15T12:01:00.000Z',
      snapshot: { render_document: { title: 'Congelado' } },
    })
  })

  it('loads typed categories and only selectable active services in active categories', async () => {
    mockState.tables.engineering_service_categories = [
      { id: 'category-active', code: 'active', name: 'Ativa', description: null, active: true, sort_order: 0, revision: 2 },
      { id: 'category-inactive', code: 'inactive', name: 'Inativa', description: null, active: false, sort_order: 1, revision: 3 },
    ]
    mockState.tables.engineering_services = [
      { id: 'service-active', category_id: 'category-active', code: 'ACTIVE', name: 'Ativo', short_description: null, technical_description: null, default_unit: 'mês', default_pricing_mode: 'fixed', active: true, sort_order: 0, revision: 1 },
      { id: 'service-disabled', category_id: 'category-active', code: 'DISABLED', name: 'Inativo', short_description: null, technical_description: null, default_unit: 'turma', default_pricing_mode: 'per_group', active: false, sort_order: 1, revision: 1 },
      { id: 'service-orphaned', category_id: 'category-inactive', code: 'ORPHANED', name: 'Categoria inativa', short_description: null, technical_description: null, default_unit: 'projeto', default_pricing_mode: 'implementation_recurring', active: true, sort_order: 2, revision: 1 },
    ]

    const categories = await supabaseEngineeringRepository.listCategories()
    const selectable = await supabaseEngineeringRepository.listServices()
    const all = await supabaseEngineeringRepository.listServices({ includeInactive: true })

    expect(categories).toMatchObject([{ id: 'category-active', code: 'active', revision: 2 }])
    expect(selectable).toMatchObject([{ id: 'service-active', categoryId: 'category-active', defaultPricingMode: 'fixed' }])
    expect(all).toHaveLength(3)
    expect(all[2]).toMatchObject({ id: 'service-orphaned', defaultPricingMode: 'implementation_recurring' })
  })

  it('calls the administrative RPCs with typed fields and CAS tokens', async () => {
    mockState.rpcResult = {
      data: { id: 'category-id', code: 'category', name: 'Categoria', description: null, active: true, sort_order: 4, revision: 1 },
      error: null,
    }
    await supabaseEngineeringRepository.saveCategory({
      categoryId: null, expectedRevision: null, code: 'category', name: 'Categoria', description: null, sortOrder: 4,
    })
    await supabaseEngineeringRepository.setCategoryActive('category-id', false, 1)
    mockState.rpcResult = {
      data: { id: 'service-id', category_id: 'category-id', code: 'SERVICE', name: 'Serviço', short_description: null, technical_description: null, default_unit: 'mês', default_pricing_mode: 'implementation_recurring', active: true, sort_order: 2, revision: 1 },
      error: null,
    }
    await supabaseEngineeringRepository.saveService({
      serviceId: null, expectedRevision: null, categoryId: 'category-id', code: 'SERVICE', name: 'Serviço',
      shortDescription: null, technicalDescription: null, defaultUnit: 'mês',
      defaultPricingMode: 'implementation_recurring', sortOrder: 2,
    })
    await supabaseEngineeringRepository.setServiceActive('service-id', false, 1)

    expect(mockState.rpcCalls).toEqual([
      { name: 'engineering_catalog_save_category', args: { p_category_id: null, p_expected_revision: null, p_code: 'category', p_name: 'Categoria', p_description: null, p_sort_order: 4 } },
      { name: 'engineering_catalog_set_category_active', args: { p_category_id: 'category-id', p_active: false, p_expected_revision: 1 } },
      { name: 'engineering_catalog_save_service', args: { p_service_id: null, p_expected_revision: null, p_category_id: 'category-id', p_code: 'SERVICE', p_name: 'Serviço', p_short_description: null, p_technical_description: null, p_default_unit: 'mês', p_default_pricing_mode: 'implementation_recurring', p_sort_order: 2 } },
      { name: 'engineering_catalog_set_service_active', args: { p_service_id: 'service-id', p_active: false, p_expected_revision: 1 } },
    ])
  })

  it('translates catalog CAS, authorization and category-state failures', async () => {
    mockState.rpcResult = { data: null, error: { code: '40001', message: 'engineering_catalog_revision_conflict' } }
    await expect(supabaseEngineeringRepository.setServiceActive('service-id', false, 1))
      .rejects.toThrow('O catálogo foi alterado em outra tela')
    mockState.rpcResult = { data: null, error: { code: '42501', message: 'permission denied' } }
    await expect(supabaseEngineeringRepository.setServiceActive('service-id', false, 1))
      .rejects.toThrow('Apenas Admin')
    mockState.rpcResult = { data: null, error: { code: 'P0001', message: 'engineering_category_has_active_services' } }
    await expect(supabaseEngineeringRepository.setCategoryActive('category-id', false, 1))
      .rejects.toThrow('Desative os serviços ativos')
  })
})
