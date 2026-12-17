import { describe, expect, it } from 'vitest'

import { createTechnicalDraft, addCustomSection, removeSection, reorderSection, resetSection, setTechnicalField, updateSection, validateTechnicalIntegration } from './editor'
import { sanitizeTechnicalText } from './sanitize'
import { engineeringTemplates, templateForKind } from './templates'
import type { QuoteItemDraft } from '@/features/engineering-quotes/pricing/types'

describe('engineering technical templates and editor', () => {
  it('exposes four stable versioned template families with their required sections', () => {
    expect(engineeringTemplates).toHaveLength(4)
    expect(engineeringTemplates.map((template) => template.id)).toEqual([
      'template-objective',
      'template-detailed',
      'template-training',
      'template-recurring',
    ])
    expect(templateForKind('training').sections.map((section) => section.title)).toContain('Conteúdo programático')
    expect(templateForKind('recurring').sections.map((section) => section.title)).toContain('Mensalidade')
    expect(templateForKind('detailed').fields.map((field) => field.key)).toContain('evaluatedAgent')
  })

  it('adds, personalizes, reorders, hides and restores optional sections', () => {
    let draft = createTechnicalDraft('objective')
    const optional = draft.sections.find((section) => !section.required)
    expect(optional).toBeDefined()
    draft = updateSection(draft, optional!.id, { title: 'Encerramento customizado', content: 'Texto específico da proposta.' })
    expect(draft.sections.find((section) => section.id === optional!.id)?.content).toBe('Texto específico da proposta.')
    draft = updateSection(draft, optional!.id, { visible: false })
    expect(draft.sections.find((section) => section.id === optional!.id)?.visible).toBe(false)
    draft = updateSection(draft, optional!.id, { visible: true })
    draft = reorderSection(draft, optional!.id, -1)
    draft = resetSection(draft, optional!.id)
    expect(draft.sections.find((section) => section.id === optional!.id)).toMatchObject({ title: 'Encerramento', content: 'Registre observações finais sem afirmar validade jurídica ou assinatura.' })
    expect(removeSection(draft, draft.sections.find((section) => section.required)!.id).sections).toHaveLength(draft.sections.length)
    expect(addCustomSection(draft, 'Nova seção', 'Texto livre').sections).toHaveLength(draft.sections.length + 1)
  })

  it('keeps structured fields separate and validates applicable training dimensions', () => {
    let draft = createTechnicalDraft('training')
    draft = setTechnicalField(draft, 'participants', '20')
    draft = setTechnicalField(draft, 'groups', '2')
    expect(draft.fields).toMatchObject({ participants: '20', groups: '2' })
    const valid = validateTechnicalIntegration(draft, [], 'training')
    expect(valid.errors).toContain('Adicione ao menos um serviço antes de revisar a proposta.')
    expect(valid.errors).not.toContain('Participantes deve ser um número inteiro.')
    const invalid = validateTechnicalIntegration(setTechnicalField(draft, 'groups', '2.5'), [], 'training')
    expect(invalid.errors).toContain('Turmas deve ser um número inteiro.')
  })

  it('detects quantity divergence without changing commercial item data', () => {
    let draft = createTechnicalDraft('training')
    draft = setTechnicalField(draft, 'participants', '20')
    const item: QuoteItemDraft = {
      id: 'training-item',
      serviceId: 'svc-brigada',
      description: 'Treinamento sintético',
      mode: 'per_participant',
      unitLabel: 'participante',
      quantity: '1',
      unitPriceCents: 0,
      participants: '15',
      participantPriceCents: 1000,
      groups: '1',
      groupPriceCents: 0,
      globalPriceCents: 0,
      implementationCents: 0,
      monthlyCents: 0,
      months: '1',
      franchiseEmployees: '0',
      estimatedEmployees: '0',
      extraEmployeeCents: 0,
      discountCents: 0,
    }
    const result = validateTechnicalIntegration(draft, [item], 'training')
    expect(result.warnings).toContain('Participantes do conteúdo técnico divergem do dimensionamento comercial.')
    expect(item.participants).toBe('15')
  })

  it('sanitizes markup and executable control characters as plain text', () => {
    expect(sanitizeTechnicalText('<script>alert(1)</script> Escopo\u0000 seguro')).toBe('alert(1) Escopo seguro')
    const draft = updateSection(createTechnicalDraft('objective'), createTechnicalDraft('objective').sections[0].id, { content: '<b>texto</b>' })
    expect(draft.sections[0].content).toBe('texto')
  })
})
