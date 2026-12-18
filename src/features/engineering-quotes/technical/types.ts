import type { ProposalKind } from '@/features/engineering-quotes/types'

export type TechnicalSection = {
  id: string
  key: string
  title: string
  content: string
  required: boolean
  visible: boolean
  sourceBlockId?: string
}

export type StructuredField = {
  key: string
  label: string
  description: string
  placeholder: string
  type?: 'text' | 'number'
}

export type TechnicalTemplate = {
  id: string
  version: number
  kind: ProposalKind
  label: string
  description: string
  sections: Array<{
    key: string
    title: string
    content: string
    required: boolean
  }>
  fields: StructuredField[]
}

export type TechnicalDraft = {
  kind: ProposalKind
  templateId: string
  templateVersion: number
  sections: TechnicalSection[]
  fields: Record<string, string>
}

export type TechnicalBlock = {
  id: string
  label: string
  category: string
  commercialDescription: string
  objective: string
  scope: string
  methodology: string
  deliverables: string
  premises: string
  exclusions: string
}

export type TechnicalValidation = {
  errors: string[]
  warnings: string[]
}
