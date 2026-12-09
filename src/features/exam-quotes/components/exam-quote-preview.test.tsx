import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { buildInitialStore } from '@/features/exam-quotes/repository/local-repository'
import { ExamQuotePreview } from './exam-quote-preview'

const store = buildInitialStore()
const settings = store.settings
const quantitative = store.quotes.find((quote) => quote.id === 'quote-demo-003')!
const unitTable = store.quotes.find((quote) => quote.id === 'quote-demo-002')!

describe('ExamQuotePreview', () => {
  it('renders client, number, items and global total in MODO B', () => {
    render(<ExamQuotePreview quote={quantitative} settings={settings} />)
    expect(screen.getByText(quantitative.client.legalName)).toBeInTheDocument()
    expect(screen.getAllByText(new RegExp(quantitative.number)).length).toBeGreaterThan(0)
    expect(screen.getByText('Valor total')).toBeInTheDocument()
    expect(screen.getByText('Condições comerciais')).toBeInTheDocument()
  })

  it('renders MODO A without a global total', () => {
    render(<ExamQuotePreview quote={unitTable} settings={settings} />)
    expect(screen.getAllByText(/Tabela de preços unitários/).length).toBeGreaterThan(0)
    expect(screen.getByText(/sem quantitativo de colaboradores e sem total global/)).toBeInTheDocument()
    expect(screen.queryByText('Valor total')).not.toBeInTheDocument()
  })

  it('never renders the institutional section without official images', () => {
    render(
      <ExamQuotePreview
        quote={{ ...quantitative, includeInstitutionalPage: true }}
        settings={{ ...settings, clinicImages: [] }}
      />,
    )
    expect(screen.queryByText('Sobre a Efetiva')).not.toBeInTheDocument()
  })
})
