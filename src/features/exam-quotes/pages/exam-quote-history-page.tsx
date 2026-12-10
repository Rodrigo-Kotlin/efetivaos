import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react'

import { EmptyState, ErrorState, PageHeader, TableSkeleton, TableShell } from '@/components/shared/operational-ui'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DemoModeNotice } from '@/features/exam-quotes/components/demo-mode-notice'
import { calculateTotals } from '@/features/exam-quotes/lib/calculations'
import { formatDate, formatDateTime } from '@/features/exam-quotes/lib/format'
import { formatCents } from '@/features/exam-quotes/lib/money'
import { useExamQuote, useExamQuoteRevisions } from '@/features/exam-quotes/queries/exam-quote-queries'
import type { ExamQuoteRevision } from '@/features/exam-quotes/types'

function RevisionDetails({ revision }: { revision: ExamQuoteRevision }) {
  const totals = calculateTotals(revision.snapshot)
  return (
    <div className="mt-3 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 lg:grid-cols-2">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Itens da versão</p>
        <ul className="mt-2 space-y-1 text-sm text-slate-700">
          {revision.snapshot.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3">
              <span>{item.description}</span>
              <span className="shrink-0 tabular-nums text-slate-500">
                {item.quantity} × {formatCents(item.unitPriceCents)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="text-sm text-slate-700">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Valores e condições</p>
        <p className="mt-2">Subtotal: {formatCents(totals.grossCents)}</p>
        <p>Descontos: {formatCents(totals.itemDiscountCents + totals.quoteDiscountCents)}</p>
        <p className="font-semibold text-emerald-900">Total: {formatCents(totals.netCents)}</p>
        <p className="mt-2">Emissão: {formatDate(revision.snapshot.issueDate)} · validade {revision.snapshot.validityDays} dias</p>
        <p>Cliente: {revision.snapshot.client.legalName}</p>
        <p>Programas: {revision.snapshot.programs.length}</p>
        {revision.snapshot.discountReason && <p>Justificativa: {revision.snapshot.discountReason}</p>}
      </div>
    </div>
  )
}

export default function ExamQuoteHistoryPage() {
  const { quoteId } = useParams<{ quoteId: string }>()
  const navigate = useNavigate()
  const quoteQuery = useExamQuote(quoteId)
  const revisionsQuery = useExamQuoteRevisions(quoteId)
  const [expanded, setExpanded] = useState<string | null>(null)

  if (quoteQuery.isLoading || revisionsQuery.isLoading) return <TableSkeleton columns={4} />

  if (quoteQuery.isError || revisionsQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void quoteQuery.refetch()
          void revisionsQuery.refetch()
        }}
      />
    )
  }

  if (!quoteQuery.data) {
    return (
      <EmptyState
        title="Orçamento não encontrado"
        description="Não foi possível localizar o orçamento solicitado."
        action={<Button onClick={() => navigate('/comercial/orcamentos-exames')}>Voltar à lista</Button>}
      />
    )
  }

  const quote = quoteQuery.data
  const revisions = revisionsQuery.data ?? []
  const totals = calculateTotals(quote)

  return (
    <div className="mx-auto max-w-[1080px]">
      <PageHeader
        eyebrow="Comercial · Orçamentos de Exames"
        title={`Histórico de ${quote.number}`}
        description="Cada salvamento de uma proposta emitida cria uma versão imutável. Os valores da versão atual não são recalculados pelo catálogo."
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate('/comercial/orcamentos-exames')}><ArrowLeft className="size-4" /> Lista</Button>
            <Button variant="outline" onClick={() => navigate(`/comercial/orcamentos-exames/${quote.id}`)}>Abrir orçamento</Button>
          </>
        }
      />

      <DemoModeNotice />

      <section className="mb-5 grid gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 sm:grid-cols-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Versão atual</p>
          <p className="mt-1 font-serif text-2xl font-semibold">v{quote.version}</p>
          <Badge variant={quote.status === 'approved' ? 'default' : 'outline'}>{quote.status}</Badge>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Cliente</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{quote.client.legalName}</p>
          <p className="text-xs text-slate-600">{quote.client.taxId || 'Sem CPF/CNPJ'}</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Total atual</p>
          <p className="mt-1 text-sm font-semibold">{totals.hasGlobalTotals ? formatCents(totals.netCents) : 'Sem total global'}</p>
          <p className="text-xs text-slate-600">Emitido em {formatDate(quote.issueDate)}</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Revisões</p>
          <p className="mt-1 font-serif text-2xl font-semibold">{revisions.length}</p>
          <p className="text-xs text-slate-600">A versão atual não aparece na lista abaixo.</p>
        </div>
      </section>

      {revisions.length === 0 ? (
        <EmptyState
          title="Nenhuma revisão registrada"
          description="Propostas em rascunho não geram histórico. Ao salvar uma proposta já emitida, a versão anterior será preservada aqui."
          action={<Button variant="outline" onClick={() => navigate(`/comercial/orcamentos-exames/${quote.id}`)}>Voltar ao orçamento</Button>}
        />
      ) : (
        <TableShell>
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Versão preservada</th>
                <th className="px-4 py-3">Motivo</th>
                <th className="px-4 py-3">Registrada em</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {revisions.map((revision) => {
                const revisionTotals = calculateTotals(revision.snapshot)
                const isOpen = expanded === revision.id
                return (
                  <tr key={revision.id} className="border-b border-slate-100 align-top last:border-0">
                    <td className="px-4 py-3 font-semibold">v{revision.version}</td>
                    <td className="px-4 py-3 text-slate-600">{revision.reason}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDateTime(revision.createdAt)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCents(revisionTotals.netCents)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setExpanded(isOpen ? null : revision.id)}>
                        {isOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                        {isOpen ? 'Fechar' : 'Ver'}
                      </Button>
                      {isOpen && (
                        <div className="mt-2 text-left">
                          <RevisionDetails revision={revision} />
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  )
}
