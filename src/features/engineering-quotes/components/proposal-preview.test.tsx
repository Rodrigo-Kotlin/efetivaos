import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ProposalPreview } from './proposal-preview'
import { createTechnicalDraft, updateSection } from '@/features/engineering-quotes/technical/editor'
import type { QuoteItemDraft } from '@/features/engineering-quotes/pricing/types'

const item: QuoteItemDraft = {
  id: 'preview-item',
  serviceId: 'svc-pgr',
  description: 'PGR sintético',
  mode: 'fixed',
  unitLabel: 'projeto',
  quantity: '1',
  unitPriceCents: 12000,
  participants: '1',
  participantPriceCents: 0,
  groups: '1',
  groupPriceCents: 0,
  globalPriceCents: 0,
  implementationCents: 0,
  monthlyCents: 0,
  months: '1',
  franchiseEmployees: '0',
  estimatedEmployees: '0',
  extraEmployeeCents: 0,
  discountCents: 0,
}

describe('proposal structured preview', () => {
  it('renders sanitized editable sections and the commercial total from the pricing engine', () => {
    const base = createTechnicalDraft('objective')
    const draft = updateSection(base, base.sections[1].id, { content: '<b>Objetivo técnico</b>' })
    render(<ProposalPreview title="Proposta demonstrativa" client="Cliente sintético" kind="objective" draft={draft} items={[item]} adjustment={{ mode: 'fixed', value: '' }} expenses={[]} tax={{ mode: 'none', value: '' }} installmentsCount={1} conditions={{ validity: '', payment: '', inclusions: '', logistics: '' }} />)
    expect(screen.getByText('PRÉVIA DEMONSTRATIVA — SEM VALIDADE COMERCIAL')).toBeInTheDocument()
    expect(screen.getByText('Objetivo técnico')).toBeInTheDocument()
    expect(screen.getByText('Cliente: Cliente sintético')).toBeInTheDocument()
    expect(screen.getAllByText(/R\$\s*120,00/)).toHaveLength(2)
    expect(screen.queryByText('<b>Objetivo técnico</b>')).not.toBeInTheDocument()
  })
})
