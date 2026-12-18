import { useState } from 'react'
import { Download, History, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'
import { downloadEngineeringPdfFromRevision } from '@/features/engineering-quotes/pdf/snapshot'
import { engineeringRepository } from '@/features/engineering-quotes/repository'
import type { EngineeringProposalRecord, EngineeringRevision } from '@/features/engineering-quotes/repository'

export function ProposalHistoryPanel({ proposal }: { proposal: EngineeringProposalRecord }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [revisions, setRevisions] = useState<EngineeringRevision[]>([])
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState<string | null>(null)

  async function loadHistory() {
    setLoading(true)
    setError(null)
    try {
      setRevisions(await engineeringRepository.listRevisions(proposal.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o histórico.')
    } finally {
      setLoading(false)
    }
  }

  async function download(revision: EngineeringRevision) {
    setDownloading(revision.id)
    setError(null)
    try {
      downloadEngineeringPdfFromRevision(revision)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível gerar o PDF do snapshot.')
    } finally {
      setDownloading(null)
    }
  }

  return <Panel className="mt-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PanelTitle icon={History} title="Histórico de emissões" description="Cada PDF é gerado do snapshot imutável daquela revisão." />
      <Button variant="outline" onClick={() => {
        if (open) void loadHistory()
        else {
          setOpen(true)
          void loadHistory()
        }
      }} disabled={loading}>
        <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
        {open ? 'Atualizar histórico' : 'Consultar histórico'}
      </Button>
    </div>
    {error && <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {open && <div className="mt-4 space-y-3">
      {loading ? <div role="status" className="text-sm text-slate-600">Carregando revisões…</div>
        : revisions.length === 0 ? <p className="text-sm text-slate-600">Nenhuma emissão registrada.</p>
          : revisions.map((revision) => <article key={revision.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
            <div>
              <p className="font-semibold text-slate-900">Revisão {revision.revision}{revision.proposalNumber ? ` · ${revision.proposalNumber}` : ''}</p>
              <p className="mt-1 text-xs text-slate-600">Emitida em {new Date(revision.publishedAt ?? revision.createdAt).toLocaleString('pt-BR')} · {revision.reason}</p>
              <p className="mt-1 text-xs text-slate-500">Snapshot SHA-256: {revision.snapshotHash}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void download(revision)} disabled={downloading === revision.id}>
              <Download className="size-4" />{downloading === revision.id ? 'Gerando…' : 'Baixar PDF histórico'}
            </Button>
          </article>)}
    </div>}
  </Panel>
}
