import { ArrowRight, BarChart3, FilePlus2, FileText, ListChecks, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { DemoBanner, EngineeringHeader, Panel, PanelTitle, StatCard } from '@/features/engineering-quotes/components/engineering-ui'
import { engineeringProposals } from '@/features/engineering-quotes/fixtures'
import { formatCents } from '@/features/engineering-quotes/lib/format'
import { proposalKindLabels } from '@/features/engineering-quotes/types'

export default function EngineeringDashboardPage() {
  const inDraft = engineeringProposals.filter((item) => item.status === 'draft').length
  const issued = engineeringProposals.filter((item) => item.status === 'issued' || item.status === 'negotiation').length
  const approved = engineeringProposals.filter((item) => item.status === 'approved').length
  const negotiatedValue = engineeringProposals.filter((item) => item.status === 'negotiation').reduce((sum, item) => sum + item.valueCents, 0)

  return <div className="mx-auto max-w-[1280px]">
    <EngineeringHeader title="Visão geral" description="Acompanhe o ciclo demonstrativo de propostas técnicas e comerciais de Engenharia SST." actions={<Link to="/engenharia/propostas/nova"><Button><FilePlus2 className="size-4" /> Nova proposta</Button></Link>} />
    <DemoBanner />
    <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Propostas em elaboração" value={String(inDraft)} caption="Fixtures demonstrativas" icon={FileText} />
      <StatCard label="Propostas emitidas" value={String(issued)} caption="Emitidas ou em negociação" icon={ListChecks} />
      <StatCard label="Propostas aprovadas" value={String(approved)} caption="Sem efeito produtivo" icon={BarChart3} />
      <StatCard label="Valor em negociação" value={formatCents(negotiatedValue)} caption="Referência demonstrativa" />
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
      <Panel>
        <PanelTitle icon={FileText} title="Propostas recentes" description="Últimas propostas do conjunto demonstrativo." />
        <div className="divide-y divide-slate-100">
          {engineeringProposals.slice(0, 4).map((proposal) => <Link key={proposal.id} to={`/engenharia/propostas/${proposal.id}`} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0 hover:bg-slate-50"><div className="min-w-0"><p className="truncate font-semibold text-slate-950">{proposal.title}</p><p className="mt-1 truncate text-sm text-slate-500">{proposal.client} · {proposal.number}</p></div><div className="hidden shrink-0 text-right sm:block"><p className="text-sm font-semibold text-slate-800">{formatCents(proposal.valueCents)}</p><p className="text-xs text-slate-500">{proposalKindLabels[proposal.kind]}</p></div><ArrowRight className="size-4 shrink-0 text-slate-400" /></Link>)}
        </div>
      </Panel>
      <Panel>
        <PanelTitle icon={Plus} title="Ações rápidas" description="Atalhos da interface inicial." />
        <div className="grid gap-3">
          <Link to="/engenharia/propostas/nova"><Button className="w-full justify-start"><FilePlus2 className="size-4" /> Criar proposta demonstrativa</Button></Link>
          <Link to="/engenharia/servicos"><Button variant="outline" className="w-full justify-start"><ListChecks className="size-4" /> Explorar catálogo</Button></Link>
          <Link to="/engenharia/modelos"><Button variant="outline" className="w-full justify-start"><FileText className="size-4" /> Ver modelos documentais</Button></Link>
        </div>
      </Panel>
    </div>
  </div>
}
