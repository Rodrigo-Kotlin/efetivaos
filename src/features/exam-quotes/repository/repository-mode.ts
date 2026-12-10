import { isSupabaseConfigured } from '@/lib/env'

// ---------------------------------------------------------------------------
// Repository mode resolver.
//
// The exam quote module must never fall back silently to localStorage when a
// server repository was expected. Three explicit modes exist:
//
//   supabase   - authoritative server persistence (requires VITE_SUPABASE_*).
//   local-demo - browser-only demonstration data (development/tests only).
//   unavailable- no persistence available; every operation fails loudly.
//
// VITE_EXAM_QUOTE_REPOSITORY can pin a mode. The Playwright homologation
// harness pins `local-demo` because it installs fake Supabase credentials.
// ---------------------------------------------------------------------------

export type ExamQuoteRepositoryMode = 'supabase' | 'local-demo' | 'unavailable'

function resolveMode(): ExamQuoteRepositoryMode {
  const explicit = import.meta.env.VITE_EXAM_QUOTE_REPOSITORY?.trim()

  if (explicit === 'local-demo') return 'local-demo'
  if (explicit === 'unavailable') return 'unavailable'
  if (explicit === 'supabase') return isSupabaseConfigured ? 'supabase' : 'unavailable'

  if (isSupabaseConfigured) return 'supabase'
  return import.meta.env.DEV ? 'local-demo' : 'unavailable'
}

export const EXAM_QUOTE_REPOSITORY_MODE: ExamQuoteRepositoryMode = resolveMode()

export function isExamQuoteDemoMode(): boolean {
  return EXAM_QUOTE_REPOSITORY_MODE === 'local-demo'
}

export function isExamQuoteRepositoryUnavailable(): boolean {
  return EXAM_QUOTE_REPOSITORY_MODE === 'unavailable'
}

export function requireExamQuoteRepository(): void {
  if (EXAM_QUOTE_REPOSITORY_MODE === 'unavailable') {
    throw new Error(
      'Persistência dos orçamentos de exames indisponível. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para gravar no servidor.',
    )
  }
}
