import { describe, expect, it } from 'vitest'

import { isValidSupabasePublicConfig } from './env'

function anonKey(role: string) {
  const payload = btoa(JSON.stringify({ role })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `header.${payload}.signature`
}

describe('shared Supabase public configuration validation', () => {
  it('accepts an HTTPS project URL and an anonymous JWT', () => {
    expect(isValidSupabasePublicConfig('https://project.supabase.co', anonKey('anon'))).toBe(true)
  })

  it('accepts a Supabase publishable key', () => {
    expect(isValidSupabasePublicConfig('https://project.supabase.co', 'sb_publishable_publicvalue')).toBe(true)
  })

  it.each([
    ['missing URL', undefined, anonKey('anon')],
    ['malformed URL', 'https://', anonKey('anon')],
    ['non-HTTPS URL', 'http://localhost:54321', anonKey('anon')],
    ['URL credentials', 'https://user:pass@project.supabase.co', anonKey('anon')],
    ['secret API key', 'https://project.supabase.co', 'sb_secret_not-for-browser'],
    ['service-role JWT', 'https://project.supabase.co', anonKey('service_role')],
    ['unknown opaque key', 'https://project.supabase.co', 'not-a-public-key'],
  ])('rejects %s', (_label, url, key) => {
    expect(isValidSupabasePublicConfig(url, key)).toBe(false)
  })
})
