// ---------------------------------------------------------------------------
// Monetary helpers. All business arithmetic is done in integer cents.
// ---------------------------------------------------------------------------

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return '—'
  return brl.format(cents / 100)
}

export function formatCentsPlain(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return ''
  return (cents / 100).toFixed(2).replace('.', ',')
}

/** Accepts "1.234,56", "1234.56", "R$ 50,00" and returns integer cents. */
export function parseCents(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null
    return Math.round(input * 100)
  }
  const raw = input.trim()
  if (!raw) return null
  const negative = raw.startsWith('-')
  const digits = raw.replace(/[^\d,.-]/g, '')
  if (!digits || !/\d/.test(digits)) return null
  const normalized = normalizeSeparators(digits)
  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) return null
  return Math.round((negative ? -Math.abs(parsed) : parsed) * 100)
}

function normalizeSeparators(value: string): string {
  const lastComma = value.lastIndexOf(',')
  const lastDot = value.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) return value.replace(/\./g, '').replace(',', '.')
    return value.replace(/,/g, '')
  }
  if (lastComma >= 0) {
    const decimals = value.length - lastComma - 1
    return decimals <= 2 ? value.replace(',', '.') : value.replace(/,/g, '')
  }
  return value
}

/** Cents -> editable input value (e.g. 5000 -> "50,00"). */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return ''
  return formatCentsPlain(cents)
}

export function clampCents(value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(Math.round(value), min), max)
}

export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + (Number.isFinite(value) ? Math.round(value) : 0), 0)
}
