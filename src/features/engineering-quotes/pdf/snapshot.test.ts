import { describe, expect, it } from 'vitest'

import { createTechnicalDraft } from '@/features/engineering-quotes/technical/editor'
import { buildEngineeringPdfDocument } from './document-model'
import { documentFromEngineeringSnapshot, generateEngineeringPdfFromSnapshot } from './snapshot'
import { localEngineeringRepository as repo } from '../repository/local-repository'

describe('engineering PDF snapshots', () => {
  it('duplicates the demo draft independently without issued identifiers', async () => {
    const { draft, item, renderDocument } = fixture()
    const items = [{ ...item, internalNote: 'privado', commercialNote: 'comercial' }]
    const source = await repo.saveDraft({ title: renderDocument.title, kind: 'objective', clientName: renderDocument.client,
      items, sections: draft.sections, renderDocument: { ...renderDocument, demonstrative: false, proposalNumber: 'ENG-1', revisionNumber: 4 } })
    await repo.publish(source.id, source.expectedUpdatedAt, 'Emissão teste')
    const copy = await repo.duplicate(source.id)
    expect(copy.id).not.toBe(source.id)
    expect(copy).toMatchObject({ number: 'RASCUNHO', status: 'draft', valueCents: 125000, draft: { items, sections: draft.sections } })
    expect(copy.draft?.renderDocument).toEqual({ ...renderDocument, title: copy.title, demonstrative: true })
    expect(copy.draft?.renderDocument).not.toHaveProperty('proposalNumber')
    expect(copy.draft?.renderDocument).not.toHaveProperty('revisionNumber')
    expect(copy.draft?.items?.[0]).not.toBe(source.draft?.items?.[0])
    expect(source.draft?.renderDocument?.proposalNumber).toBe('ENG-1')
    const publishedHistory = await repo.listRevisions(source.id)
    expect(publishedHistory[0]).toMatchObject({
      proposalNumber: 'ENG-1',
      snapshot: {
        proposal: { proposal_number: 'ENG-1', current_revision: publishedHistory[0].revision },
        render_document: { title: renderDocument.title, proposalNumber: 'ENG-1', demonstrative: false },
      },
    })
    const revising = await repo.revise(source.id, 'Ajustar escopo')
    await repo.saveDraft({
      id: source.id,
      expectedUpdatedAt: revising.expectedUpdatedAt,
      title: 'Nova revisão',
      kind: 'objective',
      clientName: source.client,
      items,
      sections: draft.sections,
      renderDocument: { ...renderDocument, title: 'Nova revisão' },
    })
    expect((await repo.listRevisions(source.id))[0].snapshot).toEqual(publishedHistory[0].snapshot)
  })

  function fixture() {
    const draft = createTechnicalDraft('objective')
    const item = {
      id: 'snapshot-item',
      serviceId: 'svc-ltcat',
      description: 'LTCAT congelado',
      mode: 'fixed' as const,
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
    const renderDocument = buildEngineeringPdfDocument({
      kind: 'objective',
      title: 'Proposta congelada',
      client: 'Cliente congelado',
      technicalSections: draft.sections,
      structuredFields: [],
      templateId: draft.templateId,
      templateVersion: draft.templateVersion,
      items: [item],
      adjustment: { mode: 'fixed', value: '' },
      expenses: [],
      tax: { mode: 'none', value: '' },
      installmentsCount: 1,
    })
    return { draft, item, renderDocument }
  }

  it('rejects malformed lists, wrong totals and incompatible installments', () => {
    const { renderDocument } = fixture()
    for (const snapshot of [{ render_document: [] }, { render_document: { ...renderDocument, services: {} } },
      { render_document: renderDocument, financials: { totalCents: 1 } },
      { render_document: { ...renderDocument, commercial: { ...renderDocument.commercial, installmentValuesCents: [1] } } }]) {
      expect(() => documentFromEngineeringSnapshot(snapshot)).toThrow(/Snapshot/)
    }
  })

  it('renders only the immutable document embedded in an issued snapshot', () => {
    const { renderDocument } = fixture()
    const snapshot = {
      proposal: { proposal_number: 'ENG-2026-00001', current_revision: 2 },
      render_document: renderDocument,
      items: [{ description: 'Não deve ser consultado pelo renderer' }],
    }

    const document = documentFromEngineeringSnapshot(snapshot)
    expect(document.title).toBe('Proposta congelada')
    expect(document.client).toBe('Cliente congelado')
    expect(document.demonstrative).toBe(false)
    expect(document.proposalNumber).toBe('ENG-2026-00001')
    expect(document.revisionNumber).toBe(2)
    document.services[0].netCents = 0
    expect(documentFromEngineeringSnapshot(snapshot).services[0].netCents).toBe(125000)
    expect(generateEngineeringPdfFromSnapshot(snapshot).getNumberOfPages()).toBeGreaterThanOrEqual(1)
  }, 15000)
})
