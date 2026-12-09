import type {
  ExamCatalogItem,
  ExamQuote,
  ExamQuoteItem,
  ExamQuoteProgram,
  ExamQuoteRevision,
  ExamQuoteSettings,
} from '@/features/exam-quotes/types'
import { deriveDates } from '@/features/exam-quotes/lib/format'
import { calculateTotals, discountPercentToCents } from '@/features/exam-quotes/lib/calculations'

export type ExamQuoteSeedData = {
  quotes: ExamQuote[]
  revisions: ExamQuoteRevision[]
}

function item(catalog: ExamCatalogItem[], code: string, quantity: number, discountCents = 0): ExamQuoteItem {
  const source = catalog.find((entry) => entry.code === code)
  if (!source) throw new Error(`Catálogo de exemplo sem o item ${code}`)
  return {
    id: `item-${code.toLowerCase()}-q${quantity}-d${discountCents}`,
    catalogItemId: source.id,
    code: source.code,
    description: source.description,
    category: source.category,
    unitPriceCents: source.unitPriceCents,
    quantity,
    discountCents,
    deliveryDays: source.deliveryDays,
    sortOrder: source.sortOrder,
  }
}

function program(description: string, priceCents: number | null, sortOrder: number): ExamQuoteProgram {
  return {
    id: `program-${sortOrder}`.replace(/\s+/g, '-').toLowerCase(),
    description,
    priceCents,
    sortOrder,
  }
}

function baseQuote(
  settings: ExamQuoteSettings,
  input: Omit<
    ExamQuote,
    | 'numberPattern'
    | 'dueDate'
    | 'version'
    | 'introText'
    | 'notes'
    | 'billingTerms'
    | 'specialConditions'
    | 'serviceHours'
    | 'schedulingPhone'
    | 'schedulingEmail'
    | 'additionalNotes'
    | 'includeInstitutionalPage'
    | 'approvedAt'
    | 'cancelledAt'
    | 'updatedBy'
  > & { validityDays: number; cancelledAt?: string | null },
): ExamQuote {
  const dates = deriveDates(input.issueDate, input.validityDays)
  return {
    ...input,
    ...dates,
    numberPattern: settings.numberPattern,
    version: 1,
    introText: settings.defaultIntroText,
    notes: settings.defaultNotes,
    billingTerms: settings.defaultPaymentTerms,
    specialConditions: settings.defaultSpecialConditions,
    serviceHours: settings.businessHours,
    schedulingPhone: settings.schedulingPhone,
    schedulingEmail: settings.schedulingEmail,
    additionalNotes: '',
    includeInstitutionalPage: false,
    approvedAt: null,
    cancelledAt: input.cancelledAt ?? null,
    updatedBy: null,
  }
}

export function buildSeedQuotes(settings: ExamQuoteSettings, catalog: ExamCatalogItem[]): ExamQuoteSeedData {
  const owner = 'Luciana (exemplo)'

  const draft = baseQuote(settings, {
    id: 'quote-demo-001',
    number: 'ORC-EX-2026-0001',
    numberYear: 2026,
    numberSequence: 1,
    status: 'draft',
    pricingMode: 'quantitative',
    client: {
      clientId: 'sample-client-alfa',
      legalName: 'Indústria Exemplo Alfa Ltda',
      taxId: '11222333000181',
      email: 'contato@alfa.exemplo',
      phone: '93999990001',
      address: 'Rodovia Exemplo, 100 — Santarém/PA',
    },
    issueDate: '2026-12-05',
    validityDays: 30,
    commercialOwner: owner,
    title: 'Proposta de exames ocupacionais — período de admissão',
    items: [
      item(catalog, 'EXA-001', 15),
      item(catalog, 'EXA-002', 15),
      item(catalog, 'EXA-006', 15),
      item(catalog, 'EXA-010', 10),
    ],
    programs: [program('PGRS — Plano de Gerenciamento de Resíduos', null, 10)],
    discountCents: 7500,
    additionCents: 0,
    discountReason: 'Desconto comercial autorizado (exemplo)',
    paymentMethods: ['cash', 'pix'],
    issuedAt: null,
    createdAt: '2026-12-05T13:10:00.000Z',
    createdBy: null,
    updatedAt: '2026-12-05T13:10:00.000Z',
  })

  const unitTable = baseQuote(settings, {
    id: 'quote-demo-002',
    number: 'ORC-EX-2026-0002',
    numberYear: 2026,
    numberSequence: 2,
    status: 'issued',
    pricingMode: 'unit_table',
    client: {
      clientId: null,
      legalName: 'Transportadora Exemplo Beta',
      taxId: '',
      email: 'comercial@beta.exemplo',
      phone: '93999990002',
      address: 'Avenida Exemplo, 250 — Santarém/PA',
    },
    issueDate: '2026-12-01',
    validityDays: 20,
    commercialOwner: owner,
    title: 'Tabela de preços unitários — exames ocupacionais',
    items: [
      item(catalog, 'EXA-001', 1),
      item(catalog, 'EXA-002', 1),
      item(catalog, 'EXA-003', 1),
      item(catalog, 'EXA-005', 1),
      item(catalog, 'EXA-007', 1),
      item(catalog, 'EXA-008', 1),
      item(catalog, 'EXA-010', 1),
    ],
    programs: [],
    discountCents: 0,
    additionCents: 0,
    discountReason: '',
    paymentMethods: ['pix'],
    issuedAt: '2026-12-01T14:00:00.000Z',
    createdAt: '2026-12-01T13:55:00.000Z',
    createdBy: null,
    updatedAt: '2026-12-01T14:00:00.000Z',
  })

  const longItems = catalog.map((entry) => item(catalog, entry.code, 12))
  const longGross = calculateTotals({
    pricingMode: 'quantitative',
    items: longItems,
    programs: [],
    discountCents: 0,
    additionCents: 0,
  }).grossCents

  const approvedV1 = baseQuote(settings, {
    id: 'quote-demo-003',
    number: 'ORC-EX-2026-0003',
    numberYear: 2026,
    numberSequence: 3,
    status: 'issued',
    pricingMode: 'quantitative',
    client: {
      clientId: 'sample-client-gama',
      legalName: 'Clínica Exemplo Gama',
      taxId: '45723174000110',
      email: 'rh@gama.exemplo',
      phone: '93999990003',
      address: 'Travessa Exemplo, 30 — Santarém/PA',
    },
    issueDate: '2026-11-10',
    validityDays: 30,
    commercialOwner: owner,
    title: 'Proposta de exames ocupacionais — quadro completo',
    items: longItems,
    programs: [
      program('PAE — Plano de Atendimento a Emergências', null, 10),
      program('PGRS — Plano de Gerenciamento de Resíduos', 180000, 20),
      program('PPR — Programa de Proteção Respiratória', 95000, 30),
    ],
    discountCents: discountPercentToCents(longGross, 5),
    additionCents: 0,
    discountReason: 'Desconto de 5% para fechamento (exemplo)',
    paymentMethods: ['invoice'],
    issuedAt: '2026-11-10T15:00:00.000Z',
    createdAt: '2026-11-10T14:30:00.000Z',
    createdBy: null,
    updatedAt: '2026-11-12T09:00:00.000Z',
  })

  const approved: ExamQuote = {
    ...approvedV1,
    version: 2,
    status: 'approved',
    approvedAt: '2026-11-12T09:00:00.000Z',
    updatedAt: '2026-11-12T09:00:00.000Z',
  }

  const expired = baseQuote(settings, {
    id: 'quote-demo-004',
    number: 'ORC-EX-2026-0004',
    numberYear: 2026,
    numberSequence: 4,
    status: 'issued',
    pricingMode: 'quantitative',
    client: {
      clientId: null,
      legalName: 'Prospecto Exemplo Delta',
      taxId: '',
      email: 'contato@delta.exemplo',
      phone: '',
      address: '',
    },
    issueDate: '2026-10-01',
    validityDays: 15,
    commercialOwner: owner,
    title: 'Proposta de exames ocupacionais — demonstração de vencimento',
    items: [item(catalog, 'EXA-001', 5), item(catalog, 'EXA-004', 5)],
    programs: [],
    discountCents: 0,
    additionCents: 0,
    discountReason: '',
    paymentMethods: ['cash'],
    issuedAt: '2026-10-01T12:00:00.000Z',
    createdAt: '2026-10-01T11:50:00.000Z',
    createdBy: null,
    updatedAt: '2026-10-01T12:00:00.000Z',
  })

  const cancelled = baseQuote(settings, {
    id: 'quote-demo-005',
    number: 'ORC-EX-2026-0005',
    numberYear: 2026,
    numberSequence: 5,
    status: 'cancelled',
    pricingMode: 'unit_table',
    client: {
      clientId: null,
      legalName: 'Prospecto Exemplo Ômega',
      taxId: '',
      email: '',
      phone: '',
      address: '',
    },
    issueDate: '2026-11-20',
    validityDays: 30,
    commercialOwner: owner,
    title: 'Tabela de preços — proposta cancelada',
    items: [item(catalog, 'EXA-001', 1), item(catalog, 'EXA-002', 1)],
    programs: [],
    discountCents: 0,
    additionCents: 0,
    discountReason: '',
    paymentMethods: ['cash', 'pix', 'invoice'],
    issuedAt: '2026-11-20T10:00:00.000Z',
    createdAt: '2026-11-20T09:55:00.000Z',
    createdBy: null,
    updatedAt: '2026-11-21T10:00:00.000Z',
    cancelledAt: '2026-11-21T10:00:00.000Z',
  })

  return {
    quotes: [draft, unitTable, approved, expired, cancelled],
    revisions: [
      {
        id: 'revision-demo-001',
        quoteId: approved.id,
        version: 1,
        reason: 'Revisão de valores antes da aprovação (exemplo)',
        snapshot: approvedV1,
        createdAt: '2026-11-12T08:55:00.000Z',
        createdBy: null,
      },
    ],
  }
}
