import { describe, expect, it } from 'vitest'

import {
  isExamQuoteConflictError,
  isExamQuoteTimeoutError,
} from '@/features/exam-quotes/repository/supabase-repository'

describe('exam quote write error classification', () => {
  it('identifies optimistic concurrency conflicts without treating them as retries', () => {
    expect(isExamQuoteConflictError({ code: '40001', message: 'versão desatualizada' })).toBe(true)
    expect(isExamQuoteTimeoutError({ code: '40001', message: 'versão desatualizada' })).toBe(false)
  })

  it('identifies an upstream timeout separately from a database conflict', () => {
    expect(isExamQuoteTimeoutError(new Error('upstream request timeout'))).toBe(true)
    expect(isExamQuoteTimeoutError({ code: 'TIMEOUT', message: 'resultado indeterminado' })).toBe(true)
    expect(isExamQuoteConflictError({ code: 'TIMEOUT', message: 'resultado indeterminado' })).toBe(false)
  })

  it('does not classify validation or permission failures as transport uncertainty', () => {
    expect(isExamQuoteTimeoutError({ code: '22023', message: 'motivo obrigatório' })).toBe(false)
    expect(isExamQuoteTimeoutError({ code: '42501', message: 'não autorizado' })).toBe(false)
  })
})
