import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { ENGINEERING_REPOSITORY_MODE } from '@/features/engineering-quotes/repository'
import {
  ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE,
  verifyEngineeringSchemaAvailability,
} from '@/features/engineering-quotes/repository/availability'

export function EngineeringAvailabilityGate() {
  const [attempt, setAttempt] = useState(0)
  const [checking, setChecking] = useState(ENGINEERING_REPOSITORY_MODE === 'supabase')
  const [error, setError] = useState<string | null>(
    ENGINEERING_REPOSITORY_MODE === 'unavailable'
      ? 'A conexão Supabase compartilhada não está configurada com uma URL HTTPS e uma chave pública válida.'
      : null,
  )

  useEffect(() => {
    if (ENGINEERING_REPOSITORY_MODE !== 'supabase') return
    let active = true
    void verifyEngineeringSchemaAvailability()
      .then(() => { if (active) setError(null) })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE)
      })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [attempt])

  if (ENGINEERING_REPOSITORY_MODE === 'local-demo') return <Outlet />
  if (checking) {
    return <div className="mx-auto max-w-xl p-8 text-center text-sm text-slate-600" role="status">Validando a disponibilidade da Engenharia SST…</div>
  }
  if (error) {
    return (
      <main className="mx-auto max-w-2xl p-6 sm:p-10">
        <section role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <h1 className="font-serif text-xl font-semibold">Engenharia SST indisponível</h1>
          <p className="mt-2 text-sm leading-6">{error}</p>
          {ENGINEERING_REPOSITORY_MODE === 'supabase' && error !== ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE && (
            <p className="mt-2 text-sm leading-6">As operações do módulo permanecem bloqueadas até que a validação seja concluída.</p>
          )}
          <Button className="mt-4" variant="outline" onClick={() => { setChecking(true); setError(null); setAttempt((value) => value + 1) }}>Tentar novamente</Button>
        </section>
      </main>
    )
  }
  return <Outlet />
}
