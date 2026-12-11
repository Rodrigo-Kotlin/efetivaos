import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { listClients } from '@/features/crm/api/clients-api'
import { useClientLists } from '@/features/crm/queries/client-queries'
import {
  deleteExamQuoteDraft,
  duplicateExamQuote,
  getExamQuote,
  listExamCatalogItems,
  listExamQuoteRevisions,
  listExamQuotes,
  readExamQuoteSettings,
  resetLocalRepository,
  saveExamCatalogItem,
  saveExamQuote,
  saveExamQuoteSettings,
  approveExamCatalogItemPrice,
} from '@/features/exam-quotes/repository'
import { SAMPLE_CLIENT_OPTIONS } from '@/features/exam-quotes/seed/defaults'
import type {
  ExamCatalogItemInput,
  ExamQuote,
  ExamQuoteClientOption,
  ExamQuoteFilters,
  ExamQuoteSaveInput,
  ExamQuoteSettings,
} from '@/features/exam-quotes/types'

export const examQuoteKeys = {
  all: ['exam-quotes'] as const,
  lists: () => [...examQuoteKeys.all, 'list'] as const,
  list: (filters?: ExamQuoteFilters) => [...examQuoteKeys.lists(), filters ?? {}] as const,
  detail: (id: string) => [...examQuoteKeys.all, 'detail', id] as const,
  revisions: (id: string) => [...examQuoteKeys.all, 'revisions', id] as const,
  catalog: (includeInactive: boolean) => [...examQuoteKeys.all, 'catalog', includeInactive] as const,
  settings: () => [...examQuoteKeys.all, 'settings'] as const,
  clients: () => [...examQuoteKeys.all, 'clients'] as const,
}

export function useExamQuotes(filters?: ExamQuoteFilters) {
  return useQuery({
    queryKey: examQuoteKeys.list(filters),
    queryFn: () => listExamQuotes(filters),
    staleTime: 10_000,
  })
}

export function useExamQuote(id: string | undefined) {
  return useQuery({
    queryKey: examQuoteKeys.detail(id ?? ''),
    queryFn: () => getExamQuote(id!),
    staleTime: 10_000,
    enabled: Boolean(id),
  })
}

export function useExamQuoteRevisions(id: string | undefined) {
  return useQuery({
    queryKey: examQuoteKeys.revisions(id ?? ''),
    queryFn: () => listExamQuoteRevisions(id!),
    enabled: Boolean(id),
  })
}

export function useExamCatalog(includeInactive = false) {
  return useQuery({
    queryKey: examQuoteKeys.catalog(includeInactive),
    queryFn: () => listExamCatalogItems({ includeInactive }),
    staleTime: 30_000,
  })
}

export function useExamQuoteSettings() {
  return useQuery({
    queryKey: examQuoteKeys.settings(),
    queryFn: () => readExamQuoteSettings(),
    staleTime: 30_000,
  })
}

export function useExamClientOptions() {
  const clientsQuery = useClientLists({})
  const fromCrm: ExamQuoteClientOption[] = (clientsQuery.data ?? []).map((client) => ({
    id: client.id,
    legalName: client.legal_name,
    taxId: client.tax_id ?? '',
    email: client.email ?? '',
    phone: client.phone ?? '',
    address: [client.street, client.number, client.district, client.city, client.state]
      .filter(Boolean)
      .join(', '),
    source: 'crm' as const,
  }))
  return {
    data: [...fromCrm, ...SAMPLE_CLIENT_OPTIONS],
    isLoading: clientsQuery.isLoading,
    crmError: clientsQuery.isError,
  }
}

/** Kept next to the hooks so an eventual server mode can reuse the same error surface. */
export async function fetchCrmClientOptions(): Promise<ExamQuoteClientOption[]> {
  const result = await listClients({ status: 'active' })
  return result.data.map((client) => ({
    id: client.id,
    legalName: client.legal_name,
    taxId: client.tax_id ?? '',
    email: client.email ?? '',
    phone: client.phone ?? '',
    address: [client.street, client.number, client.district, client.city, client.state]
      .filter(Boolean)
      .join(', '),
    source: 'crm' as const,
  }))
}

function useInvalidateExamQuotes() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: examQuoteKeys.all })
  }
}

export function useSaveExamQuote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ExamQuoteSaveInput) => saveExamQuote(input),
    onSuccess: (quote) => {
      queryClient.setQueryData(examQuoteKeys.detail(quote.id), quote)
      void queryClient.invalidateQueries({ queryKey: examQuoteKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: examQuoteKeys.revisions(quote.id) })
    },
  })
}

export function useDuplicateExamQuote() {
  const invalidate = useInvalidateExamQuotes()
  return useMutation({
    mutationFn: (id: string) => duplicateExamQuote(id),
    onSuccess: () => invalidate(),
  })
}

export function useDeleteExamQuoteDraft() {
  const invalidate = useInvalidateExamQuotes()
  return useMutation({
    mutationFn: (id: string) => deleteExamQuoteDraft(id),
    onSuccess: () => invalidate(),
  })
}

export function useSaveExamCatalogItem() {
  const invalidate = useInvalidateExamQuotes()
  return useMutation({
    mutationFn: (input: ExamCatalogItemInput) =>
      saveExamCatalogItem(input),
    onSuccess: () => invalidate(),
  })
}

export function useApproveExamCatalogItemPrice() {
  const invalidate = useInvalidateExamQuotes()
  return useMutation({
    mutationFn: (id: string) => approveExamCatalogItemPrice(id),
    onSuccess: () => invalidate(),
  })
}

export function useSaveExamQuoteSettings() {
  const invalidate = useInvalidateExamQuotes()
  return useMutation({
    mutationFn: (settings: ExamQuoteSettings) => saveExamQuoteSettings(settings),
    onSuccess: () => invalidate(),
  })
}

export function useResetExamQuoteDemoData() {
  const invalidate = useInvalidateExamQuotes()
  return useMutation({
    mutationFn: () => resetLocalRepository(),
    onSuccess: () => invalidate(),
  })
}

/** Exposed for tests and for the future server repository switch. */
export type { ExamQuote }
