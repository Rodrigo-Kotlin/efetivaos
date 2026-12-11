import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'

import { getProfile } from '@/features/auth/auth.service'
import { AuthContext } from '@/features/auth/auth-context'
import { isSupabaseConfigured } from '@/lib/env'
import { supabase } from '@/lib/supabase'
import type { Profile } from '@/types/database'

const isLocalDemoAuth =
  import.meta.env.DEV && import.meta.env.VITE_EXAM_QUOTE_REPOSITORY?.trim() === 'local-demo'

const DEMO_USER_ID = '11111111-1111-1111-1111-111111111111'
const DEMO_TIMESTAMP = '2026-12-11T00:00:00.000Z'

// This session is intentionally available only in Vite development builds
// explicitly pinned to the local demonstration repository. Production builds
// always use Supabase Auth and never receive an implicit authenticated session.
const DEMO_SESSION = {
  access_token: 'local-demo-access-token',
  token_type: 'bearer',
  expires_in: 60 * 60 * 8,
  expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 8,
  refresh_token: 'local-demo-refresh-token',
  user: {
    id: DEMO_USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'comercial@efetiva.local',
    phone: '',
    app_metadata: { provider: 'local-demo', providers: ['local-demo'] },
    user_metadata: { full_name: 'Comercial Demonstração' },
    identities: [],
    created_at: DEMO_TIMESTAMP,
    updated_at: DEMO_TIMESTAMP,
  },
} as unknown as Session

const DEMO_PROFILE: Profile = {
  id: DEMO_USER_ID,
  full_name: 'Comercial Demonstração',
  role: 'admin',
  active: true,
  created_at: DEMO_TIMESTAMP,
  created_by: null,
  updated_at: DEMO_TIMESTAMP,
  updated_by: null,
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(isLocalDemoAuth ? DEMO_SESSION : null)
  const [loading, setLoading] = useState(!isLocalDemoAuth && isSupabaseConfigured)

  useEffect(() => {
    if (isLocalDemoAuth || !isSupabaseConfigured) return

    let mounted = true
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session)
        setLoading(false)
      }
    })

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setLoading(false)
    })

    return () => {
      mounted = false
      data.subscription.unsubscribe()
    }
  }, [])

  const profileQuery = useQuery({
    queryKey: ['profile', session?.user.id],
    queryFn: () => getProfile(session!.user.id),
    enabled: Boolean(session?.user.id) && !isLocalDemoAuth,
  })

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile: isLocalDemoAuth ? DEMO_PROFILE : profileQuery.data ?? null,
        loading: loading || (!isLocalDemoAuth && Boolean(session) && profileQuery.isPending),
        profileError: isLocalDemoAuth ? null : profileQuery.error,
        refreshProfile: isLocalDemoAuth ? async () => DEMO_PROFILE : profileQuery.refetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
