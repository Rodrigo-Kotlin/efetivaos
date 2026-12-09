import { z } from 'zod'

import { calculateTotals } from '@/features/exam-quotes/lib/calculations'
import type {
  ExamCatalogItem,
  ExamQuotePaymentMethod,
  ExamQuotePricingMode,
  ExamQuoteSaveInput,
  ExamQuoteSettings,
} from '@/features/exam-quotes/types'

export const examCategories = [
  'clinico',
  'audiometria',
  'oftalmologia',
  'psicossocial',
  'espirometria',
  'laboratorio',
  'imagem',
  'cardiologia',
  'neurologia',
  'outros',
] as const

const paymentMethods = ['cash', 'pix', 'invoice'] as const
const pricingModes = ['unit_table', 'quantitative'] as const
const statuses = ['draft', 'issued', 'approved', 'rejected', 'cancelled'] as const

const centsSchema = z.number().int().min(0).max(100_000_000_00)

export const catalogItemInputSchema = z.object({
  id: z.string().min(1).optional(),
  code: z.string().trim().max(40).optional().default(''),
  description: z.string().trim().min(2, 'Informe a descrição do exame.').max(240),
  category: z.enum(examCategories),
  unitPriceCents: centsSchema,
  deliveryDays: z.number().int().min(0).max(365),
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(100_000),
  notes: z.string().trim().max(2000).nullable().optional().default(null),
})

export type ExamCatalogItemInput = z.infer<typeof catalogItemInputSchema>

export const quoteItemSchema = z
  .object({
    id: z.string().min(1),
    catalogItemId: z.string().nullable(),
    code: z.string().trim().min(1, 'Informe o código.').max(40),
    description: z.string().trim().min(2, 'Informe a descrição do exame.').max(240),
    category: z.enum(examCategories),
    unitPriceCents: centsSchema,
    quantity: z.number().int().min(1).max(100_000),
    discountCents: centsSchema,
    deliveryDays: z.number().int().min(0).max(365),
    sortOrder: z.number().int().min(0).max(100_000),
  })
  .superRefine((item, context) => {
    if (item.discountCents > item.unitPriceCents * item.quantity) {
      context.addIssue({
        code: 'custom',
        path: ['discountCents'],
        message: 'O desconto do item não pode superar o subtotal.',
      })
    }
  })

export const quoteProgramSchema = z.object({
  id: z.string().min(1),
  description: z.string().trim().min(2, 'Informe a descrição do programa.').max(240),
  priceCents: centsSchema.nullable(),
  sortOrder: z.number().int().min(0).max(100_000),
})

export const quoteClientSchema = z.object({
  clientId: z.string().nullable(),
  legalName: z.string().trim().min(2, 'Informe a razão social ou o nome do cliente.').max(160),
  taxId: z
    .string()
    .trim()
    .max(20)
    .refine((value) => {
      const digits = value.replace(/\D/g, '')
      return digits.length === 0 || digits.length === 11 || digits.length === 14
    }, 'CPF/CNPJ deve ter 11 ou 14 dígitos, ou ficar em branco.'),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'E-mail inválido.'),
  phone: z.string().trim().max(30),
  address: z.string().trim().max(300),
})

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')

export const examQuoteSaveSchema = z
  .object({
    id: z.string().min(1).optional(),
    expectedVersion: z.number().int().min(1).optional(),
    status: z.enum(statuses),
    revisionReason: z.string().trim().max(500).optional(),
    pricingMode: z.enum(pricingModes),
    client: quoteClientSchema,
    issueDate: isoDate,
    validityDays: z.number().int().min(1, 'Validade mínima de 1 dia.').max(365, 'Validade máxima de 365 dias.'),
    commercialOwner: z.string().trim().min(2, 'Informe o responsável comercial.').max(120),
    title: z.string().trim().min(3, 'Informe o título da proposta.').max(200),
    introText: z.string().trim().max(4000),
    notes: z.string().trim().max(4000),
    items: z.array(quoteItemSchema).min(1, 'Selecione pelo menos um exame.'),
    programs: z.array(quoteProgramSchema).max(50),
    discountCents: centsSchema,
    additionCents: centsSchema,
    discountReason: z.string().trim().max(500),
    paymentMethods: z.array(z.enum(paymentMethods)).min(1, 'Selecione ao menos uma forma de pagamento.'),
    billingTerms: z.string().trim().max(2000),
    specialConditions: z.string().trim().max(2000),
    serviceHours: z.string().trim().max(500),
    schedulingPhone: z.string().trim().max(60),
    schedulingEmail: z
      .string()
      .trim()
      .max(254)
      .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'E-mail de agendamento inválido.'),
    additionalNotes: z.string().trim().max(4000),
    includeInstitutionalPage: z.boolean(),
  })
  .superRefine((quote, context) => {
    if (quote.pricingMode === 'unit_table' && quote.discountCents > 0) {
      context.addIssue({
        code: 'custom',
        path: ['discountCents'],
        message: 'O modo de tabela unitária não possui desconto global.',
      })
    }
    const totals = calculateTotals({
      pricingMode: quote.pricingMode,
      items: quote.items,
      programs: quote.programs,
      discountCents: quote.discountCents,
      additionCents: quote.additionCents,
    })
    const programCents = quote.programs.reduce((sum, program) => sum + (program.priceCents ?? 0), 0)
    const rawNetCents =
      totals.grossCents -
      totals.itemDiscountCents -
      totals.quoteDiscountCents +
      totals.additionCents +
      programCents
    if (rawNetCents < 0) {
      context.addIssue({
        code: 'custom',
        path: ['discountCents'],
        message: 'Os descontos superam o valor bruto do orçamento.',
      })
    }
  })

export function validateExamQuoteSaveInput(input: ExamQuoteSaveInput): ExamQuoteSaveInput {
  return examQuoteSaveSchema.parse(input) as ExamQuoteSaveInput
}

export const examQuoteSettingsSchema = z.object({
  id: z.literal('default'),
  companyName: z.string().trim().min(2, 'Informe o nome da empresa.').max(160),
  legalName: z.string().trim().max(160),
  taxId: z.string().trim().max(20),
  address: z.string().trim().max(300),
  phone: z.string().trim().max(60),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'E-mail inválido.'),
  schedulingPhone: z.string().trim().max(60),
  schedulingEmail: z
    .string()
    .trim()
    .max(254)
    .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'E-mail de agendamento inválido.'),
  businessHours: z.string().trim().max(500),
  institutionalText: z.string().trim().max(4000),
  defaultIntroText: z.string().trim().max(4000),
  defaultNotes: z.string().trim().max(4000),
  defaultPaymentTerms: z.string().trim().max(2000),
  defaultSpecialConditions: z.string().trim().max(2000),
  defaultValidityDays: z.number().int().min(1).max(365),
  numberPattern: z.string().trim().min(3).max(80),
  logoDataUrl: z.string().max(2_500_000).nullable(),
  clinicImages: z
    .array(
      z.object({
        id: z.string().min(1),
        dataUrl: z.string().max(2_500_000),
        caption: z.string().trim().max(160),
      }),
    )
    .max(8),
  includeInstitutionalPageDefault: z.boolean(),
  updatedAt: z.string(),
})

export function validateExamQuoteSettings(input: ExamQuoteSettings): ExamQuoteSettings {
  return examQuoteSettingsSchema.parse(input) as ExamQuoteSettings
}

export function validateCatalogItemInput(input: ExamCatalogItemInput): ExamCatalogItemInput {
  return catalogItemInputSchema.parse(input) as ExamCatalogItemInput
}

export type ExamPricingMode = (typeof pricingModes)[number]
export type ExamPaymentMethod = (typeof paymentMethods)[number]
export type CatalogItemFormInput = {
  id?: string
  code: string
  description: string
  category: (typeof examCategories)[number]
  unitPriceCents: number
  deliveryDays: number
  active: boolean
  sortOrder: number
  notes: string | null
}
export type CatalogRecord = Pick<ExamCatalogItem, 'id' | 'code' | 'description'>
export type SettingsRecord = ExamQuoteSettings
export type PaymentMethodRecord = ExamQuotePaymentMethod
export type PricingModeRecord = ExamQuotePricingMode
