import type {
  ExpenseDraft,
  GeneralAdjustment,
  InstallmentDraft,
  PricingMode,
  QuoteCalculation,
  QuoteItemDraft,
  TaxInput,
} from './types'

export const QUANTITY_SCALE = 1000
export const PERCENT_SCALE = 100

function safeInteger(value: number): number {
  if (!Number.isSafeInteger(value)) throw new Error('O valor excede o limite seguro de cálculo.')
  return value
}

/** Parses a non-negative decimal into a fixed-point integer without float arithmetic. */
export function parseScaledDecimal(value: string, scale = QUANTITY_SCALE): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!normalized || !/^\d+(?:\.\d+)?$/.test(normalized)) return null
  const [whole, fraction = ''] = normalized.split('.')
  const fractionDigits = String(scale).length - 1
  if (fraction.length > fractionDigits) return null
  const scaled = Number(whole) * scale + Number((fraction + '0'.repeat(fractionDigits)).slice(0, fractionDigits) || 0)
  return Number.isSafeInteger(scaled) ? scaled : null
}

export function parseMoneyCents(value: string): number | null {
  const normalized = value.trim().replace(/^R\$\s*/i, '')
  const amount = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(normalized) ? normalized.replace(/\./g, '') : normalized
  return parseScaledDecimal(amount, 100)
}

export function formatMoneyInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',')
}

function multiplyScaled(cents: number, scaled: number, scale: number): number {
  const product = BigInt(cents) * BigInt(scaled)
  const divisor = BigInt(scale)
  const rounded = (product + divisor / 2n) / divisor
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('O cálculo excede o limite seguro.')
  return Number(rounded)
}

function percentageOf(cents: number, percentage: string): number | null {
  const scaledPercentage = parseScaledDecimal(percentage, PERCENT_SCALE)
  if (scaledPercentage === null) return null
  return multiplyScaled(cents, scaledPercentage, 100 * PERCENT_SCALE)
}

function lineBaseCents(item: QuoteItemDraft): { total: number; initial: number; monthly: number; projected: number; errors: string[] } {
  const errors: string[] = []
  const price = (label: string, value: number) => {
    if (!Number.isSafeInteger(value) || value < 0) {
      errors.push(`${label} inválido.`)
      return 0
    }
    return value
  }

  if (item.mode === 'fixed') {
    const total = price('Preço fixo', item.unitPriceCents)
    return { total, initial: total, monthly: 0, projected: total, errors }
  }
  if (item.mode === 'project_global') {
    const total = price('Valor global', item.globalPriceCents)
    return { total, initial: total, monthly: 0, projected: total, errors }
  }

  if (item.mode === 'quantity_unit') {
    const quantity = parseScaledDecimal(item.quantity)
    if (quantity === null || quantity <= 0) errors.push('Quantidade deve ser maior que zero e ter no máximo três casas decimais.')
    const total = quantity === null ? 0 : multiplyScaled(price('Preço unitário', item.unitPriceCents), quantity, QUANTITY_SCALE)
    return { total, initial: total, monthly: 0, projected: total, errors }
  }

  if (item.mode === 'per_participant') {
    const participants = parseScaledDecimal(item.participants, 1)
    if (participants === null || participants <= 0) errors.push('Participantes deve ser um número inteiro maior que zero.')
    const total = participants === null ? 0 : multiplyScaled(price('Preço por participante', item.participantPriceCents), participants, 1)
    return { total, initial: total, monthly: 0, projected: total, errors }
  }

  if (item.mode === 'per_group') {
    const groups = parseScaledDecimal(item.groups, 1)
    if (groups === null || groups <= 0) errors.push('Turmas deve ser um número inteiro maior que zero.')
    const total = groups === null ? 0 : multiplyScaled(price('Preço por turma', item.groupPriceCents), groups, 1)
    return { total, initial: total, monthly: 0, projected: total, errors }
  }

  const months = parseScaledDecimal(item.months, 1)
  const franchise = parseScaledDecimal(item.franchiseEmployees, 1)
  const estimated = parseScaledDecimal(item.estimatedEmployees, 1)
  if (months === null || months <= 0) errors.push('Quantidade de meses deve ser maior que zero.')
  if (franchise === null || franchise < 0 || estimated === null || estimated < 0) errors.push('Franquia e colaboradores devem ser inteiros não negativos.')
  const extraEmployees = Math.max(0, (estimated ?? 0) - (franchise ?? 0))
  const extraCents = multiplyScaled(price('Adicional por colaborador', item.extraEmployeeCents), extraEmployees, 1)
  const monthly = price('Mensalidade', item.monthlyCents) + extraCents
  const projectedMonthly = months === null ? 0 : multiplyScaled(monthly, months, 1)
  const implementation = price('Implantação', item.implementationCents)
  return { total: implementation + projectedMonthly, initial: implementation, monthly, projected: implementation + projectedMonthly, errors }
}

export function buildEqualInstallments(totalCents: number, count: number): number[] {
  if (!Number.isInteger(count) || count < 1 || count > 60) return []
  const base = Math.floor(totalCents / count)
  const remainder = totalCents - base * count
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0))
}

function validateInstallments(totalCents: number, installments: InstallmentDraft): string[] {
  if (!Number.isInteger(installments.count) || installments.count < 1) return ['Informe ao menos uma parcela.']
  if (installments.valuesCents.length !== installments.count) return ['A quantidade de parcelas não corresponde aos valores informados.']
  if (installments.valuesCents.some((value) => !Number.isSafeInteger(value) || value < 0)) return ['Parcelas devem ser valores inteiros não negativos.']
  const sum = installments.valuesCents.reduce((result, value) => result + value, 0)
  return sum === totalCents ? [] : ['A soma das parcelas deve corresponder exatamente ao valor negociado.']
}

export function calculateQuote(
  items: QuoteItemDraft[],
  adjustment: GeneralAdjustment,
  expenses: ExpenseDraft[],
  tax: TaxInput,
  installments: InstallmentDraft,
): QuoteCalculation {
  const errors: string[] = []
  if (items.length === 0) errors.push('Adicione ao menos um serviço à proposta.')

  let grossCents = 0
  let itemDiscountCents = 0
  let initialCents = 0
  let monthlyCents = 0
  let projectedCents = 0
  const calculatedItems: QuoteCalculation['calculatedItems'] = []
  const itemErrors: string[] = []

  for (const item of items) {
    const line = item.included
      ? { total: 0, initial: 0, monthly: 0, projected: 0, errors: [] }
      : lineBaseCents(item)
    if (!Number.isSafeInteger(item.discountCents) || item.discountCents < 0) itemErrors.push(`O desconto de "${item.description}" é inválido.`)
    const discount = Number.isSafeInteger(item.discountCents) && item.discountCents >= 0 ? item.discountCents : 0
    if (discount > line.total) itemErrors.push(`O desconto de "${item.description}" não pode superar a base do item.`)
    const appliedDiscount = Math.min(discount, line.total)
    grossCents = safeInteger(grossCents + line.total)
    itemDiscountCents += appliedDiscount
    initialCents += line.initial
    monthlyCents += line.monthly
    projectedCents += line.projected
    calculatedItems.push({
      id: item.id,
      description: item.description,
      grossCents: line.total,
      discountCents: appliedDiscount,
      netCents: line.total - appliedDiscount,
      initialCents: line.initial,
      monthlyCents: line.monthly,
      projectedCents: line.projected,
    })
    itemErrors.push(...line.errors.map((error) => `${item.description}: ${error}`))
  }
  errors.push(...itemErrors)

  const itemNetCents = grossCents - itemDiscountCents
  const generalDiscountCents = adjustment.mode === 'percentage'
    ? percentageOf(itemNetCents, adjustment.value)
    : parseMoneyCents(adjustment.value) ?? (adjustment.value.trim() ? -1 : 0)
  if (generalDiscountCents === null || generalDiscountCents < 0) errors.push('Desconto geral inválido.')
  const safeGeneralDiscount = Math.max(0, Math.min(generalDiscountCents ?? 0, itemNetCents))
  if ((generalDiscountCents ?? 0) > itemNetCents) errors.push('Desconto geral não pode superar a base aplicável.')

  const seenExpenses = new Set<string>()
  let additionalExpensesCents = 0
  const informationalExpenses: ExpenseDraft[] = []
  for (const expense of expenses) {
    if (seenExpenses.has(expense.id)) errors.push(`Despesa duplicada: ${expense.label}.`)
    seenExpenses.add(expense.id)
    if (!Number.isSafeInteger(expense.amountCents) || expense.amountCents < 0) errors.push(`Valor inválido: ${expense.label}.`)
    if (expense.treatment === 'additional') additionalExpensesCents += Math.max(0, expense.amountCents)
    if (expense.treatment === 'informational') informationalExpenses.push(expense)
  }

  const taxBaseCents = itemNetCents - safeGeneralDiscount + additionalExpensesCents
  const taxCents = tax.mode === 'none'
    ? 0
    : tax.mode === 'percentage'
      ? percentageOf(taxBaseCents, tax.value) ?? -1
      : parseMoneyCents(tax.value) ?? -1
  if (taxCents < 0) errors.push('Tributo deve informar um valor ou percentual válido.')
  const totalCents = safeInteger(taxBaseCents + Math.max(0, taxCents))
  if (totalCents < 0) errors.push('O total não pode ser negativo.')

  errors.push(...validateInstallments(totalCents, installments))
  return {
    grossCents,
    itemDiscountCents,
    itemNetCents,
    generalDiscountCents: safeGeneralDiscount,
    additionalExpensesCents,
    taxCents: Math.max(0, taxCents),
    totalCents,
    initialCents,
    monthlyCents,
    projectedCents,
    informationalExpenses,
    installmentValuesCents: installments.valuesCents,
    calculatedItems,
    errors,
  }
}

export function pricingModeLabel(mode: PricingMode): string {
  return {
    fixed: 'Valor fixo',
    quantity_unit: 'Quantidade × unitário',
    per_participant: 'Por participante',
    per_group: 'Por turma',
    project_global: 'Projeto global',
    implementation_recurring: 'Implantação + mensalidade',
  }[mode]
}
