import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import EngineeringDashboardPage from '@/features/engineering-quotes/pages/engineering-dashboard-page'
import EngineeringProposalEditorPage from '@/features/engineering-quotes/pages/engineering-proposal-editor-page'
import EngineeringProposalsPage from '@/features/engineering-quotes/pages/engineering-proposals-page'
import EngineeringServicesPage from '@/features/engineering-quotes/pages/engineering-services-page'
import EngineeringSettingsPage from '@/features/engineering-quotes/pages/engineering-settings-page'
import EngineeringTemplatesPage from '@/features/engineering-quotes/pages/engineering-templates-page'
import { engineeringRepository } from '@/features/engineering-quotes/repository'
import { isEngineeringDemoMode } from '@/features/engineering-quotes/repository/repository-mode'
import type { EngineeringProposalRecord } from '@/features/engineering-quotes/repository'
import { engineeringProposals, engineeringServices, serviceCategories } from '@/features/engineering-quotes/fixtures'
import { createTechnicalDraft } from '@/features/engineering-quotes/technical/editor'
import { createQuoteItem } from '@/features/engineering-quotes/pricing/factory'
import { buildEngineeringPdfDocument } from '@/features/engineering-quotes/pdf/document-model'
import * as snapshotPdf from '@/features/engineering-quotes/pdf/snapshot'
import { AuthContext } from '@/features/auth/auth-context'
import type { EngineeringCatalogCategory } from '@/features/engineering-quotes/types'

function renderPage(page: React.ReactNode, initialEntries = ['/'], role: 'admin' | 'equipe' = 'admin') {
  const auth = {
    session: null,
    user: null,
    profile: { id: `test-${role}`, full_name: role, role, active: true, created_at: '', created_by: null, updated_at: '', updated_by: null },
    loading: false,
    profileError: null,
    refreshProfile: vi.fn(),
  } as const
  return render(<AuthContext.Provider value={auth}><MemoryRouter initialEntries={initialEntries}>{page}</MemoryRouter></AuthContext.Provider>)
}

function renderEditorAt(id: string) {
  return render(<MemoryRouter initialEntries={[`/engenharia/propostas/${id}`]}>
    <Routes><Route path="/engenharia/propostas/:id" element={<EngineeringProposalEditorPage />} /></Routes>
  </MemoryRouter>)
}

describe('Engineering SST ENG-01 demonstrative pages', () => {
  beforeEach(() => {
    vi.spyOn(engineeringRepository, 'listProposals').mockResolvedValue(engineeringProposals.map((proposal) => ({
      ...proposal,
      clientId: null,
      expectedUpdatedAt: new Date().toISOString(),
      revision: 0,
    })))
    vi.spyOn(engineeringRepository, 'listServices').mockResolvedValue(engineeringServices)
    vi.spyOn(engineeringRepository, 'listCategories').mockResolvedValue(serviceCategories.map((category, sortOrder): EngineeringCatalogCategory => ({
      id: category.id, code: category.id, name: category.name, description: category.description,
      active: true, sortOrder, revision: 1,
    })))
  })
  afterEach(() => vi.restoreAllMocks())
  it('renders the dashboard with explicitly demonstrative metrics and actions', () => {
    renderPage(<EngineeringDashboardPage />)
    expect(screen.getByRole('heading', { name: 'Visão geral' })).toBeInTheDocument()
    expect(screen.getByText('Modo demonstrativo.')).toBeInTheDocument()
    expect(screen.getByText('Propostas em elaboração')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Nova proposta/i })).toHaveAttribute('href', '/engenharia/propostas/nova')
  })

  it('loads proposals from the repository and filters by search and status', async () => {
    renderPage(<EngineeringProposalsPage />)
    expect(await screen.findByText('Elaboração de LTCAT')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Pesquisar'), { target: { value: 'Master' } })
    expect(await screen.findByText('Formação de brigada de emergência')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Elaboração de LTCAT')).not.toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'approved' } })
    expect(await screen.findByText('Nenhuma proposta encontrada')).toBeInTheDocument()
  })

  it('opens the proposal editor and keeps saving disabled until a title is provided', () => {
    renderPage(<EngineeringProposalEditorPage />, ['/engenharia/propostas/nova'])
    expect(screen.getByRole('heading', { name: 'Nova proposta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Salvar rascunho/i })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /Próxima etapa/i }))
    expect(screen.getByRole('heading', { name: 'Serviços e dimensionamento' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Próxima etapa/i }))
    expect(screen.getByRole('heading', { name: 'Editor técnico' })).toBeInTheDocument()
  })

  it('keeps Brazilian currency text stable while typing and updates the cent-based total', async () => {
    renderPage(<EngineeringProposalEditorPage />, ['/engenharia/propostas/nova'])
    fireEvent.click(screen.getByRole('button', { name: /Serviços e dimensionamento/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Adicionar serviço' })).toBeEnabled())
    fireEvent.change(screen.getByLabelText('Serviço para adicionar'), { target: { value: 'svc-pgr' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar serviço' }))
    fireEvent.click(screen.getByRole('button', { name: /Investimento/ }))
    const price = await screen.findByLabelText('Valor fixo') as HTMLInputElement
    price.focus()
    let typed = ''
    for (const character of '2500,00') {
      typed += character
      fireEvent.change(price, { target: { value: typed } })
      expect(price).toHaveValue(typed)
    }
    expect(price).toHaveValue('2500,00')
    fireEvent.blur(price)
    expect(price).toHaveValue('2500,00')
    expect(screen.getAllByText(/2\.500,00/).length).toBeGreaterThan(0)

    for (const amount of ['150,50', '0,99', '2.500,00']) {
      fireEvent.focus(price)
      fireEvent.change(price, { target: { value: '' } })
      let replacement = ''
      for (const character of amount) {
        replacement += character
        fireEvent.change(price, { target: { value: replacement } })
        expect(price).toHaveValue(replacement)
      }
      fireEvent.blur(price)
      expect(price).toHaveValue(amount === '2.500,00' ? '2500,00' : amount)
    }
    const itemDiscount = screen.getByLabelText('Desconto do item') as HTMLInputElement
    fireEvent.focus(itemDiscount)
    let discountText = ''
    for (const character of '0,99') {
      discountText += character
      fireEvent.change(itemDiscount, { target: { value: discountText } })
      expect(itemDiscount).toHaveValue(discountText)
    }
    fireEvent.blur(itemDiscount)
    expect(screen.getAllByText(/2\.499,01/).length).toBeGreaterThan(0)

    const generalDiscount = screen.getByLabelText('Desconto geral')
    fireEvent.change(generalDiscount, { target: { value: '1,00' } })
    expect(generalDiscount).toHaveValue('1,00')
    expect(screen.getAllByText(/2\.498,01/).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Despesa' }))
    const expenseAmount = screen.getByLabelText(/^Valor da despesa/) as HTMLInputElement
    fireEvent.focus(expenseAmount)
    let expenseText = ''
    for (const character of '150,50') {
      expenseText += character
      fireEvent.change(expenseAmount, { target: { value: expenseText } })
      expect(expenseAmount).toHaveValue(expenseText)
    }
    fireEvent.blur(expenseAmount)
    expect(expenseAmount).toHaveValue('150,50')
    expect(screen.getAllByText(/2\.648,51/).length).toBeGreaterThan(0)

    fireEvent.focus(price)
    fireEvent.change(price, { target: { value: '' } })
    fireEvent.blur(price)
    expect(price).toHaveValue('')
  })

  it('creates a draft through the repository and receives the persisted id and CAS token', async () => {
    const saved: EngineeringProposalRecord = {
      id: 'server-proposal-id',
      number: 'RASCUNHO',
      client: 'Cliente de teste',
      category: 'Engenharia SST',
      title: 'Rascunho persistido',
      kind: 'objective',
      status: 'draft',
      valueCents: 0,
      updatedAt: '2026-12-15T12:00:00.000Z',
      owner: 'test-owner',
      clientId: null,
      expectedUpdatedAt: '2026-12-15T12:00:00.000Z',
      revision: 1,
    }
    const saveDraft = vi.spyOn(engineeringRepository, 'saveDraft').mockResolvedValue(saved)
    renderPage(<EngineeringProposalEditorPage />, ['/engenharia/propostas/nova'])
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Rascunho persistido' } })
    fireEvent.click(screen.getByRole('button', { name: /Serviços e dimensionamento/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Adicionar serviço' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar serviço' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }))

    await waitFor(() => expect(saveDraft).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Rascunho persistido',
      kind: 'objective',
      expectedUpdatedAt: null,
    })))
  })

  it('confirms commercial totals and prevents duplicate issue requests while one is running', async () => {
    const technical = createTechnicalDraft('objective')
    const item = { ...createQuoteItem('svc-pgr', engineeringServices), unitPriceCents: 12500 }
    const document = buildEngineeringPdfDocument({
      kind: 'objective',
      title: 'Proposta pronta',
      client: 'Cliente pronto',
      technicalSections: technical.sections,
      structuredFields: [],
      templateId: technical.templateId,
      templateVersion: technical.templateVersion,
      items: [item],
      adjustment: { mode: 'fixed', value: '' },
      expenses: [],
      tax: { mode: 'none', value: '' },
      installmentsCount: 1,
    })
    const draft: EngineeringProposalRecord = {
      id: 'proposal-to-issue',
      number: 'RASCUNHO',
      client: 'Cliente pronto',
      category: 'Engenharia SST',
      title: 'Proposta pronta',
      kind: 'objective',
      status: 'draft',
      valueCents: 12500,
      updatedAt: '2026-12-15T12:00:00.000Z',
      owner: 'owner',
      clientId: null,
      expectedUpdatedAt: '2026-12-15T12:00:00.000Z',
      revision: 1,
      draft: {
        id: 'proposal-to-issue',
        expectedUpdatedAt: '2026-12-15T12:00:00.000Z',
        title: 'Proposta pronta',
        kind: 'objective',
        clientName: 'Cliente pronto',
        items: [item],
        sections: technical.sections,
        renderDocument: document,
      },
    }
    const issued = { ...draft, number: 'ENG-2026-00001', status: 'issued' as const, revision: 2, expectedUpdatedAt: '2026-12-15T12:01:00.000Z', draft: undefined }
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(engineeringRepository, 'getProposal').mockResolvedValueOnce(draft).mockResolvedValueOnce(issued)
    const saveDraft = vi.spyOn(engineeringRepository, 'saveDraft').mockResolvedValue({ ...draft, expectedUpdatedAt: '2026-12-15T12:00:30.000Z' })
    const publish = vi.spyOn(engineeringRepository, 'publish').mockImplementation(() => new Promise((resolve) => {
      queueMicrotask(() => resolve(issued))
    }))
    renderEditorAt('proposal-to-issue')
    const issue = await screen.findByRole('button', { name: 'Emitir proposta' })
    fireEvent.click(issue)
    fireEvent.click(issue)

    await waitFor(() => expect(publish).toHaveBeenCalledTimes(1))
    expect(saveDraft).toHaveBeenCalledWith(expect.objectContaining({
      id: draft.id,
      expectedUpdatedAt: draft.expectedUpdatedAt,
      renderDocument: expect.objectContaining({ commercial: expect.objectContaining({ totalCents: 12500 }) }),
    }))
    expect(publish).toHaveBeenCalledWith(draft.id, '2026-12-15T12:00:30.000Z', 'Emissão da proposta')
    expect((await screen.findAllByText(/ENG-2026-00001/)).length).toBeGreaterThan(0)
  })

  it('shows historical revisions from snapshots and downloads the selected immutable PDF', async () => {
    const issued: EngineeringProposalRecord = {
      id: 'historical-proposal',
      number: 'ENG-2026-00008',
      client: 'Cliente histórico',
      category: 'Engenharia SST',
      title: 'Proposta emitida',
      kind: 'objective',
      status: 'issued',
      valueCents: 12500,
      updatedAt: '2026-12-15T12:00:00.000Z',
      owner: 'owner',
      clientId: null,
      expectedUpdatedAt: '2026-12-15T12:00:00.000Z',
      revision: 8,
    }
    const revision = {
      id: 'revision-8',
      proposalId: issued.id,
      revision: 8,
      reason: 'Emissão inicial',
      status: 'issued' as const,
      snapshot: { proposal: { proposal_number: issued.number, current_revision: 8 }, render_document: { title: 'Congelado' } },
      snapshotHash: 'hash-8',
      createdAt: '2026-12-15T12:00:00.000Z',
      publishedAt: '2026-12-15T12:00:00.000Z',
      proposalNumber: issued.number,
    }
    vi.spyOn(engineeringRepository, 'getProposal').mockResolvedValue(issued)
    vi.spyOn(engineeringRepository, 'listRevisions').mockResolvedValue([revision])
    const download = vi.spyOn(snapshotPdf, 'downloadEngineeringPdfFromRevision').mockReturnValue('ENG-2026-00008-r8.pdf')
    renderEditorAt(issued.id)

    fireEvent.click(await screen.findByRole('button', { name: 'Consultar histórico' }))
    expect(await screen.findByText('Revisão 8 · ENG-2026-00008')).toBeInTheDocument()
    expect(screen.getByText('Snapshot SHA-256: hash-8')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Baixar PDF histórico' }))
    await waitFor(() => expect(download).toHaveBeenCalledWith(revision))
    expect(screen.getByText('Esta proposta está em modo somente leitura. Para alterar uma proposta emitida, abra uma nova revisão. Os documentos emitidos abaixo são recuperados dos snapshots congelados.')).toBeInTheDocument()
  })

  it('renders repository categories and services without catalog prices', async () => {
    renderPage(<EngineeringServicesPage />)
    expect(screen.getByRole('heading', { name: 'Catálogo de serviços' })).toBeInTheDocument()
    expect((await screen.findAllByText('Programas SST')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Treinamentos').length).toBeGreaterThan(0)
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument()
  })

  it('allows Admin to create a category using the repository contract', async () => {
    const saveCategory = vi.spyOn(engineeringRepository, 'saveCategory').mockResolvedValue({
      id: 'new-category', code: 'nova-categoria', name: 'Nova categoria', description: null,
      active: true, sortOrder: 2, revision: 1,
    })
    renderPage(<EngineeringServicesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Nova categoria' }))
    fireEvent.change(screen.getByLabelText('Código'), { target: { value: 'nova-categoria' } })
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Nova categoria' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar categoria' }))
    await waitFor(() => expect(saveCategory).toHaveBeenCalledWith({
      categoryId: null, expectedRevision: null, code: 'nova-categoria', name: 'Nova categoria',
      description: null, sortOrder: 0,
    }))
  })

  it('allows Admin to create a service with the selected category and pricing mode', async () => {
    const saveService = vi.spyOn(engineeringRepository, 'saveService').mockResolvedValue({
      ...engineeringServices[0], id: 'new-service', categoryId: serviceCategories[0].id,
      acronym: 'NEW-SVC', name: 'Novo serviço de teste', defaultPricingMode: 'per_participant',
    })
    renderPage(<EngineeringServicesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Novo serviço' }))
    fireEvent.change(screen.getByLabelText('Código'), { target: { value: 'NEW-SVC' } })
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Novo serviço de teste' } })
    fireEvent.change(screen.getByLabelText('Unidade padrão'), { target: { value: 'participante' } })
    fireEvent.change(screen.getByLabelText('Modo de cobrança'), { target: { value: 'per_participant' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar serviço' }))
    await waitFor(() => expect(saveService).toHaveBeenCalledWith(expect.objectContaining({
      serviceId: null,
      expectedRevision: null,
      categoryId: serviceCategories[0].id,
      code: 'NEW-SVC',
      defaultPricingMode: 'per_participant',
    })))
  })

  it('shows Team a read-only catalog with service selection but no management controls', async () => {
    renderPage(<EngineeringServicesPage />, ['/'], 'equipe')
    expect(await screen.findByText('Programa de Gerenciamento de Riscos')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nova categoria' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Novo serviço' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar serviço' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Selecionar na proposta/ })[0]).toHaveAttribute('href', '/engenharia/propostas/nova')
  })

  it('carries the selected real service ID into the proposal editor', async () => {
    const auth = {
      session: null, user: null,
      profile: { id: 'test-equipe', full_name: 'equipe', role: 'equipe' as const, active: true, created_at: '', created_by: null, updated_at: '', updated_by: null },
      loading: false, profileError: null, refreshProfile: async () => null,
    }
    render(<AuthContext.Provider value={auth}><MemoryRouter initialEntries={['/']}><Routes>
      <Route path="/" element={<EngineeringServicesPage />} />
      <Route path="/engenharia/propostas/nova" element={<EngineeringProposalEditorPage />} />
    </Routes></MemoryRouter></AuthContext.Provider>)
    fireEvent.click((await screen.findAllByRole('link', { name: /Selecionar na proposta/ }))[0])
    fireEvent.click(screen.getByRole('button', { name: /Serviços e dimensionamento/ }))
    const selector = await screen.findByLabelText('Serviço para adicionar') as HTMLSelectElement
    await waitFor(() => expect(selector.value).toBe('svc-pgr'))
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar serviço' }))
    expect(screen.getByText('Programa de Gerenciamento de Riscos')).toBeInTheDocument()
  })

  it('shows an explicit empty state and never substitutes demo fixtures', async () => {
    vi.mocked(engineeringRepository.listCategories).mockResolvedValue([])
    vi.mocked(engineeringRepository.listServices).mockResolvedValue([])
    renderPage(<EngineeringServicesPage />, ['/'], 'equipe')
    expect(await screen.findByText('O catálogo ainda não possui serviços disponíveis.')).toBeInTheDocument()
    expect(screen.queryByText('Programa de Gerenciamento de Riscos')).not.toBeInTheDocument()
    if (isEngineeringDemoMode()) {
      expect(screen.getByText('Modo demonstrativo.')).toBeInTheDocument()
    } else {
      expect(screen.queryByText('Modo demonstrativo.')).not.toBeInTheDocument()
    }
  })

  it('shows an actionable load error without falling back to fixtures', async () => {
    vi.mocked(engineeringRepository.listServices).mockRejectedValueOnce(new Error('Falha de conexão'))
    renderPage(<EngineeringServicesPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Falha de conexão')
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument()
    expect(screen.queryByText('Programa de Gerenciamento de Riscos')).not.toBeInTheDocument()
  })

  it('selects a proposal template and shows its document blocks', () => {
    renderPage(<EngineeringTemplatesPage />)
    fireEvent.click(screen.getByRole('button', { name: /Treinamento/i }))
    expect(screen.getByText('Participantes, turmas e conteúdo.')).toBeInTheDocument()
    expect(screen.getByText('Conteúdo programático')).toBeInTheDocument()
  })

  it('exposes settings as disabled demonstrative controls', () => {
    renderPage(<EngineeringSettingsPage />)
    expect(screen.getByRole('heading', { name: 'Configurações' })).toBeInTheDocument()
    expect(screen.getByText('Asset pendente de validação')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Configurar' }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true)
  })
})
