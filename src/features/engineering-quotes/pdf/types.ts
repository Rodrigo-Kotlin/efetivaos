import type { QuoteCalculation, QuoteItemDraft, ExpenseDraft, GeneralAdjustment, TaxInput } from '@/features/engineering-quotes/pricing/types'
import type { ProposalKind } from '@/features/engineering-quotes/types'
import type { TechnicalSection } from '@/features/engineering-quotes/technical/types'

export type EngineeringPdfCondition = {
  validity: string
  payment: string
  inclusions: string
  logistics: string
}

export type EngineeringPdfResponsibility = {
  name: string
  role: string
  registration?: string
}

export type EngineeringPdfDocument = {
  kind: ProposalKind
  templateId: string
  templateVersion: number
  title: string
  client: string
  clientUnit: string
  demonstrative: boolean
  proposalNumber?: string
  revisionNumber?: number
  sections: TechnicalSection[]
  structuredFields: Array<{ label: string; value: string }>
  services: Array<{
    id: string
    description: string
    unit: string
    mode: string
    netCents: number
  }>
  commercial: QuoteCalculation
  conditions: EngineeringPdfCondition
  expenses: ExpenseDraft[]
  adjustment: GeneralAdjustment
  tax: TaxInput
  schedule: string
  premises: string
  responsibilities: EngineeringPdfResponsibility[]
  institution: {
    name: string
    contact: string
    letterheadAsset: null
  }
}

export type EngineeringPdfBuildInput = {
  kind: ProposalKind
  title: string
  client: string
  clientUnit?: string
  technicalSections: TechnicalSection[]
  structuredFields: Array<{ label: string; value: string }>
  templateId: string
  templateVersion: number
  items: QuoteItemDraft[]
  adjustment: GeneralAdjustment
  expenses: ExpenseDraft[]
  tax: TaxInput
  installmentsCount: number
  conditions?: Partial<EngineeringPdfCondition>
  schedule?: string
  premises?: string
  responsibilities?: EngineeringPdfResponsibility[]
  institution?: Partial<EngineeringPdfDocument['institution']>
  demonstrative?: boolean
  proposalNumber?: string
  revisionNumber?: number
}
