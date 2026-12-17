import type { ProposalKind } from '@/features/engineering-quotes/types'
import type { QuoteItemDraft } from '@/features/engineering-quotes/pricing/types'
import { templateForKind } from './templates'
import { sanitizeTechnicalFields, sanitizeTechnicalText } from './sanitize'
import type { TechnicalDraft, TechnicalSection, TechnicalValidation } from './types'

export function createTechnicalDraft(kind: ProposalKind): TechnicalDraft {
  const template = templateForKind(kind)
  return {
    kind,
    templateId: template.id,
    templateVersion: template.version,
    sections: template.sections.map((section, index) => ({
      id: `${template.id}-${section.key}-${index}`,
      ...section,
      visible: true,
    })),
    fields: Object.fromEntries(template.fields.map((field) => [field.key, ''])),
  }
}

export function updateSection(draft: TechnicalDraft, id: string, patch: Partial<Pick<TechnicalSection, 'title' | 'content' | 'visible'>>): TechnicalDraft {
  return {
    ...draft,
    sections: draft.sections.map((section) => section.id === id
      ? { ...section, ...patch, title: patch.title === undefined ? section.title : sanitizeTechnicalText(patch.title), content: patch.content === undefined ? section.content : sanitizeTechnicalText(patch.content) }
      : section),
  }
}

export function removeSection(draft: TechnicalDraft, id: string): TechnicalDraft {
  const section = draft.sections.find((candidate) => candidate.id === id)
  if (!section || section.required) return draft
  return { ...draft, sections: draft.sections.filter((candidate) => candidate.id !== id) }
}

export function reorderSection(draft: TechnicalDraft, id: string, direction: -1 | 1): TechnicalDraft {
  const index = draft.sections.findIndex((section) => section.id === id)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= draft.sections.length) return draft
  const sections = [...draft.sections]
  const [section] = sections.splice(index, 1)
  sections.splice(nextIndex, 0, section)
  return { ...draft, sections }
}

export function resetSection(draft: TechnicalDraft, id: string): TechnicalDraft {
  const template = templateForKind(draft.kind)
  const section = draft.sections.find((candidate) => candidate.id === id)
  if (!section) return draft
  const source = template.sections.find((candidate) => candidate.key === section.key)
  if (!source) return draft
  return updateSection(draft, id, { title: source.title, content: source.content })
}

export function setTechnicalField(draft: TechnicalDraft, key: string, value: string): TechnicalDraft {
  return { ...draft, fields: sanitizeTechnicalFields({ ...draft.fields, [key]: value }) }
}

export function addCustomSection(draft: TechnicalDraft, title: string, content: string): TechnicalDraft {
  const safeTitle = sanitizeTechnicalText(title).trim()
  if (!safeTitle) return draft
  return {
    ...draft,
    sections: [...draft.sections, {
      id: `${draft.templateId}-custom-${Date.now()}`,
      key: `custom-${Date.now()}`,
      title: safeTitle,
      content: sanitizeTechnicalText(content),
      required: false,
      visible: true,
    }],
  }
}

export function validateTechnicalIntegration(draft: TechnicalDraft, items: QuoteItemDraft[], kind: ProposalKind): TechnicalValidation {
  const errors: string[] = []
  const warnings: string[] = []
  const visibleSections = draft.sections.filter((section) => section.visible)
  for (const section of draft.sections.filter((candidate) => candidate.required)) {
    if (!section.visible) errors.push(`A seção essencial "${section.title}" não pode ser ocultada.`)
  }
  if (items.length === 0) errors.push('Adicione ao menos um serviço antes de revisar a proposta.')
  if (!visibleSections.some((section) => section.key === 'investment')) warnings.push('O quadro comercial será exibido pelo motor de precificação na prévia.')
  if (kind === 'training') {
    const participants = draft.fields.participants?.trim()
    const groups = draft.fields.groups?.trim()
    if (participants && !/^\d+$/.test(participants)) errors.push('Participantes deve ser um número inteiro.')
    if (groups && !/^\d+$/.test(groups)) errors.push('Turmas deve ser um número inteiro.')
    const financialParticipant = items.find((item) => item.mode === 'per_participant')
    if (participants && financialParticipant && participants !== financialParticipant.participants) warnings.push('Participantes do conteúdo técnico divergem do dimensionamento comercial.')
    const financialGroups = items.find((item) => item.mode === 'per_group')
    if (groups && financialGroups && groups !== financialGroups.groups) warnings.push('Turmas do conteúdo técnico divergem do dimensionamento comercial.')
  }
  if (kind === 'recurring' && !draft.fields.periodicity?.trim()) warnings.push('Periodicidade da consultoria ainda não foi configurada.')
  return { errors, warnings }
}
