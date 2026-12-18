import type { EngineeringCatalogCategory, EngineeringService, EngineeringProposal, ProposalKind, ProposalStatus } from '@/features/engineering-quotes/types'
import type { PricingMode } from '@/features/engineering-quotes/types'
import type { QuoteItemDraft } from '@/features/engineering-quotes/pricing/types'
import type { TechnicalSection } from '@/features/engineering-quotes/technical/types'
import type { EngineeringPdfDocument } from '@/features/engineering-quotes/pdf/types'

export type EngineeringProposalEditorDraft = Omit<EngineeringProposalDraftInput, 'items' | 'sections' | 'renderDocument'> & {
  items: QuoteItemDraft[]
  sections: TechnicalSection[]
  renderDocument: EngineeringPdfDocument | null
}

export type EngineeringProposalRecord = EngineeringProposal & {
  clientId: string | null
  expectedUpdatedAt: string
  revision: number
  draft?: EngineeringProposalEditorDraft
}

export type EngineeringProposalDraftInput = {
  id?: string
  expectedUpdatedAt?: string | null
  title: string
  objective?: string
  kind: ProposalKind
  clientId?: string | null
  clientName?: string
  items?: QuoteItemDraft[]
  sections?: TechnicalSection[]
  renderDocument?: EngineeringPdfDocument
}

export type EngineeringRevision = {
  id: string
  proposalId: string
  revision: number
  reason: string
  status: ProposalStatus
  snapshot: unknown
  snapshotHash: string
  createdAt: string
  publishedAt: string | null
  proposalNumber: string | null
}

export type SaveEngineeringCategoryInput = {
  categoryId: string | null
  expectedRevision: number | null
  code: string
  name: string
  description: string | null
  sortOrder: number
}

export type SaveEngineeringServiceInput = {
  serviceId: string | null
  expectedRevision: number | null
  categoryId: string
  code: string
  name: string
  shortDescription: string | null
  technicalDescription: string | null
  defaultUnit: string
  defaultPricingMode: PricingMode
  sortOrder: number
}

export type EngineeringRepository = {
  listProposals(filters?: { search?: string; status?: ProposalStatus | 'all' }): Promise<EngineeringProposalRecord[]>
  getProposal(id: string): Promise<EngineeringProposalRecord | null>
  saveDraft(input: EngineeringProposalDraftInput): Promise<EngineeringProposalRecord>
  publish(id: string, expectedUpdatedAt: string | null, reason: string): Promise<EngineeringProposalRecord>
  revise(id: string, reason: string): Promise<EngineeringProposalRecord>
  cancelDraft(id: string, reason: string): Promise<EngineeringProposalRecord>
  duplicate(id: string): Promise<EngineeringProposalRecord>
  listRevisions(id: string): Promise<EngineeringRevision[]>
  getRevision(id: string, revisionNumber: number): Promise<EngineeringRevision | null>
  listCategories(options?: { includeInactive?: boolean }): Promise<EngineeringCatalogCategory[]>
  listServices(options?: { includeInactive?: boolean }): Promise<EngineeringService[]>
  saveCategory(input: SaveEngineeringCategoryInput): Promise<EngineeringCatalogCategory>
  setCategoryActive(id: string, active: boolean, expectedRevision: number): Promise<EngineeringCatalogCategory>
  saveService(input: SaveEngineeringServiceInput): Promise<EngineeringService>
  setServiceActive(id: string, active: boolean, expectedRevision: number): Promise<EngineeringService>
}
