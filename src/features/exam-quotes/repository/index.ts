import { requireExamQuoteRepository, EXAM_QUOTE_REPOSITORY_MODE } from '@/features/exam-quotes/repository/repository-mode'
import * as local from '@/features/exam-quotes/repository/local-repository'
import * as server from '@/features/exam-quotes/repository/supabase-repository'
import type {
  ExamCatalogItem,
  ExamCatalogItemInput,
  ExamQuote,
  ExamQuoteFilters,
  ExamQuoteRevision,
  ExamQuoteSaveInput,
  ExamQuoteSettings,
} from '@/features/exam-quotes/types'

// ---------------------------------------------------------------------------
// Exam quote repository facade.
//
// The UI imports only this module. Reads are asynchronous in every mode so the
// Supabase implementation is a drop-in replacement for the demonstration one.
// In `unavailable` mode every operation fails loudly instead of silently
// writing to localStorage.
// ---------------------------------------------------------------------------

export {
  EXAM_QUOTE_REPOSITORY_MODE,
  isExamQuoteDemoMode,
  isExamQuoteRepositoryUnavailable,
} from '@/features/exam-quotes/repository/repository-mode'
export type { ExamQuoteRepositoryMode } from '@/features/exam-quotes/repository/repository-mode'

const useServer = EXAM_QUOTE_REPOSITORY_MODE === 'supabase'

export function nextCatalogCode(catalog: ExamCatalogItem[]): string {
  return local.nextCatalogCode(catalog)
}

export async function readExamQuoteSettings(): Promise<ExamQuoteSettings> {
  requireExamQuoteRepository()
  return useServer ? server.readExamQuoteSettings() : local.readExamQuoteSettings()
}

export async function saveExamQuoteSettings(settings: ExamQuoteSettings): Promise<ExamQuoteSettings> {
  requireExamQuoteRepository()
  return useServer ? server.saveExamQuoteSettings(settings) : local.saveExamQuoteSettings(settings)
}

export async function listExamCatalogItems(options?: { includeInactive?: boolean }): Promise<ExamCatalogItem[]> {
  requireExamQuoteRepository()
  return useServer ? server.listExamCatalogItems(options) : local.listExamCatalogItems(options)
}

export async function saveExamCatalogItem(
  input: ExamCatalogItemInput,
): Promise<ExamCatalogItem> {
  requireExamQuoteRepository()
  return useServer ? server.saveExamCatalogItem(input) : local.saveExamCatalogItem(input)
}

export async function approveExamCatalogItemPrice(id: string): Promise<ExamCatalogItem> {
  requireExamQuoteRepository()
  return useServer ? server.approveExamCatalogItemPrice(id) : local.approveExamCatalogItemPrice(id)
}

export async function listExamQuotes(filters?: ExamQuoteFilters): Promise<ExamQuote[]> {
  requireExamQuoteRepository()
  return useServer ? server.listExamQuotes(filters) : local.listExamQuotes(filters)
}

export async function getExamQuote(id: string): Promise<ExamQuote | null> {
  requireExamQuoteRepository()
  return useServer ? server.getExamQuote(id) : local.getExamQuote(id)
}

export async function listExamQuoteRevisions(quoteId: string): Promise<ExamQuoteRevision[]> {
  requireExamQuoteRepository()
  return useServer ? server.listExamQuoteRevisions(quoteId) : local.listExamQuoteRevisions(quoteId)
}

export async function saveExamQuote(input: ExamQuoteSaveInput): Promise<ExamQuote> {
  requireExamQuoteRepository()
  return useServer ? server.saveExamQuote(input) : local.saveExamQuote(input)
}

export async function duplicateExamQuote(id: string): Promise<ExamQuote> {
  requireExamQuoteRepository()
  return useServer ? server.duplicateExamQuote(id) : local.duplicateExamQuote(id)
}

export async function deleteExamQuoteDraft(id: string): Promise<void> {
  requireExamQuoteRepository()
  return useServer ? server.deleteExamQuoteDraft(id) : local.deleteExamQuoteDraft(id)
}

/** Demo-only. Server mode intentionally has no "reset all data" operation. */
export async function resetLocalRepository(): Promise<local.ExamQuoteStoreState> {
  if (!isDemoMode()) {
    throw new Error('Restaurar dados de demonstração não está disponível quando os orçamentos são gravados no servidor.')
  }
  return local.resetLocalRepository()
}

function isDemoMode(): boolean {
  return EXAM_QUOTE_REPOSITORY_MODE === 'local-demo'
}
