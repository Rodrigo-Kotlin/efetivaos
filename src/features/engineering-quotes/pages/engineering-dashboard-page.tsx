import { ArrowRight, BarChart3, FilePlus2, FileText, ListChecks, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { DemoBanner, EngineeringHeader, Panel, PanelTitle, StatCard } from '@/features/engineering-quotes/components/engineering-ui'
import { engineeringProposals } from '@/features/engineering-quotes/fixtures'
import { formatCents } from '@/features/engineering-quotes/lib/format'
import { engineeringRepository, isEngineeringDemoMode } from '@/features/engineering-quotes/repository'
import type { EngineeringProposalRecord } from '@/features/engineering-quotes/repository'
import { proposalKindLabels } from '@/features/engineering-quotes/types'

export default function EngineeringDashboardPage() {
  const isDemo = isEngineeringDemoMode()
  const [proposals, setProposals] = useState<EngineeringProposalRecord[]>(() => isDemo
    ? engineeringProposals.map((proposal) => ({
      ...proposal,
      clientId: null,
      expectedUpdatedAt: new Date().toISOString(),
      revision: 0,
    }))
    : [])
  const [loading, setLoading] = useState(!isDemo)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (isDemo) return
    let active = true
    engineeringRepository.listProposals().then((rows) => {
      if (active) setProposals(rows)
    }).catch(() => {
      if (active) {
        setProposals([])
        setError('Não foi possível carregar o resumo da Engenharia SST. Verifique a conexão e tente novamente.')
      }
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [isDemo, retry])

  const inDraft = proposals.filter((item) => item.status === 'draft').length
  const issued = proposals.filter((item) => item.status === 'issued' || item.status === 'negotiation').length
  const approved = proposals.filter((item) => item.status === 'approved').length
  const negotiatedValue = proposals
    .filter((item) => item.status === 'negotiation')
    .reduce((sum, item) => sum + item.valueCents, 0)

  return <div className="mx-auto max-w-[1280px]">
    <EngineeringHeader title="Visão geral" description="Resumo das propostas comerciais da Engenharia SST." actions={<Link to="/engenharia/propostas/nova"><Button><FilePlus2 className="size-4" /> Nova proposta</Button></Link>} />
    {isDemo && <DemoBanner />}
    {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{error}</span><Button variant="outline" onClick={() => { setLoading(true); setError(null); setRetry((value) => value + 1) }}>Tentar novamente</Button></div>}
    <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Propostas em elaboração" value={loading ? '—' : String(inDraft)} caption={isDemo ? 'Dados demonstrativos' : 'Rascunhos persistidos'} icon={FileText} />
      <StatCard label="Propostas emitidas" value={loading ? '—' : String(issued)} caption="Emitidas ou em negociação" icon={ListChecks} />
      <StatCard label="Propostas aprovadas" value={loading ? '—' : String(approved)} caption="Registros do repositório" icon={BarChart3} />
      <StatCard label="Valor em negociação" value={loading ? '—' : formatCents(negotiatedValue)} caption="Propostas em negociação" />
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
      <Panel>
        <PanelTitle icon={FileText} title="Propostas recentes" description={isDemo ? 'Registros locais demonstrativos.' : 'Últimas propostas retornadas pelo repositório.'} />
        {loading ? <div role="status" className="py-8 text-sm text-slate-600">Carregando propostas…</div> : proposals.length === 0 ? (
          <p className="py-8 text-sm text-slate-600">{error ? 'O resumo ficará disponível quando a conexão for restabelecida.' : 'Nenhuma proposta disponível.'}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {proposals.slice(0, 4).map((proposal) => <Link key={proposal.id} to={`/engenharia/propostas/${proposal.id}`} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0 hover:bg-slate-50"><div className="min-w-0"><p className="truncate font-semibold text-slate-950">{proposal.title}</p><p className="mt-1 truncate text-sm text-slate-500">{proposal.client} · {proposal.number}</p></div><div className="hidden shrink-0 text-right sm:block"><p className="text-sm font-semibold text-slate-800">{formatCents(proposal.valueCents)}</p><p className="text-xs text-slate-500">{proposalKindLabels[proposal.kind]}</p></div><ArrowRight className="size-4 shrink-0 text-slate-400" /></Link>)}
          </div>
        )}
      </Panel>
      <Panel>
        <PanelTitle icon={Plus} title="Ações rápidas" description="Atalhos do módulo Engenharia SST." />
        <div className="grid gap-3">
          <Link to="/engenharia/propostas/nova"><Button className="w-full justify-start"><FilePlus2 className="size-4" /> Criar proposta</Button></Link>
          <Link to="/engenharia/servicos"><Button variant="outline" className="w-full justify-start"><ListChecks className="size-4" /> Explorar catálogo</Button></Link>
          <Link to="/engenharia/modelos"><Button variant="outline" className="w-full justify-start"><FileText className="size-4" /> Ver modelos documentais</Button></Link>
        </div>
      </Panel>
    </div>
  </div>
}
