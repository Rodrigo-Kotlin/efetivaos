// ---------------------------------------------------------------------------
// Efetiva OS - Orçamentos de Exames Ocupacionais
// Domain types. Monetary values are stored as integer cents.
// ---------------------------------------------------------------------------

export type ExamQuoteStatus = 'draft' | 'issued' | 'approved' | 'rejected' | 'cancelled'

export type ExamQuotePricingMode = 'unit_table' | 'quantitative'

export type ExamQuotePaymentMethod = 'cash' | 'pix' | 'invoice'

export type ExamCategory =
  | 'clinico'
  | 'audiometria'
  | 'oftalmologia'
  | 'psicossocial'
  | 'espirometria'
  | 'laboratorio'
  | 'imagem'
  | 'cardiologia'
  | 'neurologia'
  | 'outros'

export type ExamCatalogItem = {
  id: string
  code: string
  description: string
  category: ExamCategory
  unitPriceCents: number
  deliveryDays: number
  active: boolean
  priceApproved: boolean
  priceApprovedAt: string | null
  priceApprovedBy: string | null
  sortOrder: number
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type ExamCatalogItemInput = Pick<
  ExamCatalogItem,
  'code' | 'description' | 'category' | 'unitPriceCents' | 'deliveryDays' | 'active' | 'sortOrder' | 'notes'
> & { id?: string }

export type ExamQuoteItem = {
  id: string
  catalogItemId: string | null
  code: string
  description: string
  category: ExamCategory
  unitPriceCents: number
  quantity: number
  discountCents: number
  deliveryDays: number
  sortOrder: number
}

export type ExamQuoteProgram = {
  id: string
  description: string
  /** null means "sob consulta" and is not added to the numeric total. */
  priceCents: number | null
  sortOrder: number
}

export type ExamQuoteClientSnapshot = {
  clientId: string | null
  legalName: string
  taxId: string
  email: string
  phone: string
  address: string
}

export type ExamQuote = {
  id: string
  number: string
  numberPattern: string
  numberYear: number
  numberSequence: number
  version: number
  status: ExamQuoteStatus
  pricingMode: ExamQuotePricingMode
  client: ExamQuoteClientSnapshot
  issueDate: string
  validityDays: number
  dueDate: string
  commercialOwner: string
  title: string
  introText: string
  notes: string
  items: ExamQuoteItem[]
  programs: ExamQuoteProgram[]
  discountCents: number
  additionCents: number
  discountReason: string
  paymentMethods: ExamQuotePaymentMethod[]
  billingTerms: string
  specialConditions: string
  serviceHours: string
  schedulingPhone: string
  schedulingEmail: string
  additionalNotes: string
  includeInstitutionalPage: boolean
  issuedAt: string | null
  approvedAt: string | null
  cancelledAt: string | null
  createdAt: string
  createdBy: string | null
  updatedAt: string
  updatedBy: string | null
}

export type ExamQuoteRevision = {
  id: string
  quoteId: string
  version: number
  reason: string
  snapshot: ExamQuote
  createdAt: string
  createdBy: string | null
}

export type ExamQuoteClinicImage = {
  id: string
  dataUrl: string
  caption: string
}

export type ExamQuoteSettings = {
  id: 'default'
  companyName: string
  legalName: string
  taxId: string
  address: string
  phone: string
  email: string
  schedulingPhone: string
  schedulingEmail: string
  businessHours: string
  institutionalText: string
  defaultIntroText: string
  defaultNotes: string
  defaultPaymentTerms: string
  defaultSpecialConditions: string
  defaultValidityDays: number
  numberPattern: string
  logoDataUrl: string | null
  clinicImages: ExamQuoteClinicImage[]
  includeInstitutionalPageDefault: boolean
  updatedAt: string
}

export type ExamQuoteFilters = {
  search?: string
  status?: ExamQuoteStatus | 'expired' | 'all'
  issuedFrom?: string
  issuedTo?: string
  owner?: string
}

export type ExamQuoteClientOption = {
  id: string
  legalName: string
  taxId: string
  email: string
  phone: string
  address: string
  source: 'crm' | 'sample'
}

export type ExamQuoteSaveInput = {
  id?: string
  expectedVersion?: number
  status: ExamQuoteStatus
  revisionReason?: string
  pricingMode: ExamQuotePricingMode
  client: ExamQuoteClientSnapshot
  issueDate: string
  validityDays: number
  commercialOwner: string
  title: string
  introText: string
  notes: string
  items: ExamQuoteItem[]
  programs: ExamQuoteProgram[]
  discountCents: number
  additionCents: number
  discountReason: string
  paymentMethods: ExamQuotePaymentMethod[]
  billingTerms: string
  specialConditions: string
  serviceHours: string
  schedulingPhone: string
  schedulingEmail: string
  additionalNotes: string
  includeInstitutionalPage: boolean
}

export type ExamQuoteTotals = {
  itemCount: number
  unitCount: number
  grossCents: number
  itemDiscountCents: number
  quoteDiscountCents: number
  additionCents: number
  netCents: number
  hasGlobalTotals: boolean
}
