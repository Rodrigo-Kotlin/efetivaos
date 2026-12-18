const unsafeMarkup = /<[^>]*>/g

export function sanitizeTechnicalText(value: string): string {
  return Array.from(value.replace(unsafeMarkup, '')).filter((character) => {
    const code = character.codePointAt(0) ?? 0
    return !(code < 32 && code !== 9 && code !== 10 && code !== 13) && code !== 127
  }).join('').slice(0, 12000)
}

export function sanitizeTechnicalFields(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, sanitizeTechnicalText(value)]))
}
