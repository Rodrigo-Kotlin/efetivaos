import { describe, expect, it } from 'vitest'

import { resolveEngineeringRepositoryMode } from './repository-mode'

describe('Engineering repository mode selection', () => {
  it('uses the configured shared Supabase project without a project-ref pin', () => {
    expect(resolveEngineeringRepositoryMode({
      supabaseConfigured: true,
      development: false,
    })).toBe('supabase')
  })

  it('keeps a missing Supabase configuration unavailable outside explicit local demo', () => {
    expect(resolveEngineeringRepositoryMode({
      supabaseConfigured: false,
      development: true,
    })).toBe('unavailable')
    expect(resolveEngineeringRepositoryMode({
      supabaseConfigured: false,
      development: false,
    })).toBe('unavailable')
  })

  it('allows local demo only when explicitly selected in development without shared Supabase credentials', () => {
    expect(resolveEngineeringRepositoryMode({
      explicit: 'local-demo',
      supabaseConfigured: false,
      development: true,
    })).toBe('local-demo')
    expect(resolveEngineeringRepositoryMode({
      explicit: 'local-demo',
      supabaseConfigured: true,
      development: true,
    })).toBe('unavailable')
    expect(resolveEngineeringRepositoryMode({
      explicit: 'local-demo',
      supabaseConfigured: false,
      development: false,
    })).toBe('unavailable')
  })

  it('supports an explicit fail-closed override', () => {
    expect(resolveEngineeringRepositoryMode({
      explicit: 'unavailable',
      supabaseConfigured: true,
      development: true,
    })).toBe('unavailable')
  })
})
