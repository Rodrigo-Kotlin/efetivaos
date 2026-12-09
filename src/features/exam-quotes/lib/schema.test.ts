import { describe, expect, it } from 'vitest'

import { examQuoteSaveSchema, examQuoteSettingsSchema } from './schema'
import { isValidNumberPattern } from './numbering'
import type { ExamQuoteSaveInput } from '@/features/exam-quotes/types'

function input(overrides: Partial<ExamQuoteSaveInput> = {}): ExamQuoteSaveInput {
  return {
    status: 'draft',
    pricingMode: 'quantitative',
    client: {
      clientId: null,
      legalName: 'Cliente Prospecto',
      taxId: '',
      email: '',
      phone: '',
      address: '',
    },
    issueDate: '2026-12-09',
    validityDays: 30,
    commercialOwner: 'Luciana',
    title: 'Proposta de exames',
    introText: '',
    notes: '',
    items: [
      {
        id: 'item-1',
        catalogItemId: null,
        code: 'EXA-001',
        description: 'Exame clínico',
        category: 'clinico',
        unitPriceCents: 5000,
        quantity: 1,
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
    ...overrides,
  }
}

describe('exam quote zod schemas', () => {
  it('accepts a quote for a prospect without CPF/CNPJ', () => {
    expect(examQuoteSaveSchema.safeParse(input()).success).toBe(true)
  })

  it('requires at least one exam', () => {
    expect(examQuoteSaveSchema.safeParse(input({ items: [] })).success).toBe(false)
  })

  it('requires at least one payment method', () => {
    expect(examQuoteSaveSchema.safeParse(input({ paymentMethods: [] })).success).toBe(false)
  })

  it('blocks global discounts in MODO A', () => {
    const result = examQuoteSaveSchema.safeParse(input({ pricingMode: 'unit_table', discountCents: 100 }))
    expect(result.success).toBe(false)
  })

  it('rejects invalid CPF/CNPJ lengths', () => {
    const result = examQuoteSaveSchema.safeParse(input({ client: { ...input().client, taxId: '123' } }))
    expect(result.success).toBe(false)
  })

  it('rejects an item discount above its subtotal', () => {
    const result = examQuoteSaveSchema.safeParse(
      input({ items: [{ ...input().items[0], unitPriceCents: 1000, quantity: 1, discountCents: 2000 }] }),
    )
    expect(result.success).toBe(false)
  })

  it('rejects totals reduced below zero', () => {
    const result = examQuoteSaveSchema.safeParse(input({ discountCents: 999999 }))
    expect(result.success).toBe(false)
  })

  it('validates the singleton settings record', () => {
    const base = {
      id: 'default' as const,
      companyName: 'Efetiva SST',
      legalName: '',
      taxId: '',
      address: '',
      phone: '',
      email: '',
      schedulingPhone: '',
      schedulingEmail: '',
      businessHours: '',
      institutionalText: '',
      defaultIntroText: '',
      defaultNotes: '',
      defaultPaymentTerms: '',
      defaultSpecialConditions: '',
      defaultValidityDays: 30,
      numberPattern: 'ORC-EX-{YYYY}-{SEQ:4}',
      logoDataUrl: null,
      clinicImages: [],
      includeInstitutionalPageDefault: false,
      updatedAt: '2026-12-09T12:00:00.000Z',
    }
    expect(examQuoteSettingsSchema.safeParse(base).success).toBe(true)
    expect(examQuoteSettingsSchema.safeParse({ ...base, defaultValidityDays: 0 }).success).toBe(false)
  })

  it('exposes the same pattern validation used by settings', () => {
    expect(isValidNumberPattern('ORC-EX-{YYYY}-{SEQ:4}')).toBe(true)
    expect(isValidNumberPattern('ORC-EX-{SEQ}')).toBe(true)
    expect(isValidNumberPattern('ORC-EX')).toBe(false)
  })
})
