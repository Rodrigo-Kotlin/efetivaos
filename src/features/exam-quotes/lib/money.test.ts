import { describe, expect, it } from 'vitest'

import { centsToInput, formatCents, formatCentsPlain, parseCents, sumCents } from './money'

describe('money helpers', () => {
  it('formats cents as pt-BR currency', () => {
    expect(formatCents(5000)).toContain('50,00')
    expect(formatCents(null)).toBe('—')
  })

  it('parses Brazilian and international decimal separators', () => {
    expect(parseCents('R$ 1.234,56')).toBe(123456)
    expect(parseCents('1234.56')).toBe(123456)
    expect(parseCents('50,00')).toBe(5000)
    expect(parseCents('0,10')).toBe(10)
    expect(parseCents('1,234')).toBe(123400)
    expect(parseCents(12.5)).toBe(1250)
  })

  it('rejects empty or malformed values', () => {
    expect(parseCents('')).toBeNull()
    expect(parseCents('abc')).toBeNull()
  })

  it('round-trips cents to editable text', () => {
    expect(centsToInput(5000)).toBe('50,00')
    expect(formatCentsPlain(1299)).toBe('12,99')
    expect(parseCents(centsToInput(987654))).toBe(987654)
  })

  it('sums only finite values', () => {
    expect(sumCents([100, 250, Number.NaN])).toBe(350)
  })
})
