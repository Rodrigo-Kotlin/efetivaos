import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'

import { useAuth } from '@/features/auth/auth-context'
import { signOut } from '@/features/auth/auth.service'
import { useUiStore } from '@/stores/ui-store'

import AppShell from './app-shell'

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: vi.fn(),
}))

vi.mock('@/features/auth/auth.service', () => ({
  signOut: vi.fn(),
}))

vi.mock('@/stores/ui-store', () => ({
  useUiStore: vi.fn(),
}))

const databaseCalls = vi.hoisted(() => ({
  from: vi.fn(() => { throw new Error('App Shell must not query Supabase tables') }),
  rpc: vi.fn(() => { throw new Error('App Shell must not call Supabase RPCs') }),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: databaseCalls,
}))

vi.mock('@/components/shared/logo', () => ({
  Logo: ({ compact }: { compact?: boolean }) => <div data-testid="logo" data-compact={compact} />,
}))

vi.mock('@/components/shared/offline-banner', () => ({
  OfflineBanner: () => <div data-testid="offline-banner" />,
}))

const mockUseAuth = vi.mocked(useAuth)
const mockUseUiStore = vi.mocked(useUiStore)
const mockSignOut = vi.mocked(signOut)

function setupAuth(role: 'admin' | 'equipe' = 'admin') {
  mockUseAuth.mockReturnValue({
    session: { user: { id: 'u1' } } as never,
    user: { id: 'u1', email: 'test@test.com' } as never,
    profile: { id: 'u1', role, full_name: 'Test User' } as never,
    loading: false,
    profileError: null,
    refreshProfile: vi.fn(),
  })
  mockUseUiStore.mockImplementation((selector: (state: { sidebarCollapsed: boolean; toggleSidebar: () => void }) => unknown) => {
    return selector({ sidebarCollapsed: false, toggleSidebar: vi.fn() }) as never
  })
}

function renderShell(pathname = '/') {
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <AppShell />
      <CurrentPath />
    </MemoryRouter>,
  )
}

function CurrentPath() {
  const location = useLocation()
  return <output aria-label="Rota atual">{location.pathname}</output>
}

describe('AppShell sidebar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    expect(databaseCalls.from).not.toHaveBeenCalled()
    expect(databaseCalls.rpc).not.toHaveBeenCalled()
  })

  it.each(['admin', 'equipe'] as const)('preserves commercial menus without Connect or database queries for %s', (role) => {
    setupAuth(role)
    renderShell('/crm/clients')

    expect(screen.getByRole('link', { name: 'CRM' })).toHaveAttribute('href', '/crm')
    expect(screen.getByRole('link', { name: 'Clientes' })).toHaveAttribute('href', '/crm/clients')
    expect(screen.getByRole('link', { name: 'Motor de Preços' })).toHaveAttribute('href', '/pricing')
    expect(screen.queryByRole('link', { name: /connect/i })).not.toBeInTheDocument()
    expect(screen.queryByText('EfetivaConnect')).not.toBeInTheDocument()
    expect(document.querySelector('a[href^="/connect"]')).toBeNull()
  })

  it.each(['admin', 'equipe'] as const)('shows Engineering SST navigation to authorized internal %s users', async (role) => {
    setupAuth(role)
    renderShell('/')
    const user = userEvent.setup()

    const engineeringGroup = screen.getByRole('button', { name: 'Engenharia SST' })
    expect(engineeringGroup).toHaveAttribute('aria-expanded', 'false')
    await user.click(engineeringGroup)

    expect(screen.getByRole('link', { name: 'Propostas Comerciais' })).toHaveAttribute('href', '/engenharia/propostas')
    expect(screen.getByRole('link', { name: 'Catálogo de Serviços' })).toHaveAttribute('href', '/engenharia/servicos')
    expect(screen.getByRole('link', { name: 'Modelos de Propostas' })).toHaveAttribute('href', '/engenharia/modelos')
    expect(screen.getByRole('link', { name: 'Configurações' })).toHaveAttribute('href', '/engenharia/configuracoes')
  })

  it('keeps finance and dashboard navigation without Connect queries', async () => {
    setupAuth()
    renderShell('/finance')
    const user = userEvent.setup()

    expect(screen.getByRole('link', { name: 'Financeiro 360' })).toHaveAttribute('href', '/finance')
    expect(screen.getByRole('link', { name: 'Lançamentos' })).toHaveAttribute('href', '/finance/transactions')
    await user.click(screen.getByRole('button', { name: 'Demonstrações' }))
    expect(screen.getByRole('link', { name: 'DFC' })).toHaveAttribute('href', '/finance/dfc')
    await user.click(screen.getByRole('button', { name: 'Principal' }))
    expect(screen.getByRole('link', { name: 'Início' })).toHaveAttribute('href', '/')
    await user.click(screen.getByRole('link', { name: 'Lançamentos' }))
    expect(screen.getByLabelText('Rota atual')).toHaveTextContent('/finance/transactions')
  })

  it.each(['admin', 'equipe'] as const)('preserves the mobile drawer and closes it after navigation for %s', async (role) => {
    setupAuth(role)
    renderShell('/crm/clients')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }))
    const drawer = screen.getByRole('dialog', { name: 'Navegação principal' })

    expect(within(drawer).getByRole('link', { name: 'Clientes' })).toBeVisible()
    expect(within(drawer).getByRole('link', { name: 'Motor de Preços' })).toBeVisible()
    expect(within(drawer).queryByRole('link', { name: /connect/i })).not.toBeInTheDocument()
    await user.click(within(drawer).getByRole('button', { name: 'Financeiro' }))
    await user.click(within(drawer).getByRole('link', { name: 'Financeiro 360' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByLabelText('Rota atual')).toHaveTextContent('/finance')
  })

  it('renders navigation groups', () => {
    setupAuth()
    renderShell()
    expect(screen.getByText('Principal')).toBeInTheDocument()
    expect(screen.getByText('Comercial')).toBeInTheDocument()
    expect(screen.getByText('Financeiro')).toBeInTheDocument()
    expect(screen.getByText('Demonstrações')).toBeInTheDocument()
    expect(screen.getByText('Patrimônio e Controle')).toBeInTheDocument()
    expect(screen.getByText('Cadastros')).toBeInTheDocument()
  })

  it('signs out through Supabase when the user clicks Sair', async () => {
    setupAuth()
    mockSignOut.mockResolvedValue(undefined)
    renderShell()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sair' }))

    expect(mockSignOut).toHaveBeenCalledOnce()
  })

  it('blocks concurrent logout calls and unlocks after completion', async () => {
    setupAuth()
    let resolveSignOut: () => void = () => undefined
    mockSignOut.mockImplementation(() => new Promise<void>((resolve) => { resolveSignOut = resolve }))
    renderShell()

    const user = userEvent.setup()
    const button = screen.getByRole('button', { name: 'Sair' })
    await user.click(button)
    await user.click(button)

    expect(mockSignOut).toHaveBeenCalledOnce()
    expect(button).toBeDisabled()

    resolveSignOut()
    await waitFor(() => expect(button).not.toBeDisabled())

    await user.click(button)
    expect(mockSignOut).toHaveBeenCalledTimes(2)
  })

  it('auto-expands group containing active route', () => {
    setupAuth()
    renderShell('/finance/dre')
    expect(screen.getByText('Demonstrações')).toBeInTheDocument()
    expect(screen.getByText('DRE')).toBeVisible()
  })

  it('shows adminOnly items for admin', async () => {
    setupAuth('admin')
    renderShell('/pricing/rules')
    const user = userEvent.setup()
    await user.click(screen.getByText('Comercial'))
    await user.click(screen.getByText('Patrimônio e Controle'))
    expect(screen.getByText('Regras de Preço')).toBeInTheDocument()
    expect(screen.getByText('Ajustes')).toBeInTheDocument()
  })

  it('hides adminOnly items for equipe', () => {
    setupAuth('equipe')
    renderShell()
    expect(screen.queryByText('Regras de Preço')).not.toBeInTheDocument()
    expect(screen.queryByText('Ajustes')).not.toBeInTheDocument()
  })

  it('collapses group on header click', async () => {
    setupAuth()
    renderShell('/')
    const user = userEvent.setup()
    const financeiroButton = screen.getByRole('button', { name: /Financeiro/i })
    await user.click(financeiroButton)
    expect(screen.getByText('Lançamentos')).toBeVisible()
    await user.click(financeiroButton)
    expect(screen.queryByText('Lançamentos')).not.toBeInTheDocument()
  })

  it('sidebar collapsed hides group labels', () => {
    setupAuth()
    mockUseUiStore.mockImplementation((selector: (state: { sidebarCollapsed: boolean; toggleSidebar: () => void }) => unknown) => {
      return selector({ sidebarCollapsed: true, toggleSidebar: vi.fn() }) as never
    })
    renderShell()
    expect(screen.queryByText('Principal')).not.toBeInTheDocument()
    expect(screen.queryByText('Comercial')).not.toBeInTheDocument()
  })

  it('sidebar collapsed hides item text', () => {
    setupAuth()
    mockUseUiStore.mockImplementation((selector: (state: { sidebarCollapsed: boolean; toggleSidebar: () => void }) => unknown) => {
      return selector({ sidebarCollapsed: true, toggleSidebar: vi.fn() }) as never
    })
    renderShell()
    expect(screen.queryByText('Início')).not.toBeInTheDocument()
    expect(screen.queryByText('Motor de Preços')).not.toBeInTheDocument()
  })

  it('active group opens automatically on route change', () => {
    setupAuth()
    renderShell('/finance/dre')
    expect(screen.getByText('Demonstrações')).toBeInTheDocument()
    expect(screen.getByText('DRE')).toBeVisible()
  })

  it('manual close of active group removes other items but keeps active item', async () => {
    setupAuth()
    renderShell('/finance/dre')
    const user = userEvent.setup()
    const demosButton = screen.getByRole('button', { name: /Demonstrações/i })
    expect(screen.getByText('DRE')).toBeInTheDocument()
    await user.click(demosButton)
    expect(screen.queryByText('DFC')).not.toBeInTheDocument()
    expect(screen.getByText('DRE')).toBeInTheDocument()
  })
})
