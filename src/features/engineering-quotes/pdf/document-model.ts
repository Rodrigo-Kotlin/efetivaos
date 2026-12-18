import { buildEqualInstallments, calculateQuote } from '@/features/engineering-quotes/pricing/calculator'
import { sanitizeTechnicalText } from '@/features/engineering-quotes/technical/sanitize'
import { templateForKind } from '@/features/engineering-quotes/technical/templates'
import type { EngineeringPdfBuildInput, EngineeringPdfDocument } from './types'

export function buildEngineeringPdfDocument(input: EngineeringPdfBuildInput): EngineeringPdfDocument {
  const items = input.items.map(item => ({ ...item, description: sanitizeTechnicalText(item.description) }))
  const expenses = input.expenses.map(expense => ({ ...expense, label: sanitizeTechnicalText(expense.label) }))
  const preliminary = calculateQuote(items, input.adjustment, expenses, input.tax, { count: 1, valuesCents: [0] })
  const installments = buildEqualInstallments(preliminary.totalCents, input.installmentsCount)
  const commercial = calculateQuote(items, input.adjustment, expenses, input.tax, { count: input.installmentsCount, valuesCents: installments })
  if (commercial.errors.length > 0) throw new Error(`Não é possível exportar: ${commercial.errors[0]}`)

  const template = templateForKind(input.kind)
  const starterCopy = new Map(template.sections.map((section) => [section.key, section.content.trim()]))
  return {
    kind: input.kind,
    templateId: input.templateId || template.id,
    templateVersion: input.templateVersion || template.version,
    title: sanitizeTechnicalText(input.title).trim() || 'Proposta demonstrativa',
    client: sanitizeTechnicalText(input.client).trim(),
    clientUnit: sanitizeTechnicalText(input.clientUnit ?? '').trim(),
    demonstrative: input.demonstrative ?? true,
    proposalNumber: input.proposalNumber,
    revisionNumber: input.revisionNumber,
    sections: input.technicalSections.filter((section) => section.visible && section.content.trim() && section.content.trim() !== starterCopy.get(section.key)).map((section) => ({
      ...section,
      title: sanitizeTechnicalText(section.title),
      content: sanitizeTechnicalText(section.content),
    })),
    structuredFields: input.structuredFields.filter((field) => field.value.trim()).map((field) => ({
      label: sanitizeTechnicalText(field.label),
      value: sanitizeTechnicalText(field.value),
    })),
    services: input.items.map((item) => ({
      id: item.id,
      description: sanitizeTechnicalText(item.description),
      unit: sanitizeTechnicalText(item.unitLabel),
      mode: item.mode,
      netCents: commercial.calculatedItems.find((line) => line.id === item.id)?.netCents ?? 0,
    })),
    commercial,
    conditions: {
      validity: sanitizeTechnicalText(input.conditions?.validity ?? ''),
      payment: sanitizeTechnicalText(input.conditions?.payment ?? ''),
      inclusions: sanitizeTechnicalText(input.conditions?.inclusions ?? ''),
      logistics: sanitizeTechnicalText(input.conditions?.logistics ?? ''),
    },
    expenses,
    adjustment: input.adjustment,
    tax: input.tax,
    schedule: sanitizeTechnicalText(input.schedule ?? ''),
    premises: sanitizeTechnicalText(input.premises ?? ''),
    responsibilities: (input.responsibilities ?? []).map((responsible) => ({
      name: sanitizeTechnicalText(responsible.name),
      role: sanitizeTechnicalText(responsible.role),
      registration: responsible.registration ? sanitizeTechnicalText(responsible.registration) : undefined,
    })),
    institution: {
      name: sanitizeTechnicalText(input.institution?.name ?? 'Efetiva SST'),
      contact: sanitizeTechnicalText(input.institution?.contact ?? ''),
      letterheadAsset: null,
    },
  }
}
