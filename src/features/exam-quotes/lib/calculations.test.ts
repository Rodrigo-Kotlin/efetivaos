import { describe, expect, it } from 'vitest'

import { itemDiscountCents, itemNetCents, itemSubtotalCents, calculateTotals, discountPercentToCents } from './calculations'
import type { ExamQuoteItem, ExamQuoteProgram } from '@/features/exam-quotes/types'

function item(overrides: Partial<ExamQuoteItem> = {}): ExamQuoteItem {
  return {
    id: 'item-1',
    catalogItemId: 'catalog-1',
    code: 'EXA-001',
    description: 'Exame clínico',
    category: 'clinico',
    unitPriceCents: 5000,
    quantity: 3,
    discountCents: 0,
    deliveryDays: 3,
    sortOrder: 10,
    ...overrides,
  }
}

function program(priceCents: number | null): ExamQuoteProgram {
  return { id: `program-${priceCents}`, description: 'Programa', priceCents, sortOrder: 10 }
}

describe('exam quote calculations', () => {
  it('multiplies integer cents by quantity without floating point drift', () => {
    expect(itemSubtotalCents(item({ unitPriceCents: 3333, quantity: 3 }))).toBe(9999)
    expect(itemSubtotalCents(item({ unitPriceCents: 0.1 * 100, quantity: 3 }))).toBe(30)
  })

  it('caps an item discount at its subtotal', () => {
    expect(itemDiscountCents(item({ unitPriceCents: 1000, quantity: 2, discountCents: 5000 }))).toBe(2000)
    expect(itemNetCents(item({ unitPriceCents: 1000, quantity: 2, discountCents: 5000 }))).toBe(0)
  })

  it('calculates MODO B totals with item discounts, quote discount and programs', () => {
    const totals = calculateTotals({
      pricingMode: 'quantitative',
      items: [
        item({ unitPriceCents: 5000, quantity: 10 }),
        item({ id: 'item-2', unitPriceCents: 2500, quantity: 4, discountCents: 1000 }),
      ],
      programs: [program(180000), program(null)],
      discountCents: 5000,
      additionCents: 2000,
    })
    expect(totals.grossCents).toBe(60000)
    expect(totals.itemDiscountCents).toBe(1000)
    expect(totals.quoteDiscountCents).toBe(5000)
    expect(totals.additionCents).toBe(2000)
    expect(totals.netCents).toBe(236000)
    expect(totals.unitCount).toBe(14)
    expect(totals.hasGlobalTotals).toBe(true)
  })

  it('never shows global totals in MODO A even with multiple units', () => {
    const totals = calculateTotals({
      pricingMode: 'unit_table',
      items: [item({ quantity: 9 })],
      programs: [program(10000)],
      discountCents: 0,
      additionCents: 0,
    })
    expect(totals.hasGlobalTotals).toBe(false)
  })

  it('clamps negative net totals to zero', () => {
    const totals = calculateTotals({
      pricingMode: 'quantitative',
      items: [item({ unitPriceCents: 1000, quantity: 1 })],
      programs: [],
      discountCents: 900000,
      additionCents: 0,
    })
    expect(totals.netCents).toBe(0)
  })

  it('converts percentage discounts using integer cents', () => {
    expect(discountPercentToCents(100000, 5)).toBe(5000)
    expect(discountPercentToCents(100000, 100)).toBe(100000)
    expect(discountPercentToCents(100000, 0)).toBe(0)
  })
})
