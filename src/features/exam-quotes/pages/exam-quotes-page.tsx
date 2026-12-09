import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, Download, Eye, FilePlus2, LibraryBig, Pencil, Settings2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { PageHeader, TableShell, TableSkeleton, EmptyState, ErrorState } from '@/components/shared/operational-ui'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import { calculateTotals } from '@/features/exam-quotes/lib/calculations'
import { effectiveStatus, effectiveStatusLabel, formatDate } from '@/features/exam-quotes/lib/format'
import { formatCents } from '@/features/exam-quotes/lib/money'
import { downloadExamQuotePdf } from '@/features/exam-quotes/pdf/exam-quote-pdf'
import {
  useDeleteExamQuoteDraft,
  useDuplicateExamQuote,
  useExamQuoteSettings,
  useExamQuotes,
} from '@/features/exam-quotes/queries/exam-quote-queries'
import type { ExamQuote, ExamQuoteFilters, ExamQuoteStatus } from '@/features/exam-quotes/types'

const statusOptions: Array<{ value: ExamQuoteFilters['status']; label: string }> = [
  { value: 'all', label: 'Todos os status' },
  { value: 'draft', label: 'Rascunho' },
  { value: 'issued', label: 'Emitido' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'rejected', label: 'Rejeitado' },
  { value: 'cancelled', label: 'Cancelado' },
  { value: 'expired', label: 'Vencido' },
]

function statusVariant(status: ExamQuoteStatus | 'expired'): 'default' | 'secondary' | 'outline' | 'warning' {
  if (status === 'approved') return 'default'
  if (status === 'issued') return 'outline'
  if (status === 'rejected' || status === 'expired') return 'warning'
  return 'secondary'
}

function QuoteRowActions({
  quote,
  onPreview,
  onDownload,
  onDuplicate,
  onDelete,
}: {
  quote: ExamQuote
  onPreview: () => void
  onDownload: () => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" onClick={onPreview} aria-label={`Prévia do orçamento ${quote.number}`} title="Prévia">
        <Eye className="size-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={onDownload} aria-label={`Baixar PDF do orçamento ${quote.number}`} title="Baixar PDF">
        <Download className="size-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={onDuplicate} aria-label={`Duplicar orçamento ${quote.number}`} title="Duplicar">
        <Copy className="size-4" />
      </Button>
      <Link to={`/comercial/orcamentos-exames/${quote.id}`} aria-label={`Editar orçamento ${quote.number}`} title="Editar">
        <Button variant="ghost" size="icon" tabIndex={-1}><Pencil className="size-4" /></Button>
      </Link>
      {quote.status === 'draft' && (
        <Button variant="ghost" size="icon" onClick={onDelete} aria-label={`Excluir rascunho ${quote.number}`} title="Excluir rascunho">
          <Trash2 className="size-4 text-red-600" />
        </Button>
      )}
    </div>
  )
}

export default function ExamQuotesPage() {
  const navigate = useNavigate()
  const { profile, user } = useAuth()
  const actorName = profile?.full_name || user?.email?.split('@')[0] || 'Equipe comercial'
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ExamQuoteFilters['status']>('all')
  const [issuedFrom, setIssuedFrom] = useState('')
  const [issuedTo, setIssuedTo] = useState('')

  const filters = useMemo<ExamQuoteFilters>(
    () => ({ search, status, issuedFrom: issuedFrom || undefined, issuedTo: issuedTo || undefined }),
    [search, status, issuedFrom, issuedTo],
  )

  const quotesQuery = useExamQuotes(filters)
  const settingsQuery = useExamQuoteSettings()
  const duplicateMutation = useDuplicateExamQuote()
  const deleteMutation = useDeleteExamQuoteDraft()

  const quotes = useMemo(() => quotesQuery.data ?? [], [quotesQuery.data])
  const summary = useMemo(() => {
    const totals = quotes.map((quote) => calculateTotals(quote))
    return {
      total: quotes.length,
      open: quotes.filter((quote) => quote.status === 'draft' || quote.status === 'issued').length,
      approved: quotes.filter((quote) => quote.status === 'approved').length,
      value: totals.reduce((sum, total) => sum + total.netCents, 0),
    }
  }, [quotes])

  async function handleDownload(quote: ExamQuote) {
    try {
      const settings = settingsQuery.data
      if (!settings) throw new Error('Configurações do orçamento ainda não carregaram.')
      const fileName = downloadExamQuotePdf(quote, settings)
      toast.success(`PDF gerado: ${fileName}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível gerar o PDF.')
    }
  }

  function handleDuplicate(quote: ExamQuote) {
    duplicateMutation.mutate(quote.id, {
      onSuccess: (copy) => {
        toast.success(`Orçamento duplicado como ${copy.number}.`)
        navigate(`/comercial/orcamentos-exames/${copy.id}`)
      },
      onError: (error) => toast.error(error instanceof Error ? error.message : 'Não foi possível duplicar o orçamento.'),
    })
  }

  function handleDelete(quote: ExamQuote) {
    if (!window.confirm(`Excluir o rascunho ${quote.number}? Esta ação não pode ser desfeita.`)) return
    deleteMutation.mutate(quote.id, {
      onSuccess: () => toast.success('Rascunho excluído.'),
      onError: (error) => toast.error(error instanceof Error ? error.message : 'Não foi possível excluir o rascunho.'),
    })
  }

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader
        eyebrow="Comercial"
        title="Orçamentos de Exames"
        description="Propostas de exames ocupacionais com tabela unitária ou orçamento quantitativo, cálculo seguro e PDF institucional."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/comercial/orcamentos-exames/catalogo')}>
              <LibraryBig className="size-4" /> Catálogo
            </Button>
            <Button variant="outline" onClick={() => navigate('/comercial/orcamentos-exames/configuracoes')}>
              <Settings2 className="size-4" /> Configurações
            </Button>
            <Button onClick={() => navigate('/comercial/orcamentos-exames/novo')}>
              <FilePlus2 className="size-4" /> Novo orçamento
            </Button>
          </>
        }
      />

      <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <strong className="font-semibold">Modo demonstração local.</strong> Os dados desta tela ficam no navegador e não
        alteram a base de produção. A emissão oficial depende da migração `20261209000100_create_exam_quotes.sql`,
        preparada mas não aplicada.
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Orçamentos filtrados', String(summary.total)],
          ['Em aberto', String(summary.open)],
          ['Aprovados', String(summary.approved)],
          ['Valor líquido filtrado', formatCents(summary.value)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-slate-950">{value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-4">
        <div>
          <label htmlFor="quote-search" className="text-xs font-semibold text-slate-700">Buscar</label>
          <input
            id="quote-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Número, cliente, CNPJ ou responsável"
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700"
          />
        </div>
        <div>
          <label htmlFor="quote-status" className="text-xs font-semibold text-slate-700">Status</label>
          <select
            id="quote-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as ExamQuoteFilters['status'])}
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-700"
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="quote-from" className="text-xs font-semibold text-slate-700">Emitido de</label>
          <input id="quote-from" type="date" value={issuedFrom} onChange={(event) => setIssuedFrom(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" />
        </div>
        <div>
          <label htmlFor="quote-to" className="text-xs font-semibold text-slate-700">Emitido até</label>
          <input id="quote-to" type="date" value={issuedTo} onChange={(event) => setIssuedTo(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" />
        </div>
      </div>

      {quotesQuery.isLoading ? (
        <TableSkeleton columns={7} />
      ) : quotesQuery.isError ? (
        <ErrorState onRetry={() => void quotesQuery.refetch()} />
      ) : quotes.length === 0 ? (
        <EmptyState
          title="Nenhum orçamento encontrado"
          description="Ajuste os filtros ou crie a primeira proposta de exames ocupacionais."
          action={<Button onClick={() => navigate('/comercial/orcamentos-exames/novo')}><FilePlus2 className="size-4" /> Novo orçamento</Button>}
        />
      ) : (
        <>
          <div className="hidden md:block">
            <TableShell>
              <table className="w-full min-w-[980px] text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Número / versão</th>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">Emissão</th>
                    <th className="px-4 py-3">Validade</th>
                    <th className="px-4 py-3">Modalidade</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Valor</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.map((quote) => {
                    const effective = effectiveStatus(quote)
                    const totals = calculateTotals(quote)
                    return (
                      <tr key={quote.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-950">{quote.number}</p>
                          <p className="text-xs text-slate-500">v{quote.version} · {quote.items.length} exame(s)</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="max-w-[220px] truncate font-medium text-slate-900">{quote.client.legalName}</p>
                          <p className="text-xs text-slate-500">{quote.client.taxId || 'Sem CPF/CNPJ'}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{formatDate(quote.issueDate)}</td>
                        <td className="px-4 py-3 text-slate-600">{formatDate(quote.dueDate)}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {quote.pricingMode === 'quantitative' ? 'Quantitativo' : 'Tabela unitária'}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={statusVariant(effective)}>{effectiveStatusLabel(quote)}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {totals.hasGlobalTotals ? formatCents(totals.netCents) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <QuoteRowActions
                            quote={quote}
                            onPreview={() => navigate(`/comercial/orcamentos-exames/${quote.id}/previa`)}
                            onDownload={() => void handleDownload(quote)}
                            onDuplicate={() => handleDuplicate(quote)}
                            onDelete={() => handleDelete(quote)}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableShell>
          </div>

          <div className="grid gap-3 md:hidden">
            {quotes.map((quote) => {
              const totals = calculateTotals(quote)
              return (
                <div key={quote.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">{quote.number} · v{quote.version}</p>
                      <p className="mt-0.5 font-semibold text-slate-950">{quote.client.legalName}</p>
                    </div>
                    <Badge variant={statusVariant(effectiveStatus(quote))}>{effectiveStatusLabel(quote)}</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="text-slate-500">{formatDate(quote.issueDate)} · {quote.pricingMode === 'quantitative' ? 'Quantitativo' : 'Tabela'}</span>
                    <span className="font-semibold">{totals.hasGlobalTotals ? formatCents(totals.netCents) : '—'}</span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" onClick={() => navigate(`/comercial/orcamentos-exames/${quote.id}`)}><Pencil className="size-4" /> Abrir</Button>
                    <Button size="sm" variant="outline" onClick={() => navigate(`/comercial/orcamentos-exames/${quote.id}/previa`)}><Eye className="size-4" /> Prévia</Button>
                    <Button size="sm" variant="outline" onClick={() => void handleDownload(quote)} aria-label="Baixar PDF"><Download className="size-4" /></Button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      <p className="mt-6 text-xs text-slate-500">
        Responsável atual: <strong>{actorName}</strong>. O número é reservado no momento da criação e o histórico de
        revisões preserva os valores já emitidos.
      </p>
    </div>
  )
}
