import { describe, expect, it } from 'vitest'

import { mapQuote, mapSnapshot } from '@/features/exam-quotes/repository/supabase-repository'
import type {
  ExamQuoteItemRow,
  ExamQuoteProgramRow,
  ExamQuoteRow,
  Json,
} from '@/types/database'

// Synthetic rows only. No customer data from the reference PDF is used here.

function quoteRow(overrides: Partial<ExamQuoteRow> = {}): ExamQuoteRow {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    number: 'ORC-EX-2026-0001',
    number_pattern: 'ORC-EX-{YYYY}-{SEQ:4}',
    number_year: 2026,
    number_sequence: 1,
    version: 2,
    status: 'issued',
    pricing_mode: 'quantitative',
    client_id: null,
    client_legal_name: 'Cliente Sintético Ltda',
    client_tax_id: null,
    client_email: null,
    client_phone: null,
    client_address: null,
    issue_date: '2026-12-01',
    validity_days: 30,
    due_date: '2026-12-31',
    commercial_owner: 'Responsável Sintético',
    title: 'Proposta sintética',
    intro_text: null,
    notes: null,
    discount_cents: 500,
    addition_cents: 0,
    discount_reason: null,
    payment_methods: ['pix', 'cash'],
    billing_terms: null,
    special_conditions: null,
    service_hours: null,
    scheduling_phone: null,
    scheduling_email: null,
    additional_notes: null,
    include_institutional_page: false,
    issued_at: '2026-12-01T12:00:00.000Z',
    approved_at: null,
    cancelled_at: null,
    created_at: '2026-12-01T12:00:00.000Z',
    created_by: null,
    updated_at: '2026-12-02T12:00:00.000Z',
    updated_by: null,
    ...overrides,
  }
}

const items: ExamQuoteItemRow[] = [
  {
    id: 'item-2',
    quote_id: '11111111-1111-1111-1111-111111111111',
    catalog_item_id: null,
    code: 'EXA-002',
    description: 'Audiometria tonal',
    category: 'audiometria',
    unit_price_cents: 4000,
    quantity: 2,
    discount_cents: 0,
    delivery_days: 3,
    sort_order: 20,
    created_at: '2026-12-01T12:00:00.000Z',
  },
  {
    id: 'item-1',
    quote_id: '11111111-1111-1111-1111-111111111111',
    catalog_item_id: null,
    code: 'EXA-001',
    description: 'Exame clínico ocupacional',
    category: 'clinico',
    unit_price_cents: 5000,
    quantity: 1,
    discount_cents: 250,
    delivery_days: 1,
    sort_order: 10,
    created_at: '2026-12-01T12:00:00.000Z',
  },
]

const programs: ExamQuoteProgramRow[] = [
  {
    id: 'program-1',
    quote_id: '11111111-1111-1111-1111-111111111111',
    description: 'Treinamento sintético',
    price_cents: null,
    sort_order: 10,
    created_at: '2026-12-01T12:00:00.000Z',
  },
]

describe('supabase exam quote mapping', () => {
  it('maps persisted rows to the camelCase domain contract without losing historical prices', () => {
    const quote = mapQuote(quoteRow(), items, programs)

    expect(quote.number).toBe('ORC-EX-2026-0001')
    expect(quote.numberSequence).toBe(1)
    expect(quote.status).toBe('issued')
    expect(quote.client.legalName).toBe('Cliente Sintético Ltda')
    expect(quote.discountCents).toBe(500)
    expect(quote.paymentMethods).toEqual(['pix', 'cash'])
    expect(quote.items.map((item) => item.code)).toEqual(['EXA-001', 'EXA-002'])
    expect(quote.items[0].unitPriceCents).toBe(5000)
    expect(quote.items[0].discountCents).toBe(250)
    expect(quote.programs[0].priceCents).toBeNull()
  })

  it('maps an immutable revision snapshot with its original prices and order', () => {
    const snapshot = {
      ...quoteRow({ version: 1, status: 'issued', title: 'Versão anterior' }),
      items: [
        { ...items[0], unit_price_cents: 3900 },
        { ...items[1], unit_price_cents: 4800 },
      ],
      programs,
    } as unknown as Json

    const mapped = mapSnapshot(snapshot)

    expect(mapped.version).toBe(1)
    expect(mapped.title).toBe('Versão anterior')
    expect(mapped.items.map((item) => item.unitPriceCents)).toEqual([4800, 3900])
    expect(mapped.programs[0].description).toBe('Treinamento sintético')
  })

  it('coerces numeric strings returned for bigint columns', () => {
    const quote = mapQuote(
      quoteRow({ discount_cents: '750' as unknown as number, addition_cents: '250' as unknown as number }),
      [],
      [],
    )

    expect(quote.discountCents).toBe(750)
    expect(quote.additionCents).toBe(250)
  })
})
