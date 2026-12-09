import type { ExamCatalogItem, ExamQuoteSettings } from '@/features/exam-quotes/types'
import { DEFAULT_NUMBER_PATTERN } from '@/features/exam-quotes/lib/numbering'

// ---------------------------------------------------------------------------
// Sample settings.
//
// Institutional contact data was taken from an official Efetiva exam quote
// found in the owner's Downloads folder ("Orçamento 09.12.26.pdf"). The exact
// Transglobal model referenced by the brief was not present in the repository.
// All values are editable in the settings screen and must be confirmed before
// production use. CNPJ is intentionally left blank because it was not present
// in the available reference and must not be invented.
// ---------------------------------------------------------------------------

export const DEFAULT_EXAM_QUOTE_SETTINGS: ExamQuoteSettings = {
  id: 'default',
  companyName: 'Efetiva Segurança e Saúde do Trabalho',
  legalName: '',
  taxId: '',
  address: 'Travessa Moraes Sarmento, 601-A, Santa Clara, Santarém - PA',
  phone: '(93) 98122-7156',
  email: 'contato@efetivasst.com.br',
  schedulingPhone: '(93) 99454-7775',
  schedulingEmail: 'contato@efetivasst.com.br',
  businessHours: 'Segunda a sexta-feira, das 07h00 às 12h00 e das 14h00 às 17h00.',
  institutionalText:
    'A Efetiva Segurança e Saúde do Trabalho atua em Santarém/PA apoiando empresas no cumprimento das exigências de saúde e segurança do trabalho, com atendimento humanizado e laudos emitidos por profissionais habilitados.',
  defaultIntroText:
    'Apresentamos a seguir a proposta de exames ocupacionais elaborada para atender à necessidade da empresa, observadas as exigências legais aplicáveis e o escopo informado.',
  defaultNotes:
    'Valores sujeitos a alteração conforme demanda específica ou necessidade de exames complementares adicionais. Exames que não exigem jejum podem ser agendados nos períodos da manhã ou da tarde, conforme disponibilidade. O prazo de entrega dos laudos varia conforme o tipo de exame realizado.',
  defaultPaymentTerms: 'À vista, Pix ou faturamento, conforme condições acordadas entre as partes.',
  defaultSpecialConditions:
    'Para melhor organização, solicitamos que o agendamento seja feito com antecedência. Caso necessário, a via física do ASO poderá ser retirada diretamente na recepção da clínica.',
  defaultValidityDays: 30,
  numberPattern: DEFAULT_NUMBER_PATTERN,
  logoDataUrl: null,
  clinicImages: [],
  includeInstitutionalPageDefault: false,
  updatedAt: '2026-12-09T12:00:00.000Z',
}

type CatalogSeed = Pick<
  ExamCatalogItem,
  'code' | 'description' | 'category' | 'unitPriceCents' | 'deliveryDays' | 'sortOrder'
>

// Prices and delivery windows are EXAMPLE data extracted/adapted from the
// available Efetiva quote. They are not a binding price list and must be
// reviewed by the administrative team before production use.
export const EXAM_CATALOG_SEED: CatalogSeed[] = [
  { code: 'EXA-001', description: 'Exame clínico ocupacional — ASO', category: 'clinico', unitPriceCents: 5000, deliveryDays: 3, sortOrder: 10 },
  { code: 'EXA-002', description: 'Audiometria tonal', category: 'audiometria', unitPriceCents: 5000, deliveryDays: 3, sortOrder: 20 },
  { code: 'EXA-003', description: 'Acuidade visual', category: 'oftalmologia', unitPriceCents: 6000, deliveryDays: 3, sortOrder: 30 },
  { code: 'EXA-004', description: 'Avaliação psicossocial', category: 'psicossocial', unitPriceCents: 10000, deliveryDays: 5, sortOrder: 40 },
  { code: 'EXA-005', description: 'Espirometria', category: 'espirometria', unitPriceCents: 6000, deliveryDays: 3, sortOrder: 50 },
  { code: 'EXA-006', description: 'Hemograma completo', category: 'laboratorio', unitPriceCents: 2500, deliveryDays: 2, sortOrder: 60 },
  { code: 'EXA-007', description: 'Glicemia de jejum', category: 'laboratorio', unitPriceCents: 2000, deliveryDays: 2, sortOrder: 70 },
  { code: 'EXA-008', description: 'Radiografia de tórax — OIT', category: 'imagem', unitPriceCents: 8000, deliveryDays: 3, sortOrder: 80 },
  { code: 'EXA-009', description: 'Radiografia de coluna lombossacra', category: 'imagem', unitPriceCents: 8000, deliveryDays: 3, sortOrder: 90 },
  { code: 'EXA-010', description: 'Eletrocardiograma — ECG', category: 'cardiologia', unitPriceCents: 5000, deliveryDays: 3, sortOrder: 100 },
  { code: 'EXA-011', description: 'Eletroencefalograma — EEG', category: 'neurologia', unitPriceCents: 10000, deliveryDays: 5, sortOrder: 110 },
  { code: 'EXA-012', description: 'Triglicerídeos', category: 'laboratorio', unitPriceCents: 2900, deliveryDays: 2, sortOrder: 120 },
  { code: 'EXA-013', description: 'Tipagem sanguínea e fator RH', category: 'laboratorio', unitPriceCents: 6000, deliveryDays: 2, sortOrder: 130 },
  { code: 'EXA-014', description: 'Colesterol total', category: 'laboratorio', unitPriceCents: 2500, deliveryDays: 2, sortOrder: 140 },
]

export const PROGRAM_TEMPLATES = [
  'PAE — Plano de Atendimento a Emergências',
  'PEI — Plano de Emergência Individual',
  'PCA — Plano de Controle Ambiental',
  'PPR — Programa de Proteção Respiratória',
  'PGRS — Plano de Gerenciamento de Resíduos',
  'PGR — Programa de Gerenciamento de Riscos',
] as const

export const SAMPLE_CLIENT_OPTIONS = [
  {
    id: 'sample-client-alfa',
    legalName: 'Indústria Exemplo Alfa Ltda',
    taxId: '11222333000181',
    email: 'contato@alfa.exemplo',
    phone: '93999990001',
    address: 'Rodovia Exemplo, 100 — Santarém/PA',
    source: 'sample' as const,
  },
  {
    id: 'sample-client-beta',
    legalName: 'Transportadora Exemplo Beta',
    taxId: '',
    email: 'comercial@beta.exemplo',
    phone: '93999990002',
    address: 'Avenida Exemplo, 250 — Santarém/PA',
    source: 'sample' as const,
  },
  {
    id: 'sample-client-gama',
    legalName: 'Clínica Exemplo Gama',
    taxId: '45723174000110',
    email: 'rh@gama.exemplo',
    phone: '93999990003',
    address: 'Travessa Exemplo, 30 — Santarém/PA',
    source: 'sample' as const,
  },
]
