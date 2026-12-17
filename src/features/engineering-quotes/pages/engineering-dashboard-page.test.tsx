import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listProposals: vi.fn(),
}))

vi.mock('@/features/engineering-quotes/repository', () => ({
  engineeringRepository: { listProposals: mocks.listProposals },
  isEngineeringDemoMode: () => false,
}))

import EngineeringDashboardPage from './engineering-dashboard-page'

const persistedProposal = {
  id: 'proposal-1',
  number: 'ENG-2026-001',
  client: 'Cliente persistido',
  category: 'Engenharia SST',
  title: 'Registro do repositório',
  kind: 'objective',
  status: 'negotiation',
  valueCents: 125000,
  updatedAt: '2026-12-17T10:00:00.000Z',
  owner: 'user-1',
  clientId: null,
  expectedUpdatedAt: '2026-12-17T10:00:00.000Z',
  revision: 1,
} as const

describe('Engineering dashboard in shared Supabase mode', () => {
  beforeEach(() => {
    mocks.listProposals.mockReset()
    mocks.listProposals.mockResolvedValue([persistedProposal])
  })

  it('uses repository data and never substitutes local demonstration fixtures', async () => {
    render(<MemoryRouter><EngineeringDashboardPage /></MemoryRouter>)

    expect(await screen.findByText('Registro do repositório')).toBeInTheDocument()
    expect(screen.queryByText('Elaboração de LTCAT')).not.toBeInTheDocument()
    expect(mocks.listProposals).toHaveBeenCalledOnce()
    expect(screen.getAllByText(/1\.250,00/)).toHaveLength(2)
  })

  it('shows an actionable error instead of fixture data when the repository fails', async () => {
    mocks.listProposals.mockRejectedValueOnce(new Error('Falha'))
    render(<MemoryRouter><EngineeringDashboardPage /></MemoryRouter>)

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar o resumo')
    expect(screen.queryByText('Elaboração de LTCAT')).not.toBeInTheDocument()
  })
})
