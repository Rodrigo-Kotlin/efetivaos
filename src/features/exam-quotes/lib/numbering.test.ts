import { describe, expect, it } from 'vitest'

import {
  DEFAULT_NUMBER_PATTERN,
  isValidNumberPattern,
  nextLocalSequence,
  parseQuoteNumber,
  quoteFileName,
  renderNumberPattern,
} from './numbering'

describe('quote numbering', () => {
  it('renders the default pattern with padded sequence', () => {
    expect(renderNumberPattern(DEFAULT_NUMBER_PATTERN, { year: 2026, month: 12, sequence: 12 })).toBe('ORC-EX-2026-0012')
  })

  it('supports YY and MM tokens', () => {
    expect(renderNumberPattern('ORC-{YY}{MM}-{SEQ:3}', { year: 2026, month: 2, sequence: 7 })).toBe('ORC-2602-007')
  })

  it('rejects patterns without a single sequence token', () => {
    expect(isValidNumberPattern('ORC-{YYYY}')).toBe(false)
    expect(isValidNumberPattern('ORC-{YYYY}-{SEQ}-{SEQ}')).toBe(false)
    expect(isValidNumberPattern('ORC-{YYYY}-{SEQ:4}')).toBe(true)
    expect(isValidNumberPattern('ORC-{UNKNOWN}-{SEQ}')).toBe(false)
  })

  it('parses a number back into sequence, year and month', () => {
    expect(parseQuoteNumber('ORC-EX-2026-0012', DEFAULT_NUMBER_PATTERN)).toEqual({ sequence: 12, year: 2026, month: null })
    expect(parseQuoteNumber('ORC-2602-007', 'ORC-{YY}{MM}-{SEQ:3}')).toEqual({ sequence: 7, year: 2026, month: 2 })
    expect(parseQuoteNumber('INVALID', DEFAULT_NUMBER_PATTERN)).toBeNull()
  })

  it('computes the next sequence for the same year', () => {
    const existing = ['ORC-EX-2026-0001', 'ORC-EX-2026-0007', 'ORC-EX-2025-0099']
    expect(nextLocalSequence(existing, DEFAULT_NUMBER_PATTERN, { year: 2026, month: 12 })).toBe(8)
  })

  it('ignores other series when allocating the next number', () => {
    expect(nextLocalSequence([], DEFAULT_NUMBER_PATTERN, { year: 2026, month: 1 })).toBe(1)
  })

  it('builds a standardized, accent-free file name', () => {
    expect(quoteFileName('ORC-EX-2026-0001', 'Indústria Exemplo Alfa Ltda')).toBe(
      'ORCAMENTO-EXAMES-ORC-EX-2026-0001-INDUSTRIA-EXEMPLO-ALFA-LTDA.pdf',
    )
  })
})
