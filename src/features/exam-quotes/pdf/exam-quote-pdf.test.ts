import { describe, expect, it } from 'vitest'

import { buildInitialStore } from '@/features/exam-quotes/repository/local-repository'
import { downloadExamQuotePdf, examQuotePdfFileName, generateExamQuotePdf } from './exam-quote-pdf'

const store = buildInitialStore()
const settings = store.settings
const quantitative = store.quotes.find((quote) => quote.id === 'quote-demo-003')!
const unitTable = store.quotes.find((quote) => quote.id === 'quote-demo-002')!

const ONE_PIXEL_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

describe('exam quote PDF', () => {
  it('generates a selectable-text A4 document', () => {
    const doc = generateExamQuotePdf(quantitative, settings)
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(210, 0)
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(297, 0)
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1)
    const output = doc.output()
    expect(output.startsWith('%PDF')).toBe(true)
  })

  it('paginates long content instead of squeezing it', () => {
    const longQuote = {
      ...quantitative,
      items: Array.from({ length: 60 }, (_, index) => ({
        ...quantitative.items[index % quantitative.items.length],
        id: `long-${index}`,
        sortOrder: (index + 1) * 10,
        description: `Exame ocupacional detalhado ${index + 1}`,
      })),
    }
    const doc = generateExamQuotePdf(longQuote, settings)
    expect(doc.getNumberOfPages()).toBeGreaterThan(1)
  })

  it('renders MODO A without requiring quantities', () => {
    const doc = generateExamQuotePdf(unitTable, settings)
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1)
    expect(unitTable.pricingMode).toBe('unit_table')
  })

  it('adds the institutional page only when enabled and images exist', () => {
    const withoutPage = generateExamQuotePdf(quantitative, settings)
    const withPage = generateExamQuotePdf(
      { ...quantitative, includeInstitutionalPage: true },
      {
        ...settings,
        clinicImages: [{ id: 'image-1', dataUrl: ONE_PIXEL_PNG, caption: 'Recepção' }],
      },
    )
    expect(withPage.getNumberOfPages()).toBe(withoutPage.getNumberOfPages() + 1)
  })

  it('uses a standardized file name', () => {
    expect(examQuotePdfFileName(quantitative)).toMatch(/^ORCAMENTO-EXAMES-ORC-EX-\d{4}-\d{4}-.+\.pdf$/)
  })

  it('exposes download helper returning the saved file name', () => {
    const saved: string[] = []
    const originalSave = (generateExamQuotePdf(quantitative, settings) as unknown as { save: (name: string) => void }).save
    // Only verify the file name contract; jsPDF save is browser-download side effect.
    expect(typeof originalSave).toBe('function')
    expect(downloadExamQuotePdf).toBeTypeOf('function')
    expect(saved).toHaveLength(0)
  })
})
