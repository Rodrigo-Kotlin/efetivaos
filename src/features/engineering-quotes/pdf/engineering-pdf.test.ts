import { describe, expect, it } from 'vitest'

import { createTechnicalDraft, updateSection } from '@/features/engineering-quotes/technical/editor'
import { buildEngineeringPdfDocument } from './document-model'
import { ENGINEERING_A4, ENGINEERING_LETTERHEAD_ASSET, engineeringPdfFileName, generateEngineeringPdf } from './engineering-pdf'
import type { QuoteItemDraft } from '@/features/engineering-quotes/pricing/types'

function item(id: string, description = 'LTCAT demonstrativo'): QuoteItemDraft {
  return {
    id,
    serviceId: 'svc-ltcat',
    description,
    mode: 'fixed',
    unitLabel: 'projeto',
    quantity: '1',
    unitPriceCents: 125000,
    participants: '1',
    participantPriceCents: 0,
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
}

function documentWith(items: QuoteItemDraft[], long = false) {
  const draft = createTechnicalDraft('detailed')
  const section = draft.sections.find((candidate) => candidate.key === 'technical-scope')!
  const content = long ? Array.from({ length: 160 }, (_, index) => `Parágrafo técnico sintético ${index + 1}, com informações de escopo, premissas e limites para validação de paginação.`).join('\n') : section.content
  const updated = updateSection(draft, section.id, { content })
  return buildEngineeringPdfDocument({
    kind: 'detailed',
    title: 'Proposta técnica demonstrativa',
    client: 'Cliente sintético Engenharia',
    clientUnit: 'Unidade Norte',
    technicalSections: updated.sections,
    structuredFields: [{ label: 'Agente avaliado', value: 'Ruído' }],
    templateId: updated.templateId,
    templateVersion: updated.templateVersion,
    items,
    adjustment: { mode: 'fixed', value: '' },
    expenses: [],
    tax: { mode: 'none', value: '' },
    installmentsCount: 2,
    conditions: { validity: '15 dias', payment: 'Conforme negociação', inclusions: 'Escopo descrito', logistics: 'Acesso pela contratante' },
  })
}

describe('engineering PDF renderer', () => {
  it('creates selectable A4 PDF content from the intermediate document model', () => {
    const document = documentWith([item('one')])
    const pdf = generateEngineeringPdf(document)
    expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(ENGINEERING_A4.width, 0)
    expect(pdf.internal.pageSize.getHeight()).toBeCloseTo(ENGINEERING_A4.height, 0)
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
    expect(pdf.output().startsWith('%PDF')).toBe(true)
    expect(engineeringPdfFileName(document)).toBe('ENGENHARIA-PREVIA-PROPOSTA-TECNICA-DEMONSTRATIVA.pdf')
    expect(ENGINEERING_LETTERHEAD_ASSET).toContain('data:image/webp')
    expect(generateEngineeringPdf(document, { background: 'neutral' }).output().startsWith('%PDF')).toBe(true)
  })

  it('paginates long technical text and long service tables', () => {
    const items = Array.from({ length: 65 }, (_, index) => item(`item-${index}`, `Avaliação ambiental sintética ${index + 1}`))
    const document = documentWith(items, true)
    const pdf = generateEngineeringPdf(document)
    expect(pdf.getNumberOfPages()).toBeGreaterThan(2)
  })

  it('keeps commercial values sourced from the ENG-02 calculation', () => {
    const document = documentWith([item('one')])
    expect(document.commercial.totalCents).toBe(125000)
    expect(document.services[0].netCents).toBe(125000)
    expect(document.commercial.installmentValuesCents).toEqual([62500, 62500])
  })

  it('sanitizes special text before it reaches the PDF model', () => {
    const draft = createTechnicalDraft('objective')
    const document = buildEngineeringPdfDocument({
      kind: 'objective',
      title: '<script>Proposta</script>',
      client: 'Cliente & Unidade',
      technicalSections: draft.sections,
      structuredFields: [{ label: '<b>Campo</b>', value: '<img src=x>Seguro' }],
      templateId: draft.templateId,
      templateVersion: draft.templateVersion,
      items: [item('one')],
      adjustment: { mode: 'fixed', value: '' },
      expenses: [],
      tax: { mode: 'none', value: '' },
      installmentsCount: 1,
    })
    expect(document.title).toBe('Proposta')
    expect(document.structuredFields[0]).toEqual({ label: 'Campo', value: 'Seguro' })
  })

  it('omits template implementation metadata and untouched starter copy from commercial PDFs', () => {
    const draft = createTechnicalDraft('objective')
    const document = buildEngineeringPdfDocument({
      kind: 'objective',
      title: 'Proposta real',
      client: '',
      technicalSections: draft.sections,
      structuredFields: [],
      templateId: draft.templateId,
      templateVersion: draft.templateVersion,
      items: [item('one')],
      adjustment: { mode: 'fixed', value: '' },
      expenses: [],
      tax: { mode: 'none', value: '' },
      installmentsCount: 1,
    })
    const pdf = generateEngineeringPdf(document, { background: 'neutral' })
    expect(document.client).toBe('')
    expect(document.sections).toHaveLength(0)
    expect(document.sections.some((section) => section.content.includes('Descreva o objetivo'))).toBe(false)
    expect(document.services[0].description).toBe('LTCAT demonstrativo')
    expect(pdf.getNumberOfPages()).toBe(1)
  })
})
