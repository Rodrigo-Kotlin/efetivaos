import { isSupabaseConfigured } from '@/lib/env'

export type EngineeringRepositoryMode = 'supabase' | 'local-demo' | 'unavailable'

export function resolveEngineeringRepositoryMode(options: {
  explicit?: string
  supabaseConfigured: boolean
  development: boolean
}): EngineeringRepositoryMode {
  const { explicit, supabaseConfigured, development } = options

  // Local demo is only an explicit developer choice without operational credentials.
  if (explicit === 'local-demo') {
    return development && !supabaseConfigured ? 'local-demo' : 'unavailable'
  }
  if (explicit === 'unavailable') return 'unavailable'
  if (supabaseConfigured) return 'supabase'
  return 'unavailable'
}

export const ENGINEERING_REPOSITORY_MODE: EngineeringRepositoryMode = resolveEngineeringRepositoryMode({
  explicit: import.meta.env.VITE_ENGINEERING_REPOSITORY?.trim(),
  supabaseConfigured: isSupabaseConfigured,
  development: import.meta.env.DEV,
})

export function requireEngineeringRepository(): void {
  if (ENGINEERING_REPOSITORY_MODE === 'unavailable') {
    throw new Error(
      'Persistência da Engenharia indisponível. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY públicos válidos do ambiente EfetivaOS.',
    )
  }
}

export function isEngineeringDemoMode(): boolean {
  return ENGINEERING_REPOSITORY_MODE === 'local-demo'
}
