const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export function isValidSupabasePublicConfig(urlValue?: string, keyValue?: string): boolean {
  if (!urlValue || !keyValue) return false

  let url: URL
  try {
    url = new URL(urlValue)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.search || url.hash) {
    return false
  }

  if (/^sb_secret_/i.test(keyValue)) return false
  if (/^sb_publishable_[a-z0-9_-]+$/i.test(keyValue)) return true

  const segments = keyValue.split('.')
  if (segments.length !== 3 || !segments[1]) return false
  try {
    const payload = segments[1].replace(/-/g, '+').replace(/_/g, '/')
    const decoded = atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='))
    const claims = JSON.parse(decoded) as { role?: unknown }
    return claims.role === 'anon'
  } catch {
    return false
  }
}

export const env = {
  supabaseUrl,
  supabaseAnonKey,
}

export const isSupabaseConfigured = isValidSupabasePublicConfig(supabaseUrl, supabaseAnonKey)
