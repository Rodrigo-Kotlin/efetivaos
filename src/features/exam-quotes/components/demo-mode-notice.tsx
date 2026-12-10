import { DatabaseZap } from 'lucide-react'

import { isExamQuoteDemoMode } from '@/features/exam-quotes/repository/repository-mode'

/**
 * Explicit, non-dismissible notice that exam quote data is stored only in this
 * browser. It must remain visible on every operational screen of the module
 * while the demonstration repository is the active persistence layer.
 */
export function DemoModeNotice() {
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
