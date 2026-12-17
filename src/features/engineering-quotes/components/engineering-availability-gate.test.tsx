import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  mode: 'supabase' as 'supabase' | 'local-demo' | 'unavailable',
  verify: vi.fn(),
}))

vi.mock('@/features/engineering-quotes/repository', () => ({
  ENGINEERING_REPOSITORY_MODE: mocks.mode,
}))

vi.mock('@/features/engineering-quotes/repository/availability', () => ({
  ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE: 'Schema indisponível para Engenharia.',
  verifyEngineeringSchemaAvailability: mocks.verify,
}))

import { EngineeringAvailabilityGate } from './engineering-availability-gate'

function renderGate() {
  return render(
    <MemoryRouter>
      <Routes>
        <Route element={<EngineeringAvailabilityGate />}>
          <Route path="/" element={<h1>Operação liberada</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('Engineering route availability gate', () => {
  beforeEach(() => {
    mocks.mode = 'supabase'
    mocks.verify.mockReset()
    mocks.verify.mockResolvedValue(undefined)
  })

  it('does not render module operations until the schema probe succeeds', async () => {
    mocks.verify.mockRejectedValueOnce(new Error('Schema indisponível para Engenharia.'))
    renderGate()

    expect(await screen.findByRole('alert')).toHaveTextContent('Schema indisponível para Engenharia.')
    expect(screen.queryByRole('heading', { name: 'Operação liberada' })).not.toBeInTheDocument()
  })

  it('renders protected child routes after successful schema validation', async () => {
    renderGate()

    expect(await screen.findByRole('heading', { name: 'Operação liberada' })).toBeInTheDocument()
  })

  it('offers a retry without exposing module operations after validation failure', async () => {
    mocks.verify.mockRejectedValue(new Error('Falha de conexão.'))
    renderGate()

    fireEvent.click(await screen.findByRole('button', { name: 'Tentar novamente' }))
    expect(mocks.verify).toHaveBeenCalledTimes(2)
    expect(await screen.findByRole('alert')).toHaveTextContent('Falha de conexão.')
    expect(screen.queryByRole('heading', { name: 'Operação liberada' })).not.toBeInTheDocument()
  })
})
