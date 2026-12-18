import { describe, expect, it } from 'vitest'

import { engineeringRepository } from './index'
import { ENGINEERING_REPOSITORY_MODE } from './repository-mode'

describe('engineering repository facade', () => {
  it('declares an explicit persistence mode', () => {
    expect(['supabase', 'local-demo', 'unavailable']).toContain(ENGINEERING_REPOSITORY_MODE)
  })

  it('keeps the local demonstration repository asynchronous and CRUD-capable', async () => {
    if (ENGINEERING_REPOSITORY_MODE !== 'local-demo') return
    const before = await engineeringRepository.listProposals({ search: 'LTCAT' })
    expect(before.length).toBeGreaterThan(0)
    const saved = await engineeringRepository.saveDraft({ title: 'Rascunho de integração', kind: 'objective' })
    expect(saved.status).toBe('draft')
    const loaded = await engineeringRepository.getProposal(saved.id)
    expect(loaded?.title).toBe('Rascunho de integração')
    const revisions = await engineeringRepository.listRevisions(saved.id)
    expect(revisions.length).toBeGreaterThan(0)
  })

  it('rejects an existing draft save without the expected timestamp', async () => {
    if (ENGINEERING_REPOSITORY_MODE !== 'local-demo') return
    const saved = await engineeringRepository.saveDraft({ title: 'CAS demonstrativo', kind: 'objective' })
    await expect(engineeringRepository.saveDraft({ id: saved.id, title: 'CAS sem versão', kind: 'objective' })).rejects.toThrow('alterada em outra tela')
    await expect(engineeringRepository.saveDraft({ id: saved.id, expectedUpdatedAt: '2000-01-01T00:00:00.000Z', title: 'CAS antigo', kind: 'objective' })).rejects.toThrow('alterada em outra tela')
    const current = await engineeringRepository.getProposal(saved.id)
    expect(current?.title).toBe('CAS demonstrativo')
  })

  it('allows only one winner for two saves using the same expected timestamp', async () => {
    if (ENGINEERING_REPOSITORY_MODE !== 'local-demo') return
    const saved = await engineeringRepository.saveDraft({ title: 'CAS concorrente', kind: 'objective' })
    const attempts = await Promise.allSettled([
      engineeringRepository.saveDraft({ id: saved.id, expectedUpdatedAt: saved.expectedUpdatedAt, title: 'Primeiro vencedor', kind: 'objective' }),
      engineeringRepository.saveDraft({ id: saved.id, expectedUpdatedAt: saved.expectedUpdatedAt, title: 'Segundo concorrente', kind: 'objective' }),
    ])
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1)
    expect(attempts.filter((attempt) => attempt.status === 'rejected')).toHaveLength(1)
  })
})
