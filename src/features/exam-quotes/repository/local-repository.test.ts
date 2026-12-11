import { beforeEach, describe, expect, it } from 'vitest'

import {
  deleteExamQuoteDraft,
  duplicateExamQuote,
  getExamQuote,
  listExamCatalogItems,
  listExamQuoteRevisions,
  listExamQuotes,
  readExamQuoteSettings,
  resetLocalRepository,
  saveExamCatalogItem,
  saveExamQuote,
  saveExamQuoteSettings,
} from './local-repository'
import type { ExamQuote, ExamQuoteSaveInput } from '@/features/exam-quotes/types'

function toSaveInput(quote: ExamQuote, status: ExamQuote['status'] = quote.status): ExamQuoteSaveInput {
  return {
    id: quote.id,
    expectedVersion: quote.version,
    status,
    pricingMode: quote.pricingMode,
    client: quote.client,
    issueDate: quote.issueDate,
    validityDays: quote.validityDays,
    commercialOwner: quote.commercialOwner,
    title: quote.title,
    introText: quote.introText,
    notes: quote.notes,
    items: quote.items,
    programs: quote.programs,
    discountCents: quote.discountCents,
    additionCents: quote.additionCents,
    discountReason: quote.discountReason,
    paymentMethods: quote.paymentMethods,
    billingTerms: quote.billingTerms,
    specialConditions: quote.specialConditions,
    serviceHours: quote.serviceHours,
    schedulingPhone: quote.schedulingPhone,
    schedulingEmail: quote.schedulingEmail,
    additionalNotes: quote.additionalNotes,
    includeInstitutionalPage: quote.includeInstitutionalPage,
  }
}

function newQuoteInput(): ExamQuoteSaveInput {
  return {
    status: 'draft',
    pricingMode: 'quantitative',
    client: {
      clientId: null,
      legalName: 'Prospecto Teste',
      taxId: '',
      email: '',
      phone: '',
      address: '',
    },
    issueDate: '2026-12-09',
    validityDays: 30,
    commercialOwner: 'Luciana',
    title: 'Proposta de testes',
    introText: '',
    notes: '',
    items: [
      {
        id: 'item-test',
        catalogItemId: 'catalog-exa-001',
        code: 'EXA-001',
        description: 'Exame clínico ocupacional',
        category: 'clinico',
        unitPriceCents: 5000,
        quantity: 2,
        discountCents: 0,
        deliveryDays: 3,
        sortOrder: 10,
      },
    ],
    programs: [],
    discountCents: 0,
    additionCents: 0,
    discountReason: '',
    paymentMethods: ['pix'],
    billingTerms: '',
    specialConditions: '',
    serviceHours: '',
    schedulingPhone: '',
    schedulingEmail: '',
    additionalNotes: '',
    includeInstitutionalPage: false,
  }
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('local exam quote repository', () => {
  it('seeds the required fourteen catalog exams and demonstration quotes', () => {
    expect(listExamCatalogItems({ includeInactive: true })).toHaveLength(14)
    expect(listExamQuotes().length).toBeGreaterThanOrEqual(5)
  })

  it('allocates a new sequential number on save', async () => {
    const quote = await saveExamQuote(newQuoteInput())
    expect(quote.number).toBe('ORC-EX-2026-0006')
    expect(quote.numberSequence).toBe(6)
    expect(quote.id).toBeTruthy()
  })

  it('never duplicates a number across consecutive saves', async () => {
    const first = await saveExamQuote(newQuoteInput())
    const second = await saveExamQuote({ ...newQuoteInput(), title: 'Segunda proposta' })
    expect(first.number).not.toBe(second.number)
    expect(second.numberSequence).toBe(first.numberSequence + 1)
  })

  it('freezes issued values and records a revision on the next save', async () => {
    const quote = await saveExamQuote({ ...newQuoteInput(), status: 'issued' })
    const catalogItem = listExamCatalogItems().find((item) => item.code === 'EXA-001')!
    await saveExamCatalogItem({ ...catalogItem, unitPriceCents: 999900 })

    const revised = await saveExamQuote({
      ...toSaveInput(quote, 'issued'),
      expectedVersion: quote.version,
      title: 'Proposta revisada',
      revisionReason: 'Renegociação comercial',
    })

    expect(revised.version).toBe(2)
    expect(revised.items[0].unitPriceCents).toBe(5000)
    const revisions = listExamQuoteRevisions(quote.id)
    expect(revisions).toHaveLength(1)
    expect(revisions[0].reason).toBe('Renegociação comercial')
    expect(revisions[0].snapshot.items[0].unitPriceCents).toBe(5000)
    expect(getExamQuote(quote.id)?.title).toBe('Proposta revisada')
  })

  it('uses the catalog as a base while preserving negotiated prices per quote', async () => {
    const catalogBase = listExamCatalogItems().find((item) => item.code === 'EXA-001')!.unitPriceCents
    const negotiated = await saveExamQuote({
      ...newQuoteInput(),
      status: 'issued',
      client: { ...newQuoteInput().client, legalName: 'Cliente Negociado A' },
      items: [{ ...newQuoteInput().items[0], unitPriceCents: 4200, quantity: 2, discountCents: 300 }],
    })

    expect(negotiated.items[0].unitPriceCents).toBe(4200)
    expect(negotiated.items[0].discountCents).toBe(300)
    expect(listExamCatalogItems().find((item) => item.code === 'EXA-001')!.unitPriceCents).toBe(catalogBase)

    const revised = await saveExamQuote({
      ...toSaveInput(negotiated, 'issued'),
      items: [{ ...negotiated.items[0], unitPriceCents: 3900, discountCents: 100 }],
      client: { ...negotiated.client, legalName: 'Cliente Negociado B' },
      revisionReason: 'Preço negociado com novo cliente',
    })

    expect(revised.items[0].unitPriceCents).toBe(3900)
    expect(revised.items[0].discountCents).toBe(100)
    expect(revised.client.legalName).toBe('Cliente Negociado B')
    expect(listExamQuoteRevisions(negotiated.id)[0].snapshot.items[0].unitPriceCents).toBe(4200)
    expect(listExamQuoteRevisions(negotiated.id)[0].snapshot.items[0].discountCents).toBe(300)
  })

  it('requires a matching expected version for concurrent edits', async () => {
    const quote = await saveExamQuote(newQuoteInput())
    await expect(
      saveExamQuote({ ...toSaveInput(quote), expectedVersion: quote.version + 10 }),
    ).rejects.toThrow(/outra sessão/i)
  })

  it('never allows an issued proposal to return to draft', async () => {
    const quote = await saveExamQuote({ ...newQuoteInput(), status: 'issued' })
    await expect(
      saveExamQuote({ ...toSaveInput(quote, 'draft'), expectedVersion: quote.version }),
    ).rejects.toThrow(/Transição de status não permitida/i)
  })

  it('keeps the original number pattern when revising an existing quote', async () => {
    const quote = await saveExamQuote(newQuoteInput())
    const originalPattern = quote.numberPattern
    const settings = readExamQuoteSettings()
    await saveExamQuoteSettings({ ...settings, numberPattern: 'PROP-{YYYY}-{SEQ:5}' })
    const revised = await saveExamQuote({
      ...toSaveInput(quote),
      expectedVersion: quote.version,
      title: 'Título ajustado',
    })
    expect(revised.number).toBe(quote.number)
    expect(revised.numberPattern).toBe(originalPattern)
  })

  it('duplicates a quote as a new draft with a new number', async () => {
    const source = listExamQuotes().find((quote) => quote.status === 'approved')!
    const copy = await duplicateExamQuote(source.id)
    expect(copy.id).not.toBe(source.id)
    expect(copy.number).not.toBe(source.number)
    expect(copy.status).toBe('draft')
    expect(copy.version).toBe(1)
  })

  it('allows deleting drafts only', async () => {
    const quote = await saveExamQuote(newQuoteInput())
    await deleteExamQuoteDraft(quote.id)
    expect(getExamQuote(quote.id)).toBeNull()

    const issued = listExamQuotes().find((entry) => entry.status === 'issued')!
    await expect(deleteExamQuoteDraft(issued.id)).rejects.toThrow(/Somente rascunhos/i)
  })

  it('persists institutional settings edits', async () => {
    const settings = readExamQuoteSettings()
    await saveExamQuoteSettings({ ...settings, taxId: '11222333000181', defaultValidityDays: 45 })
    expect(readExamQuoteSettings().taxId).toBe('11222333000181')
    expect(readExamQuoteSettings().defaultValidityDays).toBe(45)
  })

  it('rejects duplicate catalog codes and generates the next code automatically', async () => {
    await expect(
      saveExamCatalogItem({
        code: 'EXA-001',
        description: 'Duplicado',
        category: 'clinico',
        unitPriceCents: 1000,
        deliveryDays: 1,
        active: true,
        sortOrder: 1,
        notes: null,
      }),
    ).rejects.toThrow(/Já existe/i)

    const created = await saveExamCatalogItem({
      code: '',
      description: 'Novo exame',
      category: 'outros',
      unitPriceCents: 1000,
      deliveryDays: 1,
      active: true,
      sortOrder: 999,
      notes: null,
    })
    expect(created.code).toBe('EXA-015')
  })

  it('can restore demonstration data', async () => {
    await saveExamQuote(newQuoteInput())
    const before = listExamQuotes().length
    await resetLocalRepository()
    expect(listExamQuotes()).toHaveLength(before - 1)
  })
})
