import type {
  ExamCategory,
  ExamQuote,
  ExamQuotePaymentMethod,
  ExamQuotePricingMode,
  ExamQuoteSettings,
  ExamQuoteStatus,
} from '@/features/exam-quotes/types'

export const EXAM_CATEGORY_LABELS: Record<ExamCategory, string> = {
  clinico: 'Clínico',
  audiometria: 'Audiometria',
  oftalmologia: 'Oftalmologia',
  psicossocial: 'Psicossocial',
  espirometria: 'Espirometria',
  laboratorio: 'Laboratório',
  imagem: 'Imagem',
  cardiologia: 'Cardiologia',
  neurologia: 'Neurologia',
  outros: 'Outros',
}

export const QUOTE_STATUS_LABELS: Record<ExamQuoteStatus, string> = {
  draft: 'Rascunho',
  issued: 'Emitido',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
  cancelled: 'Cancelado',
}

export const PRICING_MODE_LABELS: Record<ExamQuotePricingMode, string> = {
  unit_table: 'Tabela de preços unitários',
  quantitative: 'Orçamento quantitativo',
}

export const PAYMENT_METHOD_LABELS: Record<ExamQuotePaymentMethod, string> = {
  cash: 'À vista',
  pix: 'Pix',
  invoice: 'Faturamento',
}

export function todayIso(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return isoDate
  date.setUTCDate(date.getUTCDate() + Math.max(0, Math.trunc(days)))
  return date.toISOString().slice(0, 10)
}

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—'
  const date = new Date(`${isoDate}T12:00:00`)
  if (Number.isNaN(date.getTime())) return isoDate
  return date.toLocaleDateString('pt-BR')
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('pt-BR')
}

export function formatTaxId(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  }
  if (digits.length === 11) {
    return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  }
  return value
}

export type EffectiveExamQuoteStatus = ExamQuoteStatus | 'expired'

export function effectiveStatus(quote: Pick<ExamQuote, 'status' | 'dueDate'>, today = todayIso()): EffectiveExamQuoteStatus {
  if ((quote.status === 'issued' || quote.status === 'approved') && quote.dueDate < today) {
    return 'expired'
  }
  return quote.status
}

export function effectiveStatusLabel(quote: Pick<ExamQuote, 'status' | 'dueDate'>, today = todayIso()): string {
  const status = effectiveStatus(quote, today)
  return status === 'expired' ? 'Vencido' : QUOTE_STATUS_LABELS[status]
}

export type QuoteDateDefaults = {
  issueDate: string
  validityDays: number
  dueDate: string
}

export function deriveDates(issueDate: string, validityDays: number): QuoteDateDefaults {
  const normalizedValidity = Math.min(365, Math.max(1, Math.trunc(validityDays) || 1))
  return {
    issueDate,
    validityDays: normalizedValidity,
    dueDate: addDaysIso(issueDate, normalizedValidity),
  }
}

export function buildEmptyExamQuote(settings: ExamQuoteSettings, numberPreview: string, actorName: string): ExamQuote {
  const now = new Date().toISOString()
  const dates = deriveDates(todayIso(), settings.defaultValidityDays)
  const issueYear = Number(dates.issueDate.slice(0, 4))
  return {
    id: '',
    number: numberPreview,
    numberPattern: settings.numberPattern,
    numberYear: issueYear,
    numberSequence: 0,
    version: 1,
    status: 'draft',
    pricingMode: 'quantitative',
    client: {
      clientId: null,
      legalName: '',
      taxId: '',
      email: '',
      phone: '',
      address: '',
    },
    ...dates,
    commercialOwner: actorName,
    title: 'Proposta de orçamento — exames ocupacionais',
    introText: settings.defaultIntroText,
    notes: settings.defaultNotes,
    items: [],
    programs: [],
    discountCents: 0,
    additionCents: 0,
    discountReason: '',
    paymentMethods: ['cash', 'pix', 'invoice'],
    billingTerms: settings.defaultPaymentTerms,
    specialConditions: settings.defaultSpecialConditions,
    serviceHours: settings.businessHours,
    schedulingPhone: settings.schedulingPhone,
    schedulingEmail: settings.schedulingEmail,
    additionalNotes: '',
    includeInstitutionalPage: settings.includeInstitutionalPageDefault && settings.clinicImages.length > 0,
    issuedAt: null,
    approvedAt: null,
    cancelledAt: null,
    createdAt: now,
    createdBy: null,
    updatedAt: now,
    updatedBy: null,
  }
}
