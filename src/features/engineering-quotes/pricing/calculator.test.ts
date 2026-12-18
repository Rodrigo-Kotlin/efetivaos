import { describe, expect, it } from 'vitest'

import {
  buildEqualInstallments,
  calculateQuote,
  formatMoneyInput,
  parseMoneyCents,
  parseScaledDecimal,
} from './calculator'
import type { ExpenseDraft, QuoteItemDraft } from './types'

function item(overrides: Partial<QuoteItemDraft>): QuoteItemDraft {
  return {
    id: 'item-1',
    serviceId: 'svc-test',
    description: 'Serviço sintético',
    mode: 'fixed',
    unitLabel: 'projeto',
    quantity: '1',
    unitPriceCents: 0,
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
    ...overrides,
  }
}

const noExpenses: ExpenseDraft[] = []
const noTax = { mode: 'none' as const, value: '' }

describe('engineering commercial calculator', () => {
  it.each([
    [15000, '1', 150],
    [15050, '1', 151],
    [15049, '1', 150],
    [101, '2,50', 3],
  ] as const)('rounds discounts and taxes on %i cents at %s%%', (base, value, expected) => {
    const items = [item({ unitPriceCents: base })]
    const rate = { mode: 'percentage' as const, value }
    expect(calculateQuote(items, rate, [], noTax, { count: 1, valuesCents: [base - expected] }))
      .toMatchObject({ generalDiscountCents: expected, totalCents: base - expected, errors: [] })
    expect(calculateQuote(items, { mode: 'fixed', value: '' }, [], rate, { count: 1, valuesCents: [base + expected] }))
      .toMatchObject({ taxCents: expected, totalCents: base + expected, errors: [] })
  })

  it('rounds each line before summing and keeps initial, monthly and negotiated amounts separate', () => {
    const fractional = item({ mode: 'quantity_unit', quantity: '0,5', unitPriceCents: 101 })
    const result = calculateQuote([fractional, { ...fractional, id: 'b' }, item({
      id: 'c', mode: 'implementation_recurring', implementationCents: 1000, monthlyCents: 500,
      months: '3', franchiseEmployees: '10', estimatedEmployees: '2', extraEmployeeCents: 99,
    })], { mode: 'percentage', value: '1' }, [], { mode: 'percentage', value: '1' }, { count: 1, valuesCents: [2602] })
    expect(result).toMatchObject({ initialCents: 1102, monthlyCents: 500, projectedCents: 2602,
      generalDiscountCents: 26, taxCents: 26, totalCents: 2602, errors: [] })
  })

  it.each(['1 2', '1.2,34', '1,234', '-10', 'NaN'])('rejects malformed money %s', value => {
    expect(parseMoneyCents(value)).toBeNull()
  })
  it('parses money and fixed-point quantities without float drift', () => {
    expect(parseMoneyCents('R$ 1.234,56')).toBe(123456)
    expect(parseMoneyCents('10,5')).toBe(1050)
    expect(parseScaledDecimal('1,125')).toBe(1125)
    expect(parseScaledDecimal('1,1255')).toBeNull()
    expect(formatMoneyInput(123456)).toBe('1234,56')
  })

  it.each([
    ['fixed', item({ mode: 'fixed', unitPriceCents: 125000 }), 125000],
    ['quantity', item({ mode: 'quantity_unit', quantity: '2,5', unitPriceCents: 10000 }), 25000],
    ['participant', item({ mode: 'per_participant', participants: '12', participantPriceCents: 1500 }), 18000],
    ['group', item({ mode: 'per_group', groups: '3', groupPriceCents: 50000 }), 150000],
    ['project', item({ mode: 'project_global', globalPriceCents: 80000 }), 80000],
  ] as const)('calculates %s mode', (_name, quoteItem, expected) => {
    const result = calculateQuote([quoteItem], { mode: 'fixed', value: '' }, noExpenses, noTax, { count: 1, valuesCents: [expected] })
    expect(result.totalCents).toBe(expected)
    expect(result.errors).toEqual([])
  })

  it('calculates recurring implementation, monthly and projected values separately', () => {
    const result = calculateQuote(
      [item({
        mode: 'implementation_recurring',
        implementationCents: 100000,
        monthlyCents: 20000,
        months: '6',
        franchiseEmployees: '10',
        estimatedEmployees: '12',
        extraEmployeeCents: 500,
      })],
      { mode: 'fixed', value: '' },
      noExpenses,
      noTax,
      { count: 1, valuesCents: [226000] },
    )
    expect(result.initialCents).toBe(100000)
    expect(result.monthlyCents).toBe(21000)
    expect(result.projectedCents).toBe(226000)
    expect(result.totalCents).toBe(226000)
    expect(result.errors).toEqual([])
  })

  it('applies item and general discounts with deterministic cent rounding', () => {
    const result = calculateQuote(
      [item({ unitPriceCents: 10000, discountCents: 1000 }), item({ id: 'item-2', unitPriceCents: 3000 })],
      { mode: 'percentage', value: '10' },
      noExpenses,
      noTax,
      { count: 1, valuesCents: [10800] },
    )
    expect(result.grossCents).toBe(13000)
    expect(result.itemDiscountCents).toBe(1000)
    expect(result.generalDiscountCents).toBe(1200)
    expect(result.totalCents).toBe(10800)
  })

  it('supports included, additional and informational expenses without double charging', () => {
    const expenses: ExpenseDraft[] = [
      { id: 'travel', label: 'Deslocamento', amountCents: 2500, treatment: 'additional' },
      { id: 'hotel', label: 'Hospedagem inclusa', amountCents: 1000, treatment: 'included' },
      { id: 'meal', label: 'Alimentação pelo cliente', amountCents: 800, treatment: 'informational' },
    ]
    const result = calculateQuote([item({ unitPriceCents: 10000 })], { mode: 'fixed', value: '' }, expenses, noTax, { count: 1, valuesCents: [12500] })
    expect(result.additionalExpensesCents).toBe(2500)
    expect(result.totalCents).toBe(12500)
    expect(result.informationalExpenses.map((expense) => expense.id)).toEqual(['meal'])
  })

  it('applies only explicit tax input', () => {
    const percentage = calculateQuote([item({ unitPriceCents: 10000 })], { mode: 'fixed', value: '' }, noExpenses, { mode: 'percentage', value: '5' }, { count: 1, valuesCents: [10500] })
    const fixed = calculateQuote([item({ unitPriceCents: 10000 })], { mode: 'fixed', value: '' }, noExpenses, { mode: 'fixed', value: '12,50' }, { count: 1, valuesCents: [11250] })
    expect(percentage.taxCents).toBe(500)
    expect(fixed.taxCents).toBe(1250)
    expect(fixed.errors).toEqual([])
  })

  it('does not charge items explicitly marked as included', () => {
    const result = calculateQuote([item({ included: true, unitPriceCents: 25000 })], { mode: 'fixed', value: '' }, noExpenses, noTax, { count: 1, valuesCents: [0] })
    expect(result.grossCents).toBe(0)
    expect(result.totalCents).toBe(0)
  })

  it('distributes cents exactly across installments', () => {
    expect(buildEqualInstallments(10001, 3)).toEqual([3334, 3334, 3333])
    const result = calculateQuote([item({ unitPriceCents: 10001 })], { mode: 'fixed', value: '' }, noExpenses, noTax, { count: 3, valuesCents: [3334, 3334, 3333] })
    expect(result.errors).toEqual([])
  })

  it('rejects invalid quantities, excessive discounts, duplicated expenses and installment mismatches', () => {
    const expenses: ExpenseDraft[] = [
      { id: 'same', label: 'Despesa', amountCents: 100, treatment: 'additional' },
      { id: 'same', label: 'Despesa duplicada', amountCents: 100, treatment: 'additional' },
    ]
    const result = calculateQuote(
      [item({ mode: 'quantity_unit', quantity: '0', unitPriceCents: 1000, discountCents: 2000 })],
      { mode: 'fixed', value: '' },
      expenses,
      noTax,
      { count: 2, valuesCents: [0] },
    )
    expect(result.errors.some((error) => error.includes('Quantidade'))).toBe(true)
    expect(result.errors.some((error) => error.includes('desconto'))).toBe(true)
    expect(result.errors.some((error) => error.includes('duplicada'))).toBe(true)
    expect(result.errors.some((error) => error.includes('parcelas'))).toBe(true)
  })
})
