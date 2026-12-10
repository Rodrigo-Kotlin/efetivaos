// ---------------------------------------------------------------------------
// Repository mode marker.
//
// The exam quote module is currently backed by a browser-only demonstration
// repository. When a Supabase repository is introduced, this marker must be
// switched explicitly in the same change that starts persisting on the server.
// Keeping it in one place prevents a production-looking screen from silently
// saving to localStorage.
// ---------------------------------------------------------------------------

export const EXAM_QUOTE_REPOSITORY_MODE = 'local-demo' as const

export type ExamQuoteRepositoryMode = typeof EXAM_QUOTE_REPOSITORY_MODE

export function isExamQuoteDemoMode(): boolean {
  return EXAM_QUOTE_REPOSITORY_MODE === 'local-demo'
}
