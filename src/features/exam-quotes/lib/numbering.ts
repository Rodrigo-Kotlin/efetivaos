// ---------------------------------------------------------------------------
// Quote number pattern helpers.
//
// The local repository uses these helpers for the demonstration mode only.
// In the database-backed mode the number is allocated atomically by the
// next_exam_quote_sequence() + render_exam_quote_number() SQL functions behind
// the assign_exam_quote_number() trigger, never by the browser.
// ---------------------------------------------------------------------------

export type NumberPatternContext = {
  year: number
  month?: number
  sequence: number
}

export type ParsedNumber = {
  sequence: number
  year: number | null
  month: number | null
}

export const DEFAULT_NUMBER_PATTERN = 'ORC-EX-{YYYY}-{SEQ:4}'

export const NUMBER_PATTERN_TOKENS = ['{YYYY}', '{YY}', '{MM}', '{SEQ}', '{SEQ:4}'] as const

const TOKEN_PATTERN = /\{SEQ(?::([1-6]))?\}|\{YYYY\}|\{YY\}|\{MM\}/g

export function isValidNumberPattern(pattern: string): boolean {
  if (!pattern.trim()) return false
  const sequenceTokens = pattern.match(/\{SEQ(?::[1-6])?\}/g) ?? []
  if (sequenceTokens.length !== 1) return false
  const tokens = pattern.match(TOKEN_PATTERN) ?? []
  const withoutTokens = tokens.reduce((value, token) => value.replace(token, ''), pattern)
  return !/[{}]/.test(withoutTokens)
}

export function renderNumberPattern(pattern: string, context: NumberPatternContext): string {
  const year = String(context.year)
  const month = String(context.month ?? 1).padStart(2, '0')
  return pattern
    .replace(/\{YYYY\}/g, year)
    .replace(/\{YY\}/g, year.slice(-2))
    .replace(/\{MM\}/g, month)
    .replace(/\{SEQ(?::([1-6]))?\}/g, (_match, pad?: string) => {
      const width = pad ? Number(pad) : 1
      return String(context.sequence).padStart(width, '0')
    })
    .trim()
}

export function parseQuoteNumber(number: string, pattern: string): ParsedNumber | null {
  if (!isValidNumberPattern(pattern)) return null
  const placeholders: string[] = []
  const template = pattern.replace(TOKEN_PATTERN, (token) => {
    placeholders.push(token)
    return `\u0000${placeholders.length - 1}\u0000`
  })
  let regexSource = template.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  let hasYear = false
  let hasMonth = false
  for (let index = 0; index < placeholders.length; index += 1) {
    const token = placeholders[index]
    let replacement = ''
    if (token === '{YYYY}') {
      replacement = '(?<year>\\d{4})'
      hasYear = true
    } else if (token === '{YY}') {
      replacement = '(?<year2>\\d{2})'
      hasYear = true
    } else if (token === '{MM}') {
      replacement = '(?<month>\\d{2})'
      hasMonth = true
    } else {
      const pad = token.match(/:([1-6])/)?.[1]
      replacement = `(?<sequence>\\d{${pad ? Number(pad) : 1},})`
    }
    regexSource = regexSource.replace(`\u0000${index}\u0000`, replacement)
  }

  const match = new RegExp(`^${regexSource}$`).exec(number)
  if (!match?.groups?.sequence) return null
  const sequence = Number(match.groups.sequence)
  if (!Number.isSafeInteger(sequence)) return null

  let year: number | null = null
  if (match.groups.year) {
    year = Number(match.groups.year)
  } else if (match.groups.year2 && hasYear) {
    const currentCentury = Math.floor(new Date().getFullYear() / 100)
    year = currentCentury * 100 + Number(match.groups.year2)
  }

  return {
    sequence,
    year,
    month: hasMonth && match.groups.month ? Number(match.groups.month) : null,
  }
}

export function nextLocalSequence(
  existingNumbers: string[],
  pattern: string,
  context: { year: number; month?: number },
): number {
  const sequences = existingNumbers
    .map((number) => parseQuoteNumber(number, pattern))
    .filter((value): value is ParsedNumber => value !== null)
    .filter((value) => value.year === null || value.year === context.year)
    .filter((value) => value.month === null || context.month === undefined || value.month === context.month)
    .map((value) => value.sequence)
  return (sequences.length > 0 ? Math.max(...sequences) : 0) + 1
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export function quoteFileName(number: string, clientName: string): string {
  const numberPart = slugify(number).toUpperCase() || 'SEM-NUMERO'
  const clientPart = slugify(clientName).toUpperCase() || 'CLIENTE'
  return `ORCAMENTO-EXAMES-${numberPart}-${clientPart}.pdf`
}
