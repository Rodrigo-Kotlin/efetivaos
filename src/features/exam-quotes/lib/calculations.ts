import type { ExamQuote, ExamQuoteItem, ExamQuoteProgram, ExamQuoteTotals } from '@/features/exam-quotes/types'

export function itemSubtotalCents(item: Pick<ExamQuoteItem, 'unitPriceCents' | 'quantity'>): number {
  const quantity = Number.isFinite(item.quantity) ? Math.max(0, Math.trunc(item.quantity)) : 0
  return Math.max(0, Math.round(item.unitPriceCents)) * quantity
}

export function itemDiscountCents(item: Pick<ExamQuoteItem, 'unitPriceCents' | 'quantity' | 'discountCents'>): number {
  const subtotal = itemSubtotalCents(item)
  const discount = Math.max(0, Math.round(item.discountCents))
  return Math.min(discount, subtotal)
}

export function itemNetCents(item: Pick<ExamQuoteItem, 'unitPriceCents' | 'quantity' | 'discountCents'>): number {
  return itemSubtotalCents(item) - itemDiscountCents(item)
}

export function programTotalCents(programs: ExamQuoteProgram[]): number {
  return programs.reduce((total, program) => total + (program.priceCents ?? 0), 0)
}

export function calculateTotals(
  quote: Pick<
    ExamQuote,
    'pricingMode' | 'items' | 'programs' | 'discountCents' | 'additionCents'
  >,
): ExamQuoteTotals {
  const grossCents = quote.items.reduce((total, item) => total + itemSubtotalCents(item), 0)
  const itemDiscounts = quote.items.reduce((total, item) => total + itemDiscountCents(item), 0)
  const quoteDiscount = Math.max(0, Math.round(quote.discountCents))
  const addition = Math.max(0, Math.round(quote.additionCents))
  const programCents = programTotalCents(quote.programs)
  const netCents =
    grossCents - itemDiscounts - quoteDiscount + addition + programCents

  return {
    itemCount: quote.items.length,
    unitCount: quote.items.reduce(
      (total, item) => total + Math.max(0, Math.trunc(item.quantity)),
      0,
    ),
    grossCents,
    itemDiscountCents: itemDiscounts,
    quoteDiscountCents: quoteDiscount,
    additionCents: addition,
    netCents: Math.max(0, netCents),
    hasGlobalTotals: quote.pricingMode === 'quantitative',
  }
}

export function discountPercentToCents(baseCents: number, percent: number): number {
  if (!Number.isFinite(percent) || percent <= 0) return 0
  const bounded = Math.min(percent, 100)
  return Math.round((baseCents * bounded) / 100)
}

export function centsToPercent(baseCents: number, cents: number): number {
  if (baseCents <= 0) return 0
  return Math.round((cents / baseCents) * 10000) / 100
}
