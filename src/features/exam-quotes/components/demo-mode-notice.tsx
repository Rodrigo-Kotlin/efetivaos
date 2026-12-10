import { DatabaseZap, ShieldAlert } from 'lucide-react'

import {
  isExamQuoteDemoMode,
  isExamQuoteRepositoryUnavailable,
} from '@/features/exam-quotes/repository/repository-mode'

/**
 * Explicit, non-dismissible persistence notice. It must remain visible on every
 * operational screen of the module so no operator mistakes demonstration or
 * unavailable persistence for authoritative server data.
 */
export function DemoModeNotice() {
  if (isExamQuoteRepositoryUnavailable()) {
    return (
      <div
        role="alert"
        className="mb-5 flex gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-950"
      >
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Persistência indisponível.</strong> O servidor não está configurado e nada
          será gravado. Nenhum orçamento pode ser emitido até que a conexão com o Supabase seja habilitada.
        </p>
      </div>
    )
  }

  if (!isExamQuoteDemoMode()) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-5 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      <DatabaseZap className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>
        <strong className="font-semibold">Modo demonstração local.</strong> Os dados deste módulo ficam apenas neste
        navegador e não são gravados no servidor. Não use estas telas para emitir propostas oficiais até a persistência
        multiusuário ser habilitada e validada.
      </p>
    </div>
  )
}
