import type { PricingMode } from '@/features/engineering-quotes/types'

export type { PricingMode } from '@/features/engineering-quotes/types'

export type AdjustmentMode = 'fixed' | 'percentage'
export type TaxMode = 'none' | 'fixed' | 'percentage'
export type ChargeTreatment = 'included' | 'additional' | 'informational'

export type QuoteItemDraft = {
  id: string
  serviceId: string
  description: string
  mode: PricingMode
  unitLabel: string
  quantity: string
  unitPriceCents: number
  participants: string
  participantPriceCents: number
  groups: string
  groupPriceCents: number
  globalPriceCents: number
  implementationCents: number
  monthlyCents: number
  months: string
  franchiseEmployees: string
  estimatedEmployees: string
  extraEmployeeCents: number
  discountCents: number
  included?: boolean
  internalNote?: string
  commercialNote?: string
}

export type GeneralAdjustment = {
  mode: AdjustmentMode
  value: string
}

export type TaxInput = {
  mode: TaxMode
  value: string
}

export type ExpenseDraft = {
  id: string
  label: string
  amountCents: number
  treatment: ChargeTreatment
}

export type InstallmentDraft = {
  count: number
  valuesCents: number[]
}

export type QuoteCalculation = {
  grossCents: number
  itemDiscountCents: number
  itemNetCents: number
  generalDiscountCents: number
  additionalExpensesCents: number
  taxCents: number
  totalCents: number
  initialCents: number
  monthlyCents: number
  projectedCents: number
  informationalExpenses: ExpenseDraft[]
  installmentValuesCents: number[]
  calculatedItems: Array<{
    id: string
    description: string
    grossCents: number
    discountCents: number
    netCents: number
    initialCents: number
    monthlyCents: number
    projectedCents: number
  }>
  errors: string[]
}
