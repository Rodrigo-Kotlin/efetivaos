import { ArrowUpDown, Copy, Eye, FilePlus2, Filter, RefreshCw, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { DemoBanner, EngineeringHeader, Panel, ProposalStatusBadge } from '@/features/engineering-quotes/components/engineering-ui'
import { formatCents } from '@/features/engineering-quotes/lib/format'
import { engineeringRepository, ENGINEERING_REPOSITORY_MODE, isEngineeringDemoMode } from '@/features/engineering-quotes/repository'
import type { EngineeringProposalRecord } from '@/features/engineering-quotes/repository'
import { proposalStatusLabels, type ProposalStatus } from '@/features/engineering-quotes/types'

export default function EngineeringProposalsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | ProposalStatus>('all')
  const [category, setCategory] = useState('all')
  const [sortAsc, setSortAsc] = useState(false)
  const [repositoryProposals, setRepositoryProposals] = useState<EngineeringProposalRecord[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const requestId = useRef(0)
  const [refresh, setRefresh] = useState(0)
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null)
  useEffect(() => {
    const currentRequest = ++requestId.current
    let active = true
    engineeringRepository.listProposals({ search, status }).then((items) => {
      if (active && currentRequest === requestId.current) { setRepositoryProposals(items); setError(null); setLoading(false) }
    }).catch((cause: unknown) => {
      if (active && currentRequest === requestId.current) {
        setRepositoryProposals([])
        setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as propostas.')
        setLoading(false)
      }
    })
    return () => { active = false }
  }, [search, status, refresh])
  async function duplicateProposal(proposal: EngineeringProposalRecord) {
    if (!window.confirm(`Criar uma cópia independente de "${proposal.title}"? A cópia será um novo rascunho sem numeração oficial.`)) return
    setDuplicatingId(proposal.id)
    setError(null)
    try {
      const copy = await engineeringRepository.duplicate(proposal.id)
      navigate(`/engenharia/propostas/${copy.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível duplicar a proposta.')
    } finally {
      setDuplicatingId(null)
    }
  }
  const categories = [...new Set(repositoryProposals.map((item) => item.category))]
  const proposals = useMemo(() => repositoryProposals
    .filter((proposal) => {
      const term = search.trim().toLocaleLowerCase('pt-BR')
      return (!term || `${proposal.number} ${proposal.client} ${proposal.title}`.toLocaleLowerCase('pt-BR').includes(term))
        && (status === 'all' || proposal.status === status)
        && (category === 'all' || proposal.category === category)
    })
    .sort((a, b) => sortAsc ? a.title.localeCompare(b.title) : b.updatedAt.localeCompare(a.updatedAt)), [category, repositoryProposals, search, sortAsc, status])

  return <div className="mx-auto max-w-[1280px]">
    <EngineeringHeader title="Propostas comerciais" description="Pesquise, filtre e acompanhe propostas persistidas de Engenharia SST." actions={<Link to="/engenharia/propostas/nova"><Button><FilePlus2 className="size-4" /> Nova proposta</Button></Link>} />
    {isEngineeringDemoMode() && <DemoBanner />}
    {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{error}</span><Button variant="outline" size="sm" onClick={() => { setLoading(true); setRefresh((value) => value + 1) }}><RefreshCw className="size-4" /> Tentar novamente</Button></div>}
    <Panel className="mb-5">
      <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_auto]">
        <label className="text-xs font-semibold text-slate-700">Pesquisar<input value={search} onChange={(event) => { setLoading(true); setSearch(event.target.value) }} placeholder="Número, cliente ou título" className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></label>
        <label className="text-xs font-semibold text-slate-700">Status<select value={status} onChange={(event) => { setLoading(true); setStatus(event.target.value as 'all' | ProposalStatus) }} className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-700"><option value="all">Todos os status</option>{Object.entries(proposalStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-semibold text-slate-700">Categoria<select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-700"><option value="all">Todas as categorias</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
        <Button variant="outline" className="self-end" onClick={() => setSortAsc((value) => !value)} title="Alternar ordenação"><ArrowUpDown className="size-4" /><span className="hidden xl:inline">Ordenar</span></Button>
      </div>
    </Panel>
    <Panel className="overflow-hidden p-0">
       <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><p className="font-semibold text-slate-950">{proposals.length} propostas</p><p className="text-xs text-slate-500">Persistência: {ENGINEERING_REPOSITORY_MODE}</p></div><Filter className="size-4 text-slate-400" /></div>
        {loading ? <div role="status" className="px-6 py-16 text-center text-sm text-slate-600">Carregando propostas…</div> : proposals.length === 0 ? <div className="px-6 py-16 text-center"><Search className="mx-auto size-8 text-slate-400" /><h2 className="mt-3 font-serif text-xl font-semibold">{error ? 'Não foi possível consultar' : 'Nenhuma proposta encontrada'}</h2><p className="mt-1 text-sm text-slate-600">{error ? 'Verifique a conexão e tente novamente.' : 'Crie uma proposta ou ajuste os filtros.'}</p>{!error && <Link to="/engenharia/propostas/nova"><Button className="mt-4"><FilePlus2 className="size-4" /> Criar proposta</Button></Link>}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500"><tr>{['Proposta', 'Cliente', 'Categoria', 'Atualização', 'Valor', 'Status', 'Ações'].map((header) => <th key={header} className="px-5 py-3">{header}</th>)}</tr></thead><tbody>{proposals.map((proposal) => <tr key={proposal.id} className="border-t border-slate-100 hover:bg-slate-50"><td className="px-5 py-4"><p className="font-semibold text-slate-950">{proposal.title}</p><p className="mt-1 text-xs text-slate-500">{proposal.number}</p></td><td className="px-5 py-4 text-slate-700">{proposal.client}</td><td className="px-5 py-4 text-slate-700">{proposal.category}</td><td className="px-5 py-4 text-slate-600">{new Date(proposal.updatedAt).toLocaleString('pt-BR')}</td><td className="px-5 py-4 font-semibold text-slate-800">{formatCents(proposal.valueCents)}</td><td className="px-5 py-4"><ProposalStatusBadge status={proposal.status} /></td><td className="px-5 py-4 text-right"><div className="flex justify-end gap-1"><Link to={`/engenharia/propostas/${proposal.id}`}><Button variant="ghost" size="sm"><Eye className="size-4" /> Ver</Button></Link><Button variant="ghost" size="sm" onClick={() => void duplicateProposal(proposal)} disabled={duplicatingId === proposal.id} aria-label={`Duplicar ${proposal.title}`}><Copy className="size-4" />{duplicatingId === proposal.id ? 'Duplicando…' : 'Duplicar'}</Button></div></td></tr>)}</tbody></table></div>}
    </Panel>
  </div>
}
