import { AlertTriangle, CheckCircle2, CircleDollarSign, FileText, Info, LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/shared/operational-ui'
import { cn } from '@/lib/utils'

import { proposalStatusLabels, type ProposalStatus } from '@/features/engineering-quotes/types'

export function DemoBanner() {
  return (
    <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950" role="note">
      <Info className="mt-0.5 size-4 shrink-0 text-amber-700" />
      <div><strong>Modo demonstrativo.</strong> Estes dados são fixtures locais e não representam registros produtivos. Nenhuma ação será salva nesta etapa.</div>
    </div>
  )
}

export function EngineeringHeader(props: { title: string; description: string; actions?: ReactNode }) {
  return <PageHeader eyebrow="Engenharia SST" title={props.title} description={props.description} actions={props.actions ?? null} />
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6', className)}>{children}</section>
}

export function PanelTitle({ icon: Icon = FileText, title, description }: { icon?: LucideIcon; title: string; description?: string }) {
  return <div className="mb-5 flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon className="size-5" /></span><div><h2 className="font-serif text-xl font-semibold text-slate-950">{title}</h2>{description && <p className="mt-1 text-sm text-slate-600">{description}</p>}</div></div>
}

export function StatCard({ label, value, caption, icon: Icon = CircleDollarSign }: { label: string; value: string; caption: string; icon?: LucideIcon }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-3"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p><Icon className="size-4 text-emerald-700" /></div><p className="mt-2 font-serif text-2xl font-semibold text-slate-950">{value}</p><p className="mt-1 text-xs text-slate-500">{caption}</p></div>
}

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  const variant = status === 'approved' ? 'default' : status === 'rejected' || status === 'cancelled' ? 'warning' : status === 'issued' || status === 'negotiation' ? 'outline' : 'secondary'
  const Icon = status === 'approved' ? CheckCircle2 : status === 'rejected' || status === 'cancelled' ? AlertTriangle : FileText
  return <Badge variant={variant}><Icon className="size-3.5" /> {proposalStatusLabels[status]}</Badge>
}

export function LoadingBlock() {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="Carregando"><span className="sr-only">Carregando dados demonstrativos...</span>{[1, 2, 3, 4].map((item) => <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-200" />)}</div>
}

export function DisabledAction({ children }: { children: ReactNode }) {
  return <Button variant="outline" disabled title="Indisponível na etapa demonstrativa">{children}</Button>
}

export function BusyLabel() {
  return <span className="inline-flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin" /> Processando demonstração</span>
}
