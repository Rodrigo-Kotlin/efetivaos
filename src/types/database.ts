export type AppRole = 'admin' | 'equipe'

type AuditFields = {
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

type FinanceAuditFields = AuditFields

export type EngineeringProposalRow = AuditFields & {
  id: string
  proposal_number: string | null
  proposal_year: number
  number_sequence: number | null
  client_id: string | null
  client_name_snapshot: string
  template_id: string | null
  template_version_id: string | null
  proposal_kind: 'objective' | 'detailed' | 'training' | 'recurring'
  status: 'draft' | 'ready' | 'issued' | 'accepted' | 'rejected' | 'cancelled'
  title: string
  objective: string | null
  currency: 'BRL'
  current_revision: number
  expected_updated_at: string
  render_document_json: Json | null
  commercial_adjustment_json: Json
  commercial_expenses_json: Json
  commercial_tax_json: Json
  commercial_installments_json: Json
  issued_at: string | null
  valid_until: string | null
  owner_id: string
}

export type EngineeringServiceRow = AuditFields & {
  id: string
  category_id: string
  code: string
  name: string
  short_description: string | null
  technical_description: string | null
  default_unit: string
  default_pricing_mode: string
  active: boolean
  sort_order: number
  revision: number
}

export type EngineeringServiceCategoryRow = AuditFields & {
  id: string
  code: string
  name: string
  description: string | null
  active: boolean
  sort_order: number
  revision: number
}

export type EngineeringCatalogAuditEventRow = {
  id: string
  entity_type: 'category' | 'service'
  entity_id: string
  operation: 'created' | 'updated' | 'activated' | 'deactivated'
  actor_id: string
  occurred_at: string
  changed_fields: string[]
  before_data: Json | null
  after_data: Json
}

export type EngineeringRevisionRow = {
  id: string
  proposal_id: string
  revision_number: number
  reason: string
  status: string
  snapshot_json: Json
  snapshot_hash: string
  created_by: string
  created_at: string
  published_at: string | null
  pdf_asset_path: string | null
  pdf_hash: string | null
}

export type EngineeringProposalItemRow = AuditFields & {
  id: string
  proposal_id: string
  sort_order: number
  service_id: string | null
  description_snapshot: string
  category_snapshot: string | null
  pricing_mode: 'fixed' | 'quantity_unit' | 'per_participant' | 'per_group' | 'project_global' | 'implementation_recurring'
  quantity: number | string
  unit_label: string
  unit_price: number | string
  global_price: number | string
  implementation_price: number | string
  recurring_price: number | string
  recurring_period: number
  extra_employee_price: number | string
  franchise_employees: number
  estimated_employees: number
  discount_amount: number | string
  included_flag: boolean
  internal_note: string | null
  commercial_note: string | null
}

export type EngineeringProposalSectionRow = AuditFields & {
  id: string
  proposal_id: string
  section_key: string
  title: string
  content_json: Json
  sort_order: number
  visibility: boolean
  source_template_version_id: string | null
}

type EngineeringTable<Row> = {
  Row: Row
  Insert: Partial<Row>
  Update: Partial<Row>
  Relationships: []
}

export type Profile = AuditFields & {
  id: string
  full_name: string | null
  role: AppRole
  active: boolean
}

export type Supplier = AuditFields & {
  id: string
  code: string
  name: string
  legal_name: string | null
  tax_id: string | null
  category: string | null
  contact_name: string | null
  email: string | null
  phone: string | null
  active: boolean
  notes: string | null
}

export type CatalogCategory = AuditFields & {
  id: string
  name: string
  active: boolean
}

export type SourcingType = 'own' | 'outsourced'
export type PriceOrigin = 'own' | 'quotation'

export type CatalogItem = AuditFields & {
  id: string
  code: string
  name: string
  category_id: string
  unit: string
  description: string | null
  active: boolean
  sourcing_type: SourcingType
}

export type QuotationStatus = 'draft' | 'active' | 'cancelled'

export type Quotation = AuditFields & {
  id: string
  supplier_id: string
  reference_number: string | null
  received_at: string
  valid_until: string | null
  status: QuotationStatus
  source_file_path: string | null
  source_file_pending: boolean
  revision: number
  notes: string | null
  archived_at: string | null
  archived_by: string | null
}

export type QuotationItem = AuditFields & {
  id: string
  quotation_id: string
  catalog_item_id: string | null
  supplier_description: string | null
  supplier_item_code: string | null
  unit_price: string
  notes: string | null
}

export type ComparisonCurrentRow = {
  catalog_item_id: string
  code: string
  item_name: string
  unit: string
  category_id: string
  category_name: string
  best_quotation_item_id: string | null
  best_supplier_id: string | null
  best_supplier_name: string | null
  best_unit_price: string | null
  best_valid_until: string | null
  best_received_at: string | null
  best_validity_not_informed: boolean | null
  eligible_offer_count: number
}

export type PricingComparisonRow = {
  catalog_item_id: string
  catalog_item_active: boolean
  code: string
  item_name: string
  unit: string
  category_id: string
  category_name: string
  best_quotation_item_id: string | null
  best_cost: string | null
  best_supplier_id: string | null
  best_supplier_name: string | null
  best_valid_until: string | null
  best_validity_not_informed: boolean | null
  eligible_offer_count: number
  resolved_margin_rule_id: string | null
  resolved_rule_scope: 'global' | 'category' | 'item' | null
  resolved_adjustment_type: 'percentage' | 'fixed' | null
  resolved_adjustment_value: string | null
  suggested_price: string | null
  price_list_id: string | null
  approved_cost_price: string | null
  approved_final_price: string | null
  approved_adjustment_type: AdjustmentType | null
  approved_adjustment_value: string | null
  manual_source: boolean | null
  approved_at: string | null
  approved_by: string | null
  approved_source_quotation_item_id: string | null
  approved_quotation_id: string | null
  approved_quotation_reference: string | null
  approved_supplier_id: string | null
  approved_supplier_name: string | null
  approved_source_valid_until: string | null
  effective_status: PriceEffectiveStatus
  review_reason: PriceReviewReason | null
  persisted_status: PriceStatus | null
  approved_margin_rule_id: string | null
  best_quotation_item_id_at_approval: string | null
  best_cost_at_approval: string | null
  decision_token: string
  price_origin?: PriceOrigin | null
  own_price_proposal_id?: string | null
}

export type MarginScope = 'global' | 'category' | 'item'
export type AdjustmentType = 'percentage' | 'fixed'
export type PriceStatus = 'approved' | 'review_required' | 'inactive'
export type PriceEffectiveStatus = 'no_cost' | 'no_rule' | 'suggestion_available' | PriceStatus
export type PriceReviewReason = 'manual_review_required' | 'approved_source_ineligible' | 'best_cost_reference_changed' | 'no_active_rule' | 'pricing_rule_changed'

export type MarginRule = AuditFields & {
  id: string
  scope_type: MarginScope
  category_id: string | null
  catalog_item_id: string | null
  calculation_type: AdjustmentType
  value: string
  active: boolean
  notes: string | null
}

export type PriceList = AuditFields & {
  id: string
  catalog_item_id: string
  source_quotation_item_id: string
  margin_rule_id: string
  cost_price: string
  adjustment_type: AdjustmentType
  adjustment_value: string
  final_price: string
  source_valid_until: string | null
  best_quotation_item_id_at_approval: string | null
  best_cost_at_approval: string | null
  manual_source: boolean
  status: PriceStatus
  approved_at: string
  approved_by: string
  price_origin?: PriceOrigin
  own_price_proposal_id?: string | null
}

export type QuotationOfferCandidateRow = {
  quotation_item_id: string
  quotation_id: string
  catalog_item_id: string | null
  unit_price: string
  supplier_description: string | null
  supplier_item_code: string | null
  supplier_id: string
  supplier_name: string
  reference_number: string | null
  received_at: string
  valid_until: string | null
  quotation_status: QuotationStatus
  is_expired: boolean
  validity_not_informed: boolean
  is_eligible: boolean
}

// ---------------------------------------------------------------------------
// Own Price Proposals (Fase 2A/2B)
// ---------------------------------------------------------------------------

export type OwnPriceStatus = 'pending' | 'approved' | 'inactive'

export type OwnPriceProposal = AuditFields & {
  id: string
  catalog_item_id: string
  sale_price: string
  internal_cost: string | null
  status: OwnPriceStatus
  submitted_by: string
  submitted_at: string
  approved_by: string | null
  approved_at: string | null
  decision_notes: string | null
  revision: number
}

export type OwnPriceProposalItem = {
  id: string
  catalog_item_id: string
  item_code: string
  item_name: string
  sale_price: string
  internal_cost: string | null
  status: OwnPriceStatus
  submitted_by: string
  submitted_at: string
  approved_by: string | null
  approved_at: string | null
  decision_notes: string | null
  revision: number
  created_at: string
  updated_at: string
}

export type OwnPriceProposalInsert = {
  catalog_item_id: string
  sale_price: string
  internal_cost?: string | null
  decision_notes?: string | null
}

export type ClientType = 'company' | 'individual'
export type ClientStatus = 'active' | 'inactive'

export type Client = AuditFields & {
  id: string
  legal_name: string
  trade_name: string | null
  tax_id: string
  client_type: ClientType
  status: ClientStatus
  email: string | null
  phone: string | null
  website: string | null
  zip_code: string | null
  street: string | null
  number: string | null
  complement: string | null
  district: string | null
  city: string | null
  state: string | null
  country: string
  notes: string | null
}

export type ClientContact = AuditFields & {
  id: string
  client_id: string
  name: string
  role: string | null
  department: string | null
  email: string | null
  phone: string | null
  whatsapp: string | null
  is_primary: boolean
  notes: string | null
  status: ClientStatus
}

export type ClientListRow = Client & {
  primary_contact_id: string | null
  primary_contact_name: string | null
  primary_contact_email: string | null
  primary_contact_phone: string | null
  contact_count: number
  active_contact_count: number
}

// ---------------------------------------------------------------------------
// CRM Pipeline Core (ETAPA 08A)
// ---------------------------------------------------------------------------

export type OpportunityStatus = 'open' | 'won' | 'lost'

export type CrmPipeline = AuditFields & {
  id: string
  name: string
  description: string | null
  active: boolean
  is_default: boolean
}

export type CrmStage = AuditFields & {
  id: string
  pipeline_id: string
  name: string
  position: number
  probability: number
  active: boolean
}

export type CrmOpportunity = AuditFields & {
  id: string
  client_id: string
  pipeline_id: string
  stage_id: string
  title: string
  description: string | null
  value: number
  probability: number
  expected_close_date: string | null
  responsible_user_id: string | null
  status: OpportunityStatus
  won_at: string | null
  lost_at: string | null
  lost_reason: string | null
  sort_order: number
}

export type CrmOpportunityBoardRow = CrmOpportunity & {
  opportunity_id: string
  client_name: string
  client_legal_name: string
  client_tax_id: string | null
  pipeline_name: string
  stage_name: string
  stage_position: number
  stage_probability: number
  responsible_name: string | null
}

export type CrmBoardColumn = {
  stage_id: string
  stage_name: string
  stage_position: number
  stage_probability: number
  opportunities: CrmOpportunityBoardRowExtended[]
  total_value: number
  count: number
}

// ---------------------------------------------------------------------------
// CRM Activities First (ETAPA 08B)
// ---------------------------------------------------------------------------

export type ActivityType = 'Ligação' | 'WhatsApp' | 'E-mail' | 'Reunião' | 'Visita' | 'Follow-up' | 'Preparar proposta' | 'Enviar proposta' | 'Solicitar documentos' | 'Outro'

export type ActivityStatus = 'pending' | 'completed' | 'cancelled'

export type ActivityNextStatus = 'overdue' | 'today' | 'upcoming' | 'none'

export type CrmActivity = AuditFields & {
  id: string
  opportunity_id: string
  client_id: string | null
  type: ActivityType
  title: string
  description: string | null
  due_at: string
  completed_at: string | null
  responsible_user_id: string | null
  status: ActivityStatus
  outcome: string | null
  created_by: string | null
}

export type CrmOpportunityEvent = {
  id: string
  opportunity_id: string
  event_type: string
  event_data: Record<string, unknown> | null
  created_by: string | null
  created_at: string
}

export type CrmLossReason = {
  id: string
  name: string
  active: boolean
  position: number
  created_at: string
}

export type CrmOpportunityBoardRowExtended = CrmOpportunityBoardRow & {
  next_activity_id: string | null
  next_activity_type: string | null
  next_activity_title: string | null
  next_activity_due_at: string | null
  next_activity_responsible_user_id: string | null
  next_activity_status_semantic: ActivityNextStatus
  lost_reason_id: string | null
  lost_reason_detail: string | null
  loss_reason_name: string | null
  stage_entered_at: string
  stage_age_days: number
}

// ---------------------------------------------------------------------------
// CRM Views & Intelligence (ETAPA 08C)
// ---------------------------------------------------------------------------

export type CrmStageMetric = {
  stage_id: string
  stage_name: string
  position: number
  entered_count: number
  exited_count: number
  current_count: number
  avg_duration_days: number
}

export type CrmLossAnalysis = {
  reason_id: string
  reason_name: string
  count: number
  value: number
  percentage: number
}

export type CrmForecastMonth = {
  month: string
  month_label: string
  total_value: number
  weighted_value: number
  opportunity_count: number
}

export type CrmPipelineAnalytics = {
  totals: {
    open_count: number
    open_value: number
    weighted_value: number
    won_count: number
    won_value: number
    lost_count: number
    lost_value: number
  }
  conversion: {
    won: number
    lost: number
    rate: number
  }
  stage_metrics: CrmStageMetric[]
  loss_reasons: CrmLossAnalysis[]
  forecast: CrmForecastMonth[]
}

export type FinancialAccountClass = 'ATIVO' | 'PASSIVO' | 'PL' | 'RECEITA' | 'CUSTO' | 'DESPESA'
export type FinancialNature = 'DEBITO' | 'CREDITO'
export type FinancialCurrentClass = 'CIRCULANTE' | 'NAO_CIRCULANTE'
export type FinancialDfcClass = 'OPERACIONAL' | 'INVESTIMENTO' | 'FINANCIAMENTO' | 'NAO_CAIXA' | 'TRANSFERENCIA'
export type FinancialMovementType = 'RECEITA' | 'DESPESA' | 'TRANSFERENCIA' | 'EMPRESTIMO_RECEBIDO' | 'EMPRESTIMO_PAGO' | 'APORTE' | 'RETIRADA' | 'IMOBILIZADO' | 'SALDO_INICIAL' | 'AJUSTE' | 'DEPRECIACAO'
export type FinancialAccountType = 'CAIXA' | 'CONTA_CORRENTE' | 'POUPANCA' | 'CARTAO' | 'INVESTIMENTO' | 'OUTRO'

export type ChartAccount = FinanceAuditFields & {
  id: string; code: string; name: string; class: FinancialAccountClass; nature: FinancialNature; posting: boolean; active: boolean; current_class: FinancialCurrentClass | null; bp_group: string; dre_class: string; dfc_default: FinancialDfcClass; dva_class: string; is_cash: boolean; presentation_sign: number
}
export type CostCenter = FinanceAuditFields & {
  id: string; code: string | null; name: string; active: boolean; description: string | null
}
export type ServiceLine = FinanceAuditFields & {
  id: string; name: string; active: boolean; description: string | null
}
export type FinancialCategory = FinanceAuditFields & {
  id: string; name: string; movement_type: FinancialMovementType; counter_account_id: string | null; cost_center_id: string | null; service_line_id: string | null; cash_flow_class: FinancialDfcClass; active: boolean
}
export type FinancialCategoryList = FinancialCategory & {
  counter_account_code: string | null; counter_account_name: string | null; cost_center_name: string | null; service_line_name: string | null
}
export type FinancialAccount = FinanceAuditFields & {
  id: string; name: string; chart_account_id: string; institution: string | null; account_type: FinancialAccountType; active: boolean; opening_date: string | null; notes: string | null
}
export type FinancialAccountList = FinancialAccount & {
  chart_account_code: string | null; chart_account_name: string | null
}
export type PaymentMethod = FinanceAuditFields & {
  id: string; name: string; active: boolean
}
export type FinancialParty = FinanceAuditFields & {
  id: string; name: string; party_type: string; document: string | null; email: string | null; phone: string | null; client_id: string | null; supplier_id: string | null; active: boolean; notes: string | null
}
export type PeriodLock = {
  id: string; period_start: string; period_end: string; locked_at: string; locked_by: string | null; reason: string | null; created_at: string
}

export type FinancialTransactionStatus = 'pending' | 'settled' | 'cancelled'

export type FinancialTransaction = FinanceAuditFields & {
  id: string; description: string; transaction_date: string; competence_date: string; movement_type: FinancialMovementType; amount: string; status: FinancialTransactionStatus; category_id: string | null; origin_account_id: string | null; destination_account_id: string | null; party_id: string | null; cost_center_id: string | null; service_line_id: string | null; payment_method_id: string | null; due_date: string | null; payment_date: string | null; notes: string | null; review_required: boolean; version: number; idempotency_key: string | null
}
export type FinancialTransactionList = FinancialTransaction & {
  category_name: string | null; origin_account_name: string | null; destination_account_name: string | null; party_name: string | null; cost_center_name: string | null; service_line_name: string | null; payment_method_name: string | null; journal_entry_count: number; total_debit: string; total_credit: string
}

export type ContractStatus = 'draft' | 'active' | 'suspended' | 'closed' | 'terminated'
export type ContractModality = 'recurring' | 'one_off'
export type ContractDocumentType = 'main' | 'addendum' | 'other'
export type ContractDocumentUploadStatus = 'pending' | 'ready' | 'failed'
export type ContractEventType = 'created' | 'updated' | 'renewal' | 'addendum' | 'status_change' | 'archived'

export type ClientContract = AuditFields & {
  id: string
  client_id: string
  contract_number: string
  title: string
  contract_type: string
  description: string | null
  contracted_services: string | null
  commercial_owner: string | null
  contracted_value: string | null
  modality: ContractModality
  billing_period: string | null
  payment_terms: string | null
  first_billing_date: string | null
  signed_at: string | null
  starts_at: string
  ends_at: string | null
  auto_renewal: boolean
  notice_period_days: number | null
  status: ContractStatus
  internal_notes: string | null
  archived_at: string | null
  archived_by: string | null
}

export type ClientContractDocument = {
  id: string
  contract_id: string
  document_type: ContractDocumentType
  name: string
  storage_bucket: string
  storage_path: string
  mime_type: string
  size_bytes: number
  created_at: string
  created_by: string | null
  upload_status: ContractDocumentUploadStatus
  uploaded_at: string | null
  upload_error: string | null
  discard_started_at?: string | null
}

export type ClientContractEvent = {
  id: string
  contract_id: string
  event_type: ContractEventType
  summary: string
  details: Record<string, unknown>
  created_at: string
  created_by: string | null
}

export type ConnectDataClassification = 'STANDARD' | 'SENSITIVE'

export type ConnectOrganization = AuditFields & {
  id: string
  name: string
  slug: string
  active: boolean
}

export type ConnectOrganizationMember = {
  organization_id: string
  profile_id: string
  active: boolean
  created_at: string
  created_by: string | null
}

export type ConnectSector = AuditFields & {
  id: string
  organization_id: string
  name: string
  slug: string
  data_classification: ConnectDataClassification
  active: boolean
  sort_order: number
}

export type ConnectProfileSector = {
  organization_id: string
  profile_id: string
  sector_id: string
  can_view: boolean
  can_assign: boolean
  can_transfer: boolean
  can_manage: boolean
  created_at: string
  created_by: string | null
}

export type ConnectAuditLog = {
  id: string
  organization_id: string
  actor_profile_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  sector_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

export type ConnectContact = {
  id: string
  organization_id: string
  display_name: string | null
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

export type ConnectContactChannel = {
  id: string
  organization_id: string
  contact_id: string
  channel_type: string
  raw_value: string | null
  normalized_e164: string | null
  country_code: string | null
  provider_contact_id: string | null
  active: boolean
  created_at: string
  updated_at: string
  created_by: string | null
  updated_by: string | null
}

export type ConnectIntegrationLink = AuditFields & {
  id: string
  organization_id: string
  local_entity_type: string
  local_entity_id: string
  external_system: string
  external_entity_type: string
  external_entity_id: string
  metadata: Record<string, unknown> | null
}
export type FinancialPayableList = {
  transaction_id: string; description: string; movement_type: FinancialMovementType; status: FinancialTransactionStatus
  original_amount: string; settled_amount: string; open_amount: string
  transaction_date: string; competence_date: string | null; due_date: string | null
  overdue: boolean; days_overdue: number | null
  party_name: string | null; category_name: string | null
  cost_center_id: string | null; cost_center_name: string | null
  service_line_id: string | null; service_line_name: string | null
  origin_account_id: string | null; payment_method_id: string | null
  competency_entry_id: string | null; settlement_entry_id: string | null
}
export type FinancialReceivableList = {
  transaction_id: string; description: string; movement_type: FinancialMovementType; status: FinancialTransactionStatus
  original_amount: string; settled_amount: string; open_amount: string
  transaction_date: string; competence_date: string | null; due_date: string | null
  overdue: boolean; days_overdue: number | null
  party_name: string | null; category_name: string | null
  cost_center_id: string | null; cost_center_name: string | null
  service_line_id: string | null; service_line_name: string | null
  origin_account_id: string | null; payment_method_id: string | null
  competency_entry_id: string | null; settlement_entry_id: string | null
}

export type FinancialJournalEntry = {
  id: string; transaction_id: string; entry_type: string; entry_date: string; competence_date: string; description: string; status: FinancialTransactionStatus; review_required: boolean; created_at: string; created_by: string | null; reversal_of_entry_id: string | null; reversal_reason: string | null
}
export type FinancialJournalEntryList = FinancialJournalEntry & {
  total_debit: string; total_credit: string
}

export type FinancialJournalLine = {
  id: string; entry_id: string; chart_account_id: string; debit: string; credit: string; description: string | null; created_at: string
}
export type FinancialJournalLineList = FinancialJournalLine & {
  chart_account_code: string | null; chart_account_name: string | null; chart_account_class: FinancialAccountClass | null
}

// ---------------------------------------------------------------------------
// Cash Flow / DFC view types (ETAPA 08D)
// ---------------------------------------------------------------------------

export type CashflowRealizedRow = {
  entry_id: string; transaction_id: string; entry_date: string; entry_description: string
  competence_date: string; status: FinancialTransactionStatus; created_at: string
  transaction_description: string; movement_type: FinancialMovementType; transaction_amount: string
  category_id: string | null; category_name: string | null
  cost_center_id: string | null; cost_center_name: string | null
  service_line_id: string | null; service_line_name: string | null
  party_id: string | null; party_name: string | null
  payment_method_id: string | null; payment_method_name: string | null
  cash_accounts: string; cash_effect: string; chart_account_ids: string[]
  direction: 'INFLOW' | 'OUTFLOW'; dfc_class: FinancialDfcClass; amount: string
}

export type CashflowForecastRow = {
  transaction_id: string; description: string; movement_type: FinancialMovementType
  status: FinancialTransactionStatus; due_date: string | null
  original_amount: string; open_amount: string
  direction: 'INFLOW' | 'OUTFLOW'
  projected_inflow: string; projected_outflow: string
  party_name: string | null; category_name: string | null
  cost_center_id: string | null; cost_center_name: string | null
  service_line_id: string | null; service_line_name: string | null
  overdue: boolean; days_overdue: number | null
  due_bucket: string
}

export type CashflowStatementRow = {
  dfc_class: string; dfc_class_label: string
  inflows: string; outflows: string; net_amount: string
  opening_balance: string; sort_order: number
}

export type Cashflow13WeekRow = {
  week_number: number; week_start: string; week_end: string
  week_label: string; opening_balance: string
  inflows: string; outflows: string; closing_balance: string
}

export type CashflowSummaryRow = {
  opening_balance: string; realized_inflows: string; realized_outflows: string
  closing_balance: string; projected_inflows: string; projected_outflows: string
  projected_balance: string
}

// ---------------------------------------------------------------------------
// Income Statement / DRE (ETAPA 08E)
// ---------------------------------------------------------------------------

export type IncomeStatementRow = {
  row_code: string
  label: string
  row_type: 'DETAIL' | 'SUBTOTAL' | 'TOTAL'
  amount: string
  sort_order: number
}

export type ExpenseCompositionRow = {
  account_code: string
  account_name: string
  amount: number
  percentage: number
}

// ---------------------------------------------------------------------------
// Assets / Balance Sheet (ETAPA 08F)
// ---------------------------------------------------------------------------

export type FinancialAssetStatus = 'ACTIVE' | 'FULLY_DEPRECIATED' | 'DISPOSED' | 'INACTIVE'
export type FinancialAssetDepreciationMethod = 'STRAIGHT_LINE'

export type FinancialAsset = FinanceAuditFields & {
  id: string; asset_code: string; name: string; description: string | null
  category: string | null; acquisition_date: string; acquisition_value: string
  residual_value: string; useful_life_months: number
  depreciation_method: FinancialAssetDepreciationMethod
  depreciation_start_date: string | null; status: FinancialAssetStatus
  location: string | null; responsible: string | null
  serial_number: string | null; patrimony_number: string | null
  notes: string | null; active: boolean
  asset_chart_account_id: string | null
  accumulated_depreciation_account_id: string | null
  depreciation_expense_account_id: string | null
  cost_center_id: string | null; service_line_id: string | null
  party_id: string | null; acquisition_transaction_id: string | null
}

export type FinancialAssetList = FinancialAsset & {
  depreciable_base: string; monthly_depreciation: string
  accumulated_depreciation: string; book_value_estimated: string
  cost_center_name: string | null; service_line_name: string | null
  chart_account_code: string | null; chart_account_name: string | null
  accumulated_account_code: string | null; accumulated_account_name: string | null
  expense_account_code: string | null; expense_account_name: string | null
}

export type FinancialAssetDepreciationPosting = {
  id: string; asset_id: string; competence_period: string
  amount: string; journal_entry_id: string | null
  status: string; idempotency_key: string
  created_at: string; created_by: string | null
}

export type FinancialNote = {
  id: string; note_type: string; title: string
  body: string | null; reference_date: string | null
  period_start: string | null; period_end: string | null
  chart_account_id: string | null; transaction_id: string | null
  journal_entry_id: string | null; asset_id: string | null
  report_type: string; active: boolean
  created_by: string | null; created_at: string; updated_at: string
}

export type BalanceSheetRow = {
  row_code: string; label: string; class: string
  group_name: string; amount: string; sort_order: number
  level: number; row_type: string; presentation_sign: number
}

export type DmplRow = {
  row_label: string; capital_social: number; reservas: number
  lucros_prejuizos_acumulados: number; resultado_exercicio: number
  outros_componentes: number; total_pl: number; sort_order: number
}

export type DlpaRow = {
  row_label: string; amount: number; sort_order: number
}

export type DvaRow = {
  row_label: string; amount: number; sort_order: number
}

// ---------------------------------------------------------------------------
// Orçamentos de exames ocupacionais (migration 20261209000100)
// ---------------------------------------------------------------------------

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type ExamCategoryDb =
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

export type ExamQuoteStatusDb = 'draft' | 'issued' | 'approved' | 'rejected' | 'cancelled'
export type ExamQuotePricingModeDb = 'unit_table' | 'quantitative'
export type ExamQuotePaymentMethodDb = 'cash' | 'pix' | 'invoice'

export type ExamCatalogItemRow = {
  id: string
  code: string
  description: string
  category: ExamCategoryDb
  unit_price_cents: number
  delivery_days: number
  active: boolean
  sort_order: number
  notes: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type ExamQuoteSettingsRow = {
  id: string
  company_name: string
  legal_name: string | null
  tax_id: string | null
  address: string | null
  phone: string | null
  email: string | null
  scheduling_phone: string | null
  scheduling_email: string | null
  business_hours: string | null
  institutional_text: string | null
  default_intro_text: string | null
  default_notes: string | null
  default_payment_terms: string | null
  default_special_conditions: string | null
  default_validity_days: number
  number_pattern: string
  logo_data_url: string | null
  include_institutional_page_default: boolean
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type ExamQuoteImageRow = {
  id: string
  settings_id: string
  data_url: string
  caption: string | null
  sort_order: number
  created_at: string
  created_by: string | null
}

export type ExamQuoteRow = {
  id: string
  number: string
  number_pattern: string
  number_year: number
  number_sequence: number
  version: number
  status: ExamQuoteStatusDb
  pricing_mode: ExamQuotePricingModeDb
  client_id: string | null
  client_legal_name: string
  client_tax_id: string | null
  client_email: string | null
  client_phone: string | null
  client_address: string | null
  issue_date: string
  validity_days: number
  due_date: string
  commercial_owner: string
  title: string
  intro_text: string | null
  notes: string | null
  discount_cents: number
  addition_cents: number
  discount_reason: string | null
  payment_methods: ExamQuotePaymentMethodDb[]
  billing_terms: string | null
  special_conditions: string | null
  service_hours: string | null
  scheduling_phone: string | null
  scheduling_email: string | null
  additional_notes: string | null
  include_institutional_page: boolean
  issued_at: string | null
  approved_at: string | null
  cancelled_at: string | null
  created_at: string
  created_by: string | null
  updated_at: string
  updated_by: string | null
}

export type ExamQuoteItemRow = {
  id: string
  quote_id: string
  catalog_item_id: string | null
  code: string
  description: string
  category: ExamCategoryDb
  unit_price_cents: number
  quantity: number
  discount_cents: number
  delivery_days: number
  sort_order: number
  created_at: string
}

export type ExamQuoteProgramRow = {
  id: string
  quote_id: string
  description: string
  price_cents: number | null
  sort_order: number
  created_at: string
}

export type ExamQuoteRevisionRow = {
  id: string
  quote_id: string
  version: number
  reason: string
  snapshot: Json
  created_at: string
  created_by: string | null
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: {
          id: string
          full_name?: string | null
          role?: AppRole
          active?: boolean
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          full_name?: string | null
          role?: AppRole
          active?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      engineering_proposals: EngineeringTable<EngineeringProposalRow>
      engineering_services: EngineeringTable<EngineeringServiceRow>
      engineering_service_categories: EngineeringTable<EngineeringServiceCategoryRow>
      engineering_catalog_audit_events: {
        Row: EngineeringCatalogAuditEventRow
        Insert: never
        Update: never
        Relationships: []
      }
      engineering_proposal_revisions: EngineeringTable<EngineeringRevisionRow>
      engineering_proposal_items: EngineeringTable<EngineeringProposalItemRow>
      engineering_proposal_sections: EngineeringTable<EngineeringProposalSectionRow>
      connect_organizations: {
        Row: ConnectOrganization
        Insert: {
          id?: string
          name: string
          slug: string
          active?: boolean
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
        Update: Partial<{
          name: string
          slug: string
          active: boolean
          updated_at: string
          updated_by: string | null
        }>
        Relationships: []
      }
      connect_organization_members: {
        Row: ConnectOrganizationMember
        Insert: {
          organization_id: string
          profile_id: string
          active?: boolean
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<{
          active: boolean
        }>
        Relationships: []
      }
      connect_sectors: {
        Row: ConnectSector
        Insert: {
          id?: string
          organization_id: string
          name: string
          slug: string
          data_classification?: ConnectDataClassification
          active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
        Update: Partial<{
          name: string
          slug: string
          data_classification: ConnectDataClassification
          active: boolean
          sort_order: number
          updated_at: string
          updated_by: string | null
        }>
        Relationships: []
      }
      connect_profile_sectors: {
        Row: ConnectProfileSector
        Insert: {
          organization_id: string
          profile_id: string
          sector_id: string
          can_view?: boolean
          can_assign?: boolean
          can_transfer?: boolean
          can_manage?: boolean
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<{
          can_view: boolean
          can_assign: boolean
          can_transfer: boolean
          can_manage: boolean
        }>
        Relationships: []
      }
      connect_audit_logs: {
        Row: ConnectAuditLog
        Insert: never
        Update: never
        Relationships: []
      }
      connect_contacts: {
        Row: ConnectContact
        Insert: {
          id?: string
          organization_id: string
          display_name?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
        Update: Partial<{
          display_name: string | null
          updated_at: string
          updated_by: string | null
        }>
        Relationships: []
      }
      connect_contact_channels: {
        Row: ConnectContactChannel
        Insert: {
          id?: string
          organization_id: string
          contact_id: string
          channel_type: string
          raw_value?: string | null
          normalized_e164?: string | null
          country_code?: string | null
          provider_contact_id?: string | null
          active?: boolean
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
        Update: Partial<{
          channel_type: string
          raw_value: string | null
          normalized_e164: string | null
          country_code: string | null
          provider_contact_id: string | null
          active: boolean
          updated_at: string
          updated_by: string | null
        }>
        Relationships: []
      }
      connect_integration_links: {
        Row: ConnectIntegrationLink
        Insert: {
          id?: string
          organization_id: string
          local_entity_type: string
          local_entity_id: string
          external_system: string
          external_entity_type: string
          external_entity_id: string
          metadata?: Record<string, unknown> | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Update: Partial<{
          metadata: Record<string, unknown> | null
          updated_at: string
        }>
        Relationships: []
      }
      suppliers: {
        Row: Supplier
        Insert: {
          id?: string
          code?: string
          name: string
          legal_name?: string | null
          tax_id?: string | null
          category?: string | null
          contact_name?: string | null
          email?: string | null
          phone?: string | null
          active?: boolean
          notes?: string | null
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          name: string
          legal_name: string | null
          tax_id: string | null
          category: string | null
          contact_name: string | null
          email: string | null
          phone: string | null
          active: boolean
          notes: string | null
          updated_at: string
          updated_by: string | null
        }>
        Relationships: []
      }
      catalog_categories: {
        Row: CatalogCategory
        Insert: {
          id?: string
          name: string
          active?: boolean
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          name: string
          active: boolean
          updated_at: string
          updated_by: string | null
        }>
        Relationships: []
      }
      catalog_items: {
        Row: CatalogItem
        Insert: {
          id?: string
code?: string
          name: string
          category_id: string
          unit: string
          description?: string | null
          active?: boolean
          sourcing_type?: SourcingType
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          name: string
          category_id: string
          unit: string
          description: string | null
          active: boolean
          sourcing_type?: SourcingType
          updated_at: string
          updated_by?: string | null
        }>
        Relationships: [
          {
            foreignKeyName: 'catalog_items_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'catalog_categories'
            referencedColumns: ['id']
          },
        ]
      }
      margin_rules: {
        Row: MarginRule
        Insert: {
          id?: string
          scope_type: MarginScope
          category_id?: string | null
          catalog_item_id?: string | null
          calculation_type: AdjustmentType
          value: string | number
          active?: boolean
          notes?: string | null
        }
        Update: Partial<{
          scope_type: MarginScope
          category_id: string | null
          catalog_item_id: string | null
          calculation_type: AdjustmentType
          value: string | number
          active: boolean
          notes: string | null
        }>
        Relationships: []
      }
      price_list: {
        Row: PriceList
        Insert: never
        Update: never
        Relationships: []
      }
      own_price_proposals: {
        Row: OwnPriceProposal
        Insert: {
          id?: string
          catalog_item_id: string
          sale_price: string | number
          internal_cost?: string | number | null
          status?: OwnPriceStatus
          decision_notes?: string | null
          revision?: number
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: never
        Relationships: [
          {
            foreignKeyName: 'own_price_proposals_catalog_item_id_fkey'
            columns: ['catalog_item_id']
            isOneToOne: false
            referencedRelation: 'catalog_items'
            referencedColumns: ['id']
          },
        ]
      }
      quotations: {
        Row: Quotation
        Insert: {
          id?: string
          supplier_id: string
          reference_number?: string | null
          received_at: string
          valid_until?: string | null
          status?: QuotationStatus
          source_file_path?: string | null
          source_file_pending?: boolean
          revision?: number
          notes?: string | null
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          supplier_id: string
          reference_number: string | null
          received_at: string
          valid_until: string | null
          status: QuotationStatus
          source_file_path: string | null
          source_file_pending: boolean
          revision: number
          notes: string | null
          archived_at: string | null
          archived_by: string | null
          updated_at: string
          updated_by: string | null
        }>
        Relationships: [
          {
            foreignKeyName: 'quotations_supplier_id_fkey'
            columns: ['supplier_id']
            isOneToOne: false
            referencedRelation: 'suppliers'
            referencedColumns: ['id']
          },
        ]
      }
      quotation_items: {
        Row: QuotationItem
        Insert: {
          id?: string
          quotation_id: string
          catalog_item_id?: string | null
          supplier_description?: string | null
          supplier_item_code?: string | null
          unit_price: string
          notes?: string | null
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          quotation_id: string
          catalog_item_id: string | null
          supplier_description: string | null
          supplier_item_code: string | null
          unit_price: string
          notes: string | null
          updated_at: string
          updated_by: string | null
        }>
        Relationships: [
          {
            foreignKeyName: 'quotation_items_quotation_id_fkey'
            columns: ['quotation_id']
            isOneToOne: false
            referencedRelation: 'quotations'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'quotation_items_catalog_item_id_fkey'
            columns: ['catalog_item_id']
            isOneToOne: false
            referencedRelation: 'catalog_items'
            referencedColumns: ['id']
          },
        ]
      }
      clients: {
        Row: Client
        Insert: {
          id?: string
          legal_name: string
          trade_name?: string | null
          tax_id: string
          client_type: ClientType
          status?: ClientStatus
          email?: string | null
          phone?: string | null
          website?: string | null
          zip_code?: string | null
          street?: string | null
          number?: string | null
          complement?: string | null
          district?: string | null
          city?: string | null
          state?: string | null
          country?: string
          notes?: string | null
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          legal_name: string
          trade_name: string | null
          tax_id: string
          client_type: ClientType
          status: ClientStatus
          email: string | null
          phone: string | null
          website: string | null
          zip_code: string | null
          street: string | null
          number: string | null
          complement: string | null
          district: string | null
          city: string | null
          state: string | null
          country: string
          notes: string | null
          updated_at: string
          updated_by: string | null
        }>
        Relationships: []
      }
      client_contacts: {
        Row: ClientContact
        Insert: {
          id?: string
          client_id: string
          name: string
          role?: string | null
          department?: string | null
          email?: string | null
          phone?: string | null
          whatsapp?: string | null
          is_primary?: boolean
          notes?: string | null
          status?: ClientStatus
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          client_id: string
          name: string
          role: string | null
          department: string | null
          email: string | null
          phone: string | null
          whatsapp: string | null
          is_primary: boolean
          notes: string | null
          status: ClientStatus
          updated_at: string
          updated_by: string | null
        }>
        Relationships: [
          {
            foreignKeyName: 'client_contacts_client_id_fkey'
            columns: ['client_id']
            isOneToOne: false
            referencedRelation: 'clients'
            referencedColumns: ['id']
          },
        ]
      }
      client_contracts: {
        Row: ClientContract
        Insert: Omit<ClientContract, 'created_at' | 'created_by' | 'updated_at' | 'updated_by' | 'archived_at' | 'archived_by' | 'id'> & Partial<Pick<ClientContract, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'updated_by' | 'archived_at' | 'archived_by'>>
        Update: Partial<Omit<ClientContract, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'updated_by'>>
        Relationships: [{ foreignKeyName: 'client_contracts_client_id_fkey'; columns: ['client_id']; isOneToOne: false; referencedRelation: 'clients'; referencedColumns: ['id'] }]
      }
      client_contract_documents: {
        Row: ClientContractDocument
        Insert: Omit<ClientContractDocument, 'created_at' | 'id' | 'upload_status' | 'uploaded_at' | 'upload_error'> & Partial<Pick<ClientContractDocument, 'id' | 'created_at' | 'upload_status' | 'uploaded_at' | 'upload_error'>>
        Update: Partial<ClientContractDocument>
        Relationships: [{ foreignKeyName: 'client_contract_documents_contract_id_fkey'; columns: ['contract_id']; isOneToOne: false; referencedRelation: 'client_contracts'; referencedColumns: ['id'] }]
      }
      client_contract_events: {
        Row: ClientContractEvent
        Insert: Omit<ClientContractEvent, 'created_at' | 'created_by' | 'id'> & Partial<Pick<ClientContractEvent, 'id' | 'created_at' | 'created_by'>>
        Update: Partial<ClientContractEvent>
        Relationships: [{ foreignKeyName: 'client_contract_events_contract_id_fkey'; columns: ['contract_id']; isOneToOne: false; referencedRelation: 'client_contracts'; referencedColumns: ['id'] }]
      }
      financial_chart_accounts: {
        Row: ChartAccount
        Insert: {
          id?: string
          code: string
          name: string
          class: FinancialAccountClass
          nature: FinancialNature
          posting?: boolean
          active?: boolean
          current_class?: FinancialCurrentClass | null
          bp_group: string
          dre_class: string
          dfc_default?: FinancialDfcClass
          dva_class: string
          is_cash?: boolean
          presentation_sign?: number
        }
        Update: Partial<Omit<ChartAccount, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: []
      }
      financial_cost_centers: {
        Row: CostCenter
        Insert: {
          id?: string
          code?: string | null
          name: string
          active?: boolean
          description?: string | null
        }
        Update: Partial<Omit<CostCenter, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: []
      }
      financial_service_lines: {
        Row: ServiceLine
        Insert: {
          id?: string
          name: string
          active?: boolean
          description?: string | null
        }
        Update: Partial<Omit<ServiceLine, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: []
      }
      financial_categories: {
        Row: FinancialCategory
        Insert: {
          id?: string
          name: string
          movement_type: FinancialMovementType
          counter_account_id?: string | null
          cost_center_id?: string | null
          service_line_id?: string | null
          cash_flow_class?: FinancialDfcClass
          active?: boolean
        }
        Update: Partial<Omit<FinancialCategory, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: [
          {
            foreignKeyName: 'financial_categories_counter_account_id_fkey'
            columns: ['counter_account_id']
            isOneToOne: false
            referencedRelation: 'financial_chart_accounts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'financial_categories_cost_center_id_fkey'
            columns: ['cost_center_id']
            isOneToOne: false
            referencedRelation: 'financial_cost_centers'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'financial_categories_service_line_id_fkey'
            columns: ['service_line_id']
            isOneToOne: false
            referencedRelation: 'financial_service_lines'
            referencedColumns: ['id']
          },
        ]
      }
      financial_accounts: {
        Row: FinancialAccount
        Insert: {
          id?: string
          name: string
          chart_account_id: string
          institution?: string | null
          account_type?: FinancialAccountType
          active?: boolean
          opening_date?: string | null
          notes?: string | null
        }
        Update: Partial<Omit<FinancialAccount, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: [
          {
            foreignKeyName: 'financial_accounts_chart_account_id_fkey'
            columns: ['chart_account_id']
            isOneToOne: false
            referencedRelation: 'financial_chart_accounts'
            referencedColumns: ['id']
          },
        ]
      }
      financial_payment_methods: {
        Row: PaymentMethod
        Insert: {
          id?: string
          name: string
          active?: boolean
        }
        Update: Partial<Omit<PaymentMethod, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: []
      }
      financial_parties: {
        Row: FinancialParty
        Insert: {
          id?: string
          name: string
          party_type: string
          document?: string | null
          email?: string | null
          phone?: string | null
          client_id?: string | null
          supplier_id?: string | null
          active?: boolean
          notes?: string | null
        }
        Update: Partial<Omit<FinancialParty, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: [
          {
            foreignKeyName: 'financial_parties_client_id_fkey'
            columns: ['client_id']
            isOneToOne: false
            referencedRelation: 'clients'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'financial_parties_supplier_id_fkey'
            columns: ['supplier_id']
            isOneToOne: false
            referencedRelation: 'suppliers'
            referencedColumns: ['id']
          },
        ]
      }
      financial_period_locks: {
        Row: PeriodLock
        Insert: {
          id?: string
          period_start: string
          period_end: string
          reason?: string | null
        }
        Update: never
        Relationships: []
      }
      financial_transactions: {
        Row: FinancialTransaction
        Insert: {
          id?: string
          description: string
          transaction_date?: string
          competence_date?: string
          movement_type: FinancialMovementType
          amount: number | string
          status?: FinancialTransactionStatus
          category_id?: string | null
          origin_account_id?: string | null
          destination_account_id?: string | null
          party_id?: string | null
          cost_center_id?: string | null
          service_line_id?: string | null
          payment_method_id?: string | null
          due_date?: string | null
          payment_date?: string | null
          notes?: string | null
          review_required?: boolean
          version?: number
          idempotency_key?: string | null
        }
        Update: Partial<Omit<FinancialTransaction, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: [
          { foreignKeyName: 'ft_category_id_fkey'; columns: ['category_id']; isOneToOne: false; referencedRelation: 'financial_categories'; referencedColumns: ['id'] },
          { foreignKeyName: 'ft_origin_account_id_fkey'; columns: ['origin_account_id']; isOneToOne: false; referencedRelation: 'financial_accounts'; referencedColumns: ['id'] },
          { foreignKeyName: 'ft_destination_account_id_fkey'; columns: ['destination_account_id']; isOneToOne: false; referencedRelation: 'financial_accounts'; referencedColumns: ['id'] },
          { foreignKeyName: 'ft_party_id_fkey'; columns: ['party_id']; isOneToOne: false; referencedRelation: 'financial_parties'; referencedColumns: ['id'] },
          { foreignKeyName: 'ft_cost_center_id_fkey'; columns: ['cost_center_id']; isOneToOne: false; referencedRelation: 'financial_cost_centers'; referencedColumns: ['id'] },
          { foreignKeyName: 'ft_service_line_id_fkey'; columns: ['service_line_id']; isOneToOne: false; referencedRelation: 'financial_service_lines'; referencedColumns: ['id'] },
          { foreignKeyName: 'ft_payment_method_id_fkey'; columns: ['payment_method_id']; isOneToOne: false; referencedRelation: 'financial_payment_methods'; referencedColumns: ['id'] },
        ]
      }
      financial_journal_entries: {
        Row: FinancialJournalEntry
        Insert: {
          id?: string
          transaction_id: string
          entry_type?: string
          entry_date?: string
          competence_date?: string
          description: string
          status?: FinancialTransactionStatus
          review_required?: boolean
          reversal_of_entry_id?: string | null
          reversal_reason?: string | null
        }
        Update: Partial<Omit<FinancialJournalEntry, 'id' | 'created_at' | 'created_by'>>
        Relationships: [
          { foreignKeyName: 'fje_transaction_id_fkey'; columns: ['transaction_id']; isOneToOne: false; referencedRelation: 'financial_transactions'; referencedColumns: ['id'] },
          { foreignKeyName: 'fje_reversal_of_entry_fk'; columns: ['reversal_of_entry_id']; isOneToOne: false; referencedRelation: 'financial_journal_entries'; referencedColumns: ['id'] },
        ]
      }
      financial_journal_lines: {
        Row: FinancialJournalLine
        Insert: {
          id?: string
          entry_id: string
          chart_account_id: string
          debit?: number | string
          credit?: number | string
          description?: string | null
        }
        Update: Partial<Omit<FinancialJournalLine, 'id' | 'created_at'>>
        Relationships: [
          { foreignKeyName: 'fjl_entry_id_fkey'; columns: ['entry_id']; isOneToOne: false; referencedRelation: 'financial_journal_entries'; referencedColumns: ['id'] },
          { foreignKeyName: 'fjl_chart_account_id_fkey'; columns: ['chart_account_id']; isOneToOne: false; referencedRelation: 'financial_chart_accounts'; referencedColumns: ['id'] },
        ]
      }
      financial_assets: {
        Row: FinancialAsset
        Insert: {
          id?: string; asset_code: string; name: string
          description?: string | null; category?: string | null
          acquisition_date: string; acquisition_value: number | string
          residual_value?: number | string; useful_life_months?: number
          depreciation_method?: FinancialAssetDepreciationMethod
          depreciation_start_date?: string | null
          status?: FinancialAssetStatus
          location?: string | null; responsible?: string | null
          serial_number?: string | null; patrimony_number?: string | null
          notes?: string | null; active?: boolean
          asset_chart_account_id?: string | null
          accumulated_depreciation_account_id?: string | null
          depreciation_expense_account_id?: string | null
          cost_center_id?: string | null; service_line_id?: string | null
          party_id?: string | null; acquisition_transaction_id?: string | null
        }
        Update: Partial<Omit<FinancialAsset, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>>
        Relationships: [
          { foreignKeyName: 'financial_assets_asset_chart_account_id_fkey'; columns: ['asset_chart_account_id']; isOneToOne: false; referencedRelation: 'financial_chart_accounts'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_assets_accumulated_depreciation_account_id_fkey'; columns: ['accumulated_depreciation_account_id']; isOneToOne: false; referencedRelation: 'financial_chart_accounts'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_assets_depreciation_expense_account_id_fkey'; columns: ['depreciation_expense_account_id']; isOneToOne: false; referencedRelation: 'financial_chart_accounts'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_assets_cost_center_id_fkey'; columns: ['cost_center_id']; isOneToOne: false; referencedRelation: 'financial_cost_centers'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_assets_service_line_id_fkey'; columns: ['service_line_id']; isOneToOne: false; referencedRelation: 'financial_service_lines'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_assets_party_id_fkey'; columns: ['party_id']; isOneToOne: false; referencedRelation: 'financial_parties'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_assets_acquisition_transaction_id_fkey'; columns: ['acquisition_transaction_id']; isOneToOne: false; referencedRelation: 'financial_transactions'; referencedColumns: ['id'] },
        ]
      }
      financial_asset_depreciation_postings: {
        Row: FinancialAssetDepreciationPosting
        Insert: {
          id?: string; asset_id: string; competence_period: string
          amount: number | string; journal_entry_id?: string | null
          status?: string; idempotency_key: string
        }
        Update: Partial<Omit<FinancialAssetDepreciationPosting, 'id' | 'created_at' | 'created_by'>>
        Relationships: [
          { foreignKeyName: 'financial_asset_depreciation_postings_asset_id_fkey'; columns: ['asset_id']; isOneToOne: false; referencedRelation: 'financial_assets'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_asset_depreciation_postings_journal_entry_id_fkey'; columns: ['journal_entry_id']; isOneToOne: false; referencedRelation: 'financial_journal_entries'; referencedColumns: ['id'] },
        ]
      }
      financial_notes: {
        Row: FinancialNote
        Insert: {
          id?: string; note_type: string; title: string
          body?: string | null; reference_date?: string | null
          period_start?: string | null; period_end?: string | null
          chart_account_id?: string | null; transaction_id?: string | null
          journal_entry_id?: string | null; asset_id?: string | null
          report_type?: string; active?: boolean
        }
        Update: Partial<Omit<FinancialNote, 'id' | 'created_at' | 'created_by'>>
        Relationships: [
          { foreignKeyName: 'financial_notes_chart_account_id_fkey'; columns: ['chart_account_id']; isOneToOne: false; referencedRelation: 'financial_chart_accounts'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_notes_transaction_id_fkey'; columns: ['transaction_id']; isOneToOne: false; referencedRelation: 'financial_transactions'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_notes_journal_entry_id_fkey'; columns: ['journal_entry_id']; isOneToOne: false; referencedRelation: 'financial_journal_entries'; referencedColumns: ['id'] },
          { foreignKeyName: 'financial_notes_asset_id_fkey'; columns: ['asset_id']; isOneToOne: false; referencedRelation: 'financial_assets'; referencedColumns: ['id'] },
        ]
      }
      exam_catalog_items: {
        Row: ExamCatalogItemRow
        Insert: {
          id?: string
          code: string
          description: string
          category?: ExamCategoryDb
          unit_price_cents: number
          delivery_days?: number
          active?: boolean
          sort_order?: number
          notes?: string | null
          created_at?: string
          created_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: Partial<{
          code: string
          description: string
          category: ExamCategoryDb
          unit_price_cents: number
          delivery_days: number
          active: boolean
          sort_order: number
          notes: string | null
          updated_by: string | null
        }>
        Relationships: []
      }
      exam_quote_settings: {
        Row: ExamQuoteSettingsRow
        Insert: {
          id?: string
          company_name: string
          legal_name?: string | null
          tax_id?: string | null
          address?: string | null
          phone?: string | null
          email?: string | null
          scheduling_phone?: string | null
          scheduling_email?: string | null
          business_hours?: string | null
          institutional_text?: string | null
          default_intro_text?: string | null
          default_notes?: string | null
          default_payment_terms?: string | null
          default_special_conditions?: string | null
          default_validity_days?: number
          number_pattern?: string
          logo_data_url?: string | null
          include_institutional_page_default?: boolean
        }
        Update: Partial<Omit<ExamQuoteSettingsRow, 'id' | 'created_at' | 'created_by' | 'updated_at' | 'updated_by'>>
        Relationships: []
      }
      exam_quote_images: {
        Row: ExamQuoteImageRow
        Insert: {
          id?: string
          settings_id?: string
          data_url: string
          caption?: string | null
          sort_order?: number
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<{
          data_url: string
          caption: string | null
          sort_order: number
        }>
        Relationships: [
          { foreignKeyName: 'exam_quote_images_settings_id_fkey'; columns: ['settings_id']; isOneToOne: false; referencedRelation: 'exam_quote_settings'; referencedColumns: ['id'] },
        ]
      }
      exam_quotes: {
        Row: ExamQuoteRow
        Insert: {
          id?: string
          number?: string
          number_pattern?: string
          number_year?: number
          number_sequence?: number
          version?: number
          status?: ExamQuoteStatusDb
          pricing_mode?: ExamQuotePricingModeDb
          client_id?: string | null
          client_legal_name: string
          client_tax_id?: string | null
          client_email?: string | null
          client_phone?: string | null
          client_address?: string | null
          issue_date: string
          validity_days?: number
          due_date: string
          commercial_owner: string
          title: string
          intro_text?: string | null
          notes?: string | null
          discount_cents?: number
          addition_cents?: number
          discount_reason?: string | null
          payment_methods?: ExamQuotePaymentMethodDb[]
          billing_terms?: string | null
          special_conditions?: string | null
          service_hours?: string | null
          scheduling_phone?: string | null
          scheduling_email?: string | null
          additional_notes?: string | null
          include_institutional_page?: boolean
          issued_at?: string | null
          approved_at?: string | null
          cancelled_at?: string | null
        }
        Update: Partial<Omit<ExamQuoteRow, 'id' | 'number' | 'number_pattern' | 'number_year' | 'number_sequence' | 'created_at' | 'created_by'>>
        Relationships: [
          { foreignKeyName: 'exam_quotes_client_id_fkey'; columns: ['client_id']; isOneToOne: false; referencedRelation: 'clients'; referencedColumns: ['id'] },
        ]
      }
      exam_quote_items: {
        Row: ExamQuoteItemRow
        Insert: {
          id?: string
          quote_id: string
          catalog_item_id?: string | null
          code: string
          description: string
          category?: ExamCategoryDb
          unit_price_cents: number
          quantity?: number
          discount_cents?: number
          delivery_days?: number
          sort_order?: number
        }
        Update: Partial<Omit<ExamQuoteItemRow, 'id' | 'quote_id' | 'created_at'>>
        Relationships: [
          { foreignKeyName: 'exam_quote_items_quote_id_fkey'; columns: ['quote_id']; isOneToOne: false; referencedRelation: 'exam_quotes'; referencedColumns: ['id'] },
          { foreignKeyName: 'exam_quote_items_catalog_item_id_fkey'; columns: ['catalog_item_id']; isOneToOne: false; referencedRelation: 'exam_catalog_items'; referencedColumns: ['id'] },
        ]
      }
      exam_quote_programs: {
        Row: ExamQuoteProgramRow
        Insert: {
          id?: string
          quote_id: string
          description: string
          price_cents?: number | null
          sort_order?: number
        }
        Update: Partial<Omit<ExamQuoteProgramRow, 'id' | 'quote_id' | 'created_at'>>
        Relationships: [
          { foreignKeyName: 'exam_quote_programs_quote_id_fkey'; columns: ['quote_id']; isOneToOne: false; referencedRelation: 'exam_quotes'; referencedColumns: ['id'] },
        ]
      }
      exam_quote_revisions: {
        Row: ExamQuoteRevisionRow
        Insert: {
          id?: string
          quote_id: string
          version: number
          reason: string
          snapshot: Json
          created_at?: string
          created_by?: string | null
        }
        Update: Partial<Omit<ExamQuoteRevisionRow, 'id' | 'quote_id' | 'created_at' | 'created_by'>>
        Relationships: [
          { foreignKeyName: 'exam_quote_revisions_quote_id_fkey'; columns: ['quote_id']; isOneToOne: false; referencedRelation: 'exam_quotes'; referencedColumns: ['id'] },
        ]
      }
    }
    Views: {
      financial_chart_accounts_list_v: {
        Row: ChartAccount
        Relationships: []
      }
      financial_categories_list_v: {
        Row: FinancialCategoryList
        Relationships: []
      }
      financial_accounts_list_v: {
        Row: FinancialAccountList
        Relationships: []
      }
      financial_transactions_list_v: {
        Row: FinancialTransactionList
        Relationships: []
      }
      financial_payables_v: {
        Row: FinancialPayableList
        Relationships: []
      }
      financial_receivables_v: {
        Row: FinancialReceivableList
        Relationships: []
      }
      financial_journal_entries_list_v: {
        Row: FinancialJournalEntryList
        Relationships: []
      }
      financial_journal_lines_list_v: {
        Row: FinancialJournalLineList
        Relationships: []
      }
      financial_cashflow_realized_v: {
        Row: CashflowRealizedRow
        Relationships: []
      }
      financial_cashflow_forecast_v: {
        Row: CashflowForecastRow
        Relationships: []
      }
      financial_cashflow_statement_v: {
        Row: CashflowStatementRow
        Relationships: []
      }
      client_list_v: {
        Row: ClientListRow
        Relationships: []
      }
      comparison_current_v: {
        Row: ComparisonCurrentRow
        Relationships: []
      }
      pricing_comparison_v: {
        Row: PricingComparisonRow
        Relationships: []
      }
      quotation_item_candidates_v: {
        Row: QuotationOfferCandidateRow
        Relationships: []
      }
      best_quote_per_item_v: {
        Row: QuotationOfferCandidateRow
        Relationships: []
      }
      ranked_quotation_items_v: {
        Row: QuotationOfferCandidateRow & { offer_rank: number; eligible_offer_count: number }
        Relationships: []
      }
      financial_assets_list_v: {
        Row: FinancialAssetList
        Relationships: []
      }
    }
    Functions: {
      save_engineering_proposal_draft: {
        Args: { p_proposal_id: string | null; p_expected_updated_at: string | null; p_payload: Json }
        Returns: EngineeringProposalRow
      }
      publish_engineering_proposal_revision: {
        Args: { p_proposal_id: string; p_expected_updated_at: string | null; p_reason: string }
        Returns: EngineeringProposalRow
      }
      duplicate_engineering_proposal: {
        Args: { p_proposal_id: string }
        Returns: EngineeringProposalRow
      }
      revise_engineering_proposal: {
        Args: { p_proposal_id: string; p_reason: string }
        Returns: EngineeringProposalRow
      }
      cancel_engineering_proposal_draft: {
        Args: { p_proposal_id: string; p_reason: string }
        Returns: EngineeringProposalRow
      }
      engineering_catalog_save_category: {
        Args: {
          p_category_id: string | null
          p_expected_revision: number | null
          p_code: string
          p_name: string
          p_description: string | null
          p_sort_order: number
        }
        Returns: EngineeringServiceCategoryRow
      }
      engineering_catalog_set_category_active: {
        Args: { p_category_id: string; p_active: boolean; p_expected_revision: number }
        Returns: EngineeringServiceCategoryRow
      }
      engineering_catalog_save_service: {
        Args: {
          p_service_id: string | null
          p_expected_revision: number | null
          p_category_id: string
          p_code: string
          p_name: string
          p_short_description: string | null
          p_technical_description: string | null
          p_default_unit: string
          p_default_pricing_mode: string
          p_sort_order: number
        }
        Returns: EngineeringServiceRow
      }
      engineering_catalog_set_service_active: {
        Args: { p_service_id: string; p_active: boolean; p_expected_revision: number }
        Returns: EngineeringServiceRow
      }
      save_client_contact: {
        Args: {
          p_contact_id: string | null
          p_client_id: string
          p_name: string
          p_role: string | null
          p_department: string | null
          p_email: string | null
          p_phone: string | null
          p_whatsapp: string | null
          p_is_primary: boolean
          p_notes: string | null
          p_status: ClientStatus
        }
        Returns: ClientContact
      }
      record_client_contract_event: {
        Args: { p_contract_id: string; p_event_type: ContractEventType; p_summary: string; p_details?: Record<string, unknown> }
        Returns: ClientContractEvent
      }
      archive_client_contract: {
        Args: { p_contract_id: string }
        Returns: ClientContract
      }
      finalize_client_contract_document: {
        Args: { p_document_id: string }
        Returns: ClientContractDocument
      }
      mark_client_contract_document_failed: {
        Args: { p_document_id: string; p_reason: string }
        Returns: ClientContractDocument
      }
      discard_pending_quotation_attachment: {
        Args: {
          p_quotation_id: string
          p_expected_revision: number
        }
        Returns: Quotation
      }
      archive_quotation: {
        Args: { p_quotation_id: string }
        Returns: Quotation
      }
      unarchive_quotation: {
        Args: { p_quotation_id: string }
        Returns: Quotation
      }
      is_admin: { Args: never; Returns: boolean }
      approve_price: {
        Args: {
          p_catalog_item_id: string
          p_expected_decision_token: string
          p_source_quotation_item_id?: string | null
        }
        Returns: PriceList
      }
      inactivate_price: {
        Args: {
          p_catalog_item_id: string
          p_expected_decision_token: string
        }
        Returns: PriceList
      }
      price_decision_token: { Args: { p_catalog_item_id: string }; Returns: string }
      own_price_decision_token: { Args: { p_proposal_id: string }; Returns: string }
      approve_own_price_proposal: {
        Args: {
          p_proposal_id: string
          p_expected_decision_token: string
        }
        Returns: OwnPriceProposal
      }
      inactivate_own_price_proposal: {
        Args: {
          p_proposal_id: string
          p_expected_decision_token: string
          p_decision_notes?: string | null
        }
        Returns: OwnPriceProposal
      }
      get_own_price_proposals: {
        Args: {
          p_catalog_item_id?: string | null
          p_status?: OwnPriceStatus | null
        }
        Returns: OwnPriceProposalItem[]
      }
      save_quotation_draft: {
        Args: {
          p_quotation_id: string | null
          p_expected_updated_at: string | null
          p_expected_revision: number | null
          p_supplier_id: string
          p_reference_number: string | null
          p_received_at: string
          p_valid_until: string | null
          p_notes: string | null
          p_items: Array<{
            id?: string
            catalog_item_id: string | null
            supplier_description: string | null
            supplier_item_code: string | null
            unit_price: string
            notes: string | null
          }>
        }
        Returns: Quotation
      }
      set_user_role: {
        Args: { target_user_id: string; new_role: AppRole }
        Returns: undefined
      }
      create_financial_transaction: {
        Args: {
          p_description: string; p_transaction_date: string; p_competence_date: string
          p_movement_type: FinancialMovementType; p_amount: number | string
          p_category_id?: string | null; p_origin_account_id?: string | null
          p_destination_account_id?: string | null; p_party_id?: string | null
          p_cost_center_id?: string | null; p_service_line_id?: string | null
          p_payment_method_id?: string | null; p_due_date?: string | null
          p_payment_date?: string | null; p_notes?: string | null
          p_principal_amount?: number | string | null; p_interest_amount?: number | string | null
          p_idempotency_key?: string | null
        }
        Returns: string
      }
      settle_financial_transaction: {
        Args: { p_transaction_id: string; p_payment_date: string; p_payment_method_id?: string | null }
        Returns: undefined
      }
      cancel_financial_transaction: {
        Args: { p_transaction_id: string; p_reason?: string | null }
        Returns: undefined
      }
      update_financial_transaction: {
        Args: {
          p_transaction_id: string; p_description?: string | null
          p_transaction_date?: string | null; p_competence_date?: string | null
          p_movement_type?: FinancialMovementType | null; p_amount?: number | string | null
          p_category_id?: string | null; p_origin_account_id?: string | null
          p_destination_account_id?: string | null; p_party_id?: string | null
          p_cost_center_id?: string | null; p_service_line_id?: string | null
          p_payment_method_id?: string | null; p_due_date?: string | null
          p_payment_date?: string | null; p_notes?: string | null
          p_principal_amount?: number | string | null; p_interest_amount?: number | string | null
          p_expected_version?: number | null
        }
        Returns: undefined
      }
      finance_receivables_filtered_total: {
        Args: {
          p_search?: string | null
          p_due_date_from?: string | null
          p_due_date_to?: string | null
          p_overdue?: boolean | null
          p_status?: FinancialTransactionStatus | null
          p_person_id?: string | null
          p_category_name?: string | null
          p_account_id?: string | null
        }
        Returns: number | string
      }
      finance_payables_filtered_total: {
        Args: {
          p_search?: string | null
          p_due_date_from?: string | null
          p_due_date_to?: string | null
          p_overdue?: boolean | null
          p_status?: FinancialTransactionStatus | null
          p_person_id?: string | null
          p_category_name?: string | null
          p_account_id?: string | null
        }
        Returns: number | string
      }
      finance_receivables_filtered_settled_total: {
        Args: {
          p_search?: string | null
          p_due_date_from?: string | null
          p_due_date_to?: string | null
          p_overdue?: boolean | null
          p_status?: FinancialTransactionStatus | null
          p_person_id?: string | null
          p_category_name?: string | null
          p_account_id?: string | null
        }
        Returns: number | string
      }
      finance_payables_filtered_settled_total: {
        Args: {
          p_search?: string | null
          p_due_date_from?: string | null
          p_due_date_to?: string | null
          p_overdue?: boolean | null
          p_status?: FinancialTransactionStatus | null
          p_person_id?: string | null
          p_category_name?: string | null
          p_account_id?: string | null
        }
        Returns: number | string
      }
      cashflow_13_week_projection: {
        Args: { p_from?: string | null }
        Returns: Cashflow13WeekRow[]
      }
      cashflow_opening_balance: {
        Args: { p_date?: string; p_account_id?: string | null }
        Returns: { opening_balance: string }[]
      }
      get_cash_flow_statement: {
        Args: { p_from?: string | null; p_to?: string | null; p_cost_center_id?: string | null; p_service_line_id?: string | null }
        Returns: CashflowStatementRow[]
      }
      cashflow_summary: {
        Args: { p_from?: string | null; p_to?: string | null; p_account_id?: string | null; p_cost_center_id?: string | null; p_service_line_id?: string | null }
        Returns: CashflowSummaryRow[]
      }
      get_income_statement: {
        Args: { p_from?: string | null; p_to?: string | null; p_cost_center_id?: string | null; p_service_line_id?: string | null }
        Returns: IncomeStatementRow[]
      }
      get_expense_composition: {
        Args: {
          p_date_from?: string | null
          p_date_to?: string | null
          p_cost_center_id?: string | null
          p_service_line_id?: string | null
        }
        Returns: ExpenseCompositionRow[]
      }
      create_asset: {
        Args: {
          p_asset_code: string; p_name: string; p_description?: string | null
          p_category?: string | null; p_acquisition_date?: string
          p_acquisition_value?: number | string; p_residual_value?: number | string
          p_useful_life_months?: number; p_depreciation_start_date?: string | null
          p_location?: string | null; p_responsible?: string | null
          p_serial_number?: string | null; p_patrimony_number?: string | null
          p_notes?: string | null; p_asset_chart_account_id?: string | null
          p_accumulated_depreciation_account_id?: string | null
          p_depreciation_expense_account_id?: string | null
          p_cost_center_id?: string | null; p_service_line_id?: string | null
          p_party_id?: string | null; p_acquisition_transaction_id?: string | null
        }
        Returns: string
      }
      update_asset: {
        Args: {
          p_asset_id: string; p_name?: string | null; p_description?: string | null
          p_category?: string | null; p_location?: string | null
          p_responsible?: string | null; p_serial_number?: string | null
          p_patrimony_number?: string | null; p_notes?: string | null
          p_asset_chart_account_id?: string | null
          p_accumulated_depreciation_account_id?: string | null
          p_depreciation_expense_account_id?: string | null
          p_cost_center_id?: string | null; p_service_line_id?: string | null
          p_party_id?: string | null
        }
        Returns: undefined
      }
      dispose_asset: {
        Args: { p_asset_id: string; p_notes?: string | null }
        Returns: undefined
      }
      post_asset_depreciation: {
        Args: { p_asset_id: string; p_competence_period: string; p_amount?: number | string | null }
        Returns: string
      }
      get_balance_sheet: {
        Args: { p_as_of_date?: string }
        Returns: BalanceSheetRow[]
      }
      get_statement_of_changes_in_equity: {
        Args: { p_from?: string | null; p_to?: string | null }
        Returns: DmplRow[]
      }
      get_retained_earnings_statement: {
        Args: { p_from?: string | null; p_to?: string | null }
        Returns: DlpaRow[]
      }
      get_value_added_statement: {
        Args: { p_from?: string | null; p_to?: string | null }
        Returns: DvaRow[]
      }
      get_financial_dashboard: {
        Args: { p_from?: string | null; p_to?: string | null; p_as_of_date?: string | null; p_cost_center_id?: string | null; p_service_line_id?: string | null }
        Returns: Record<string, unknown>
      }
      create_manual_journal_adjustment: {
        Args: {
          p_entry_date: string; p_competence_date: string; p_description: string
          p_reference?: string | null; p_cost_center_id?: string | null
          p_service_line_id?: string | null; p_lines: Array<{
            chart_account_id: string; debit: number; credit: number; description?: string
          }>; p_idempotency_key?: string | null; p_justification?: string | null
        }
        Returns: string
      }
      submit_exam_quote: {
        Args: {
          p_quote_id: string | null
          p_expected_version: number | null
          p_status: ExamQuoteStatusDb
          p_revision_reason: string | null
          p_payload: Json
        }
        Returns: ExamQuoteRow
      }
      delete_exam_quote_draft: {
        Args: { p_quote_id: string }
        Returns: undefined
      }
      duplicate_exam_quote: {
        Args: { p_quote_id: string }
        Returns: ExamQuoteRow
      }
    }
    Enums: {
      app_role: AppRole
      client_status: ClientStatus
      client_type: ClientType
      adjustment_type: 'percentage' | 'fixed'
      margin_scope_type: 'global' | 'category' | 'item'
      price_status: PriceStatus
      quotation_status: QuotationStatus
      financial_account_class: FinancialAccountClass
      financial_nature: FinancialNature
      financial_current_class: FinancialCurrentClass
      financial_dfc_class: FinancialDfcClass
      financial_movement_type: FinancialMovementType
      financial_account_type: FinancialAccountType
      financial_transaction_status: FinancialTransactionStatus
      financial_asset_status: FinancialAssetStatus
      financial_asset_depreciation_method: FinancialAssetDepreciationMethod
      exam_quote_status: ExamQuoteStatusDb
      exam_quote_pricing_mode: ExamQuotePricingModeDb
      exam_quote_payment_method: ExamQuotePaymentMethodDb
      exam_category: ExamCategoryDb
    }
    CompositeTypes: Record<string, never>
  }
}
