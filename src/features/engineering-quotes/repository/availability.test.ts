import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  calls: [] as string[],
  failingTable: null as string | null,
  failure: null as { code: string; message: string } | null,
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      state.calls.push(table)
      const query = {
        select: () => query,
        limit: async () => ({
          data: [],
          error: state.failingTable === table ? state.failure : null,
        }),
      }
      return query
    },
  },
}))

describe('Engineering schema availability check', () => {
  beforeEach(() => {
    vi.resetModules()
    state.calls = []
    state.failingTable = null
    state.failure = null
  })

  it('checks every table used by the operational repository without reading rows', async () => {
    const { verifyEngineeringSchemaAvailability } = await import('./availability')
    await verifyEngineeringSchemaAvailability()

    expect(state.calls.sort()).toEqual([
      'engineering_proposal_items',
      'engineering_proposal_revisions',
      'engineering_proposal_sections',
      'engineering_proposals',
      'engineering_service_categories',
      'engineering_services',
    ])
  })

  it('fails closed with a friendly message when the schema is missing', async () => {
    state.failingTable = 'engineering_proposals'
    state.failure = { code: 'PGRST205', message: 'Could not find table in schema cache' }
    const { ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE, verifyEngineeringSchemaAvailability } = await import('./availability')

    await expect(verifyEngineeringSchemaAvailability()).rejects.toThrow(ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE)
  })

  it('allows retry after a transient check failure', async () => {
    state.failingTable = 'engineering_proposals'
    state.failure = { code: 'PGRST205', message: 'Could not find table in schema cache' }
    const { verifyEngineeringSchemaAvailability } = await import('./availability')
    await expect(verifyEngineeringSchemaAvailability()).rejects.toThrow()

    state.failingTable = null
    state.failure = null
    await expect(verifyEngineeringSchemaAvailability()).resolves.toBeUndefined()
  })
})
