import { engineeringProposals, engineeringServices, serviceCategories } from '@/features/engineering-quotes/fixtures'
import type { EngineeringProposalRecord, EngineeringProposalDraftInput, EngineeringRepository, EngineeringRevision } from './types'
import type { EngineeringCatalogCategory, EngineeringService } from '../types'
import type { SaveEngineeringCategoryInput, SaveEngineeringServiceInput } from './types'

const records = new Map<string, EngineeringProposalRecord>(engineeringProposals.map((proposal) => [proposal.id, {
  ...proposal,
  clientId: null,
  expectedUpdatedAt: new Date().toISOString(),
  revision: 0,
}]))
const revisions = new Map<string, EngineeringRevision[]>()
const categories = new Map<string, EngineeringCatalogCategory>(serviceCategories.map((category) => [category.id, {
  id: category.id,
  code: category.id,
  name: category.name,
  description: category.description,
  active: true,
  sortOrder: serviceCategories.indexOf(category),
  revision: 1,
}]))
const services = new Map<string, EngineeringService>(engineeringServices.map((service) => [service.id, { ...service }]))

function timestampAfter(value: string): string {
  return new Date(Math.max(Date.now(), Date.parse(value) + 1)).toISOString()
}

export const localEngineeringRepository: EngineeringRepository = {
  async listProposals(filters) {
    const term = filters?.search?.trim().toLocaleLowerCase('pt-BR') ?? ''
    return [...records.values()].filter((proposal) => (!term || `${proposal.number} ${proposal.client} ${proposal.title}`.toLocaleLowerCase('pt-BR').includes(term)) && (!filters?.status || filters.status === 'all' || proposal.status === filters.status))
  },
  async getProposal(id) {
    return records.get(id) ?? null
  },
  async saveDraft(input: EngineeringProposalDraftInput) {
    const current = input.id ? records.get(input.id) : undefined
    if (input.id && !current) throw new Error('Rascunho inexistente, bloqueado ou desatualizado.')
    if (current && !input.expectedUpdatedAt) throw new Error('A proposta foi alterada em outra tela. Recarregue antes de salvar.')
    if (current && input.expectedUpdatedAt !== current.expectedUpdatedAt) throw new Error('A proposta foi alterada em outra tela. Recarregue antes de salvar.')
    const currentTimestamp = current ? Date.parse(current.expectedUpdatedAt) : 0
    const now = new Date(Math.max(Date.now(), currentTimestamp + 1)).toISOString()
    const saved: EngineeringProposalRecord = {
      id: current?.id ?? `demo-${crypto.randomUUID()}`,
      number: current?.number ?? 'RASCUNHO',
      client: input.clientName ?? current?.client ?? 'Cliente demonstrativo',
      category: current?.category ?? 'Serviços SST',
      title: input.title.trim(),
      kind: input.kind,
      status: 'draft',
      valueCents: input.renderDocument?.commercial.totalCents ?? current?.valueCents ?? 0,
      draft: {
        ...structuredClone(input),
        items: structuredClone(input.items ?? []),
        sections: structuredClone(input.sections ?? []),
        renderDocument: structuredClone(input.renderDocument ?? null),
      },
      updatedAt: now,
      owner: current?.owner ?? 'Usuário demonstrativo',
      clientId: input.clientId ?? current?.clientId ?? null,
      expectedUpdatedAt: now,
      revision: (current?.revision ?? 0) + 1,
    }
    records.set(saved.id, saved)
    return saved
  },
  async publish(id, _expectedUpdatedAt, reason) {
    const current = records.get(id)
    if (!current || current.status !== 'draft') throw new Error('Somente rascunhos podem ser emitidos.')
    const updatedAt = timestampAfter(current.expectedUpdatedAt)
    const number = current.number === 'RASCUNHO'
      ? current.draft?.renderDocument?.proposalNumber ?? `ENG-DEMO-${String(records.size).padStart(3, '0')}`
      : current.number
    const document = structuredClone(current.draft?.renderDocument ?? null)
    if (document) {
      document.proposalNumber = number
      document.revisionNumber = current.revision + 1
      document.demonstrative = false
    }
    const saved = { ...current, status: 'issued' as const, number, updatedAt, expectedUpdatedAt: updatedAt, revision: current.revision + 1,
      draft: current.draft ? { ...current.draft, renderDocument: document } : undefined }
    records.set(id, saved)
    const history = revisions.get(id) ?? []
    history.unshift({
      id: `demo-revision-${id}-${saved.revision}`,
      proposalId: id,
      revision: saved.revision,
      reason,
      status: 'issued',
      snapshot: { proposal: { proposal_number: number, current_revision: saved.revision }, render_document: structuredClone(document) },
      snapshotHash: 'demo',
      createdAt: updatedAt,
      publishedAt: updatedAt,
      proposalNumber: number,
    })
    revisions.set(id, history)
    return saved
  },
  async revise(id, _reason) {
    const current = records.get(id)
    if (!current || !['issued', 'approved', 'rejected'].includes(current.status)) throw new Error('Somente propostas emitidas podem ser revisadas.')
    const updatedAt = timestampAfter(current.expectedUpdatedAt)
    const saved = { ...current, status: 'draft' as const, number: 'RASCUNHO', updatedAt, expectedUpdatedAt: updatedAt, revision: current.revision + 1 }
    records.set(id, saved)
    return saved
  },
  async cancelDraft(id, _reason) {
    const current = records.get(id)
    if (!current || current.status !== 'draft') throw new Error('Somente rascunhos podem ser cancelados.')
    const updatedAt = timestampAfter(current.expectedUpdatedAt)
    const saved = { ...current, status: 'cancelled' as const, updatedAt, expectedUpdatedAt: updatedAt, revision: current.revision + 1 }
    records.set(id, saved)
    return saved
  },
  async duplicate(id) {
    const source = records.get(id)
    if (!source) throw new Error('Proposta não encontrada.')
    const title = `Cópia — ${source.title}`.slice(0, 240)
    const draft = structuredClone(source.draft)
    if (draft?.renderDocument) {
      delete draft.renderDocument.proposalNumber
      delete draft.renderDocument.revisionNumber
      draft.renderDocument.title = title
      draft.renderDocument.demonstrative = true
    }
    return this.saveDraft({
      title, kind: source.kind, clientName: source.client, clientId: source.clientId,
      objective: draft?.objective, items: draft?.items, sections: draft?.sections, renderDocument: draft?.renderDocument ?? undefined,
    })
  },
  async listRevisions(id): Promise<EngineeringRevision[]> {
    const published = revisions.get(id)
    if (published?.length) return structuredClone(published)
    const proposal = records.get(id)
    if (!proposal) return []
    return [{
      id: `demo-draft-revision-${id}`,
      proposalId: id,
      revision: proposal.revision,
      reason: 'Rascunho demonstrativo',
      status: proposal.status,
      snapshot: proposal.draft?.renderDocument
        ? { proposal: { proposal_number: proposal.number, current_revision: proposal.revision }, render_document: structuredClone(proposal.draft.renderDocument) }
        : structuredClone(proposal),
      snapshotHash: 'demo',
      createdAt: proposal.updatedAt,
      publishedAt: null,
      proposalNumber: proposal.number === 'RASCUNHO' ? null : proposal.number,
    }]
  },
  async getRevision(id, revisionNumber) {
    const revisions = await this.listRevisions(id)
    return revisions.find((revision) => revision.revision === revisionNumber) ?? null
  },
  async listCategories(options) {
    return [...categories.values()]
      .filter((category) => options?.includeInactive || category.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map((category) => ({ ...category }))
  },
  async listServices(options) {
    return [...services.values()]
      .filter((service) => {
        const category = categories.get(service.categoryId)
        return options?.includeInactive || (service.active && category?.active === true)
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map((service) => ({ ...service, suggestedDeliverables: [...service.suggestedDeliverables] }))
  },
  async saveCategory(input: SaveEngineeringCategoryInput) {
    const current = input.categoryId ? categories.get(input.categoryId) : undefined
    if (input.categoryId && !current) throw new Error('Categoria não encontrada. Recarregue os dados.')
    if (current && current.revision !== input.expectedRevision) throw new Error('O catálogo foi alterado em outra tela. Recarregue os dados antes de salvar novamente.')
    if (!current && input.expectedRevision !== null) throw new Error('Revisão inválida para criação.')
    if (!/^[a-z0-9][a-z0-9_-]{1,79}$/.test(input.code) || input.name.trim().length < 2 || input.name.trim().length > 160 || input.sortOrder < 0) {
      throw new Error('Confira código, nome e ordem da categoria.')
    }
    if ([...categories.values()].some((category) => category.code === input.code && category.id !== current?.id)) throw new Error('Já existe uma categoria com esse código.')
    const saved: EngineeringCatalogCategory = {
      id: current?.id ?? crypto.randomUUID(),
      code: input.code,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      active: current?.active ?? true,
      sortOrder: input.sortOrder,
      revision: (current?.revision ?? 0) + 1,
    }
    categories.set(saved.id, saved)
    return { ...saved }
  },
  async setCategoryActive(id, active, expectedRevision) {
    const current = categories.get(id)
    if (!current) throw new Error('Categoria não encontrada. Recarregue os dados.')
    if (current.revision !== expectedRevision) throw new Error('O catálogo foi alterado em outra tela. Recarregue os dados antes de salvar novamente.')
    if (!active && [...services.values()].some((service) => service.categoryId === id && service.active)) {
      throw new Error('Desative os serviços ativos desta categoria antes de desativá-la.')
    }
    const saved = { ...current, active, revision: current.revision + 1 }
    categories.set(id, saved)
    return { ...saved }
  },
  async saveService(input: SaveEngineeringServiceInput) {
    const current = input.serviceId ? services.get(input.serviceId) : undefined
    if (input.serviceId && !current) throw new Error('Serviço não encontrado. Recarregue os dados.')
    if (current && current.revision !== input.expectedRevision) throw new Error('O catálogo foi alterado em outra tela. Recarregue os dados antes de salvar novamente.')
    if (!current && input.expectedRevision !== null) throw new Error('Revisão inválida para criação.')
    const category = categories.get(input.categoryId)
    if (!category) throw new Error('Categoria do serviço não encontrada.')
    if (!category.active && (!current || current.active || current.categoryId !== input.categoryId)) {
      throw new Error('Serviços só podem ser associados ou ativados em categorias ativas.')
    }
    if (!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(input.code) || input.name.trim().length < 2 || input.name.trim().length > 160 || !input.defaultUnit.trim() || input.sortOrder < 0) {
      throw new Error('Confira código, nome, unidade e ordem do serviço.')
    }
    if ([...services.values()].some((service) => service.acronym === input.code && service.id !== current?.id)) throw new Error('Já existe um serviço com esse código.')
    const saved: EngineeringService = {
      id: current?.id ?? crypto.randomUUID(),
      categoryId: input.categoryId,
      name: input.name.trim(),
      acronym: input.code,
      commercialDescription: input.shortDescription?.trim() ?? '',
      billingUnit: input.defaultUnit.trim(),
      defaultPricingMode: input.defaultPricingMode,
      technicalScope: input.technicalDescription?.trim() ?? '',
      suggestedDeliverables: current?.suggestedDeliverables ?? [],
      active: current?.active ?? true,
      revision: (current?.revision ?? 0) + 1,
      sortOrder: input.sortOrder,
    }
    services.set(saved.id, saved)
    return { ...saved }
  },
  async setServiceActive(id, active, expectedRevision) {
    const current = services.get(id)
    if (!current) throw new Error('Serviço não encontrado. Recarregue os dados.')
    if (current.revision !== expectedRevision) throw new Error('O catálogo foi alterado em outra tela. Recarregue os dados antes de salvar novamente.')
    if (active && !categories.get(current.categoryId)?.active) throw new Error('Serviços só podem ser associados ou ativados em categorias ativas.')
    const saved = { ...current, active, revision: current.revision + 1 }
    services.set(id, saved)
    return { ...saved }
  },
}
