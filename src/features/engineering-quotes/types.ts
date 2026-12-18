export type ProposalStatus = 'draft' | 'issued' | 'negotiation' | 'approved' | 'rejected' | 'cancelled'

export type ProposalKind = 'objective' | 'detailed' | 'training' | 'recurring'
export type PricingMode =
  | 'fixed'
  | 'quantity_unit'
  | 'per_participant'
  | 'per_group'
  | 'project_global'
  | 'implementation_recurring'

export type EngineeringProposal = {
  id: string
  number: string
  client: string
  category: string
  title: string
  kind: ProposalKind
  status: ProposalStatus
  valueCents: number
  updatedAt: string
  owner: string
}

export type ServiceCategory = {
  id: string
  name: string
  description: string
  examples: string[]
  icon: string
}

export type EngineeringService = {
  id: string
  categoryId: string
  name: string
  acronym: string
  commercialDescription: string
  billingUnit: string
  defaultPricingMode: PricingMode
  technicalScope: string
  suggestedDeliverables: string[]
  active: boolean
  revision: number
  sortOrder: number
}

export type EngineeringCatalogCategory = {
  id: string
  code: string
  name: string
  description: string | null
  active: boolean
  sortOrder: number
  revision: number
}

export const proposalKindLabels: Record<ProposalKind, string> = {
  objective: 'Proposta objetiva',
  detailed: 'Proposta técnica detalhada',
  training: 'Treinamento',
  recurring: 'Consultoria recorrente',
}

export const proposalStatusLabels: Record<ProposalStatus, string> = {
  draft: 'Rascunho',
  issued: 'Emitida',
  negotiation: 'Em negociação',
  approved: 'Aprovada',
  rejected: 'Recusada',
  cancelled: 'Cancelada',
}
