import { isSupabaseConfigured } from '@/lib/env'

export type EngineeringRepositoryMode = 'supabase' | 'local-demo' | 'unavailable'

const HML_PROJECT_REF = 'xktbqykxmfuuzepfnjns'

function isEngineeringHmlConfigured(): boolean {
  if (!isSupabaseConfigured) return false

  try {
    const url = new URL(import.meta.env.VITE_SUPABASE_URL.trim())
    return url.protocol === 'https:' && url.hostname === `${HML_PROJECT_REF}.supabase.co`
  } catch {
    return false
  }
}

function resolveMode(): EngineeringRepositoryMode {
  const explicit = import.meta.env.VITE_ENGINEERING_REPOSITORY?.trim()

  // Demo data is opt-in and only available when no Supabase URL is configured.
  // This prevents a typo or production URL from silently changing the HML target.
  if (explicit === 'local-demo') {
    return import.meta.env.DEV && !import.meta.env.VITE_SUPABASE_URL?.trim() ? 'local-demo' : 'unavailable'
  }
  if (explicit === 'unavailable') return 'unavailable'
  if (explicit === 'supabase') return isEngineeringHmlConfigured() ? 'supabase' : 'unavailable'
  if (isSupabaseConfigured) return 'unavailable'
  if (import.meta.env.DEV) return 'local-demo'
  return 'unavailable'
}

export const ENGINEERING_REPOSITORY_MODE = resolveMode()

export function requireEngineeringRepository(): void {
  if (ENGINEERING_REPOSITORY_MODE === 'unavailable') {
    throw new Error(
      'Persistência da Engenharia indisponível. Para HML, configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY da xktbqykxmfuuzepfnjns e defina VITE_ENGINEERING_REPOSITORY=supabase.',
    )
  }
}

export function isEngineeringDemoMode(): boolean {
  return ENGINEERING_REPOSITORY_MODE === 'local-demo'
}
