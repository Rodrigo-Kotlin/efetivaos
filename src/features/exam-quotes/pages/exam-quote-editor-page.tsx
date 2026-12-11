import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { ErrorState, PageHeader, TableSkeleton } from '@/components/shared/operational-ui'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/auth-context'
import ExamQuoteForm from '@/features/exam-quotes/pages/exam-quote-form'
import { buildEmptyExamQuote, todayIso } from '@/features/exam-quotes/lib/format'
import { renderNumberPattern } from '@/features/exam-quotes/lib/numbering'
import { downloadExamQuotePdf } from '@/features/exam-quotes/pdf/exam-quote-pdf'
import {
  useDuplicateExamQuote,
  useExamCatalog,
  useExamClientOptions,
  useExamQuote,
  useExamQuoteRevisions,
  useExamQuoteSettings,
  useSaveExamQuote,
} from '@/features/exam-quotes/queries/exam-quote-queries'
import { isExamQuoteConflictError, isExamQuoteTimeoutError } from '@/features/exam-quotes/repository/supabase-repository'
import type { ExamQuote, ExamQuoteSaveInput, ExamQuoteSettings } from '@/features/exam-quotes/types'

export default function ExamQuoteEditorPage() {
  const { quoteId } = useParams<{ quoteId: string }>()
  const navigate = useNavigate()
  const { profile, user } = useAuth()
  const actorName = profile?.full_name || user?.email?.split('@')[0] || 'Equipe comercial'

  const quoteQuery = useExamQuote(quoteId)
  const settingsQuery = useExamQuoteSettings()
  const catalogQuery = useExamCatalog(true)
  const clients = useExamClientOptions()
  const revisionsQuery = useExamQuoteRevisions(quoteId)
  const saveMutation = useSaveExamQuote()
  const duplicateMutation = useDuplicateExamQuote()

  const emptyQuote = useMemo(() => {
    const settings = settingsQuery.data
    if (!settings) return null
    const year = Number(todayIso().slice(0, 4))
    const previewNumber = renderNumberPattern(settings.numberPattern, { year, sequence: 0 })
    return buildEmptyExamQuote(settings, previewNumber, actorName)
  }, [settingsQuery.data, actorName])

  if (settingsQuery.isLoading || catalogQuery.isLoading) {
    return <TableSkeleton columns={4} />
  }

  if (settingsQuery.isError || catalogQuery.isError) {
    return (
      <ErrorState
        title="Não foi possível carregar o orçamento"
        message="Verifique o armazenamento local e tente novamente."
        onRetry={() => {
          void settingsQuery.refetch()
          void catalogQuery.refetch()
        }}
      />
    )
  }

  if (quoteId && quoteQuery.isLoading) return <TableSkeleton columns={5} />

  if (quoteId && !quoteQuery.data && !quoteQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader
          eyebrow="Comercial · Orçamentos de Exames"
          title="Orçamento não encontrado"
          description="O registro pode ter sido excluído em outra aba ou o endereço está incorreto."
          actions={<Button onClick={() => navigate('/comercial/orcamentos-exames')}>Voltar à lista</Button>}
        />
      </div>
    )
  }

  const quote = quoteQuery.data ?? emptyQuote
  const settings = settingsQuery.data
  if (!quote || !settings) return <TableSkeleton columns={4} />

  const activeQuote: ExamQuote = quote
  const activeSettings: ExamQuoteSettings = settings

  async function handleSave(input: ExamQuoteSaveInput) {
    try {
      const saved = await saveMutation.mutateAsync(input)
      toast.success(input.status === 'draft' ? 'Rascunho salvo.' : `Proposta ${saved.number} salva como ${input.status}.`)
      if (!quoteId) navigate(`/comercial/orcamentos-exames/${saved.id}`, { replace: true })
    } catch (error) {
      if (quoteId && (isExamQuoteTimeoutError(error) || isExamQuoteConflictError(error))) {
        const [currentQuote] = await Promise.all([
          quoteQuery.refetch(),
          revisionsQuery.refetch(),
        ])
        if (isExamQuoteTimeoutError(error) && currentQuote.data && !currentQuote.error) {
          toast.warning('A solicitação expirou. O estado atual foi recarregado; não repetimos automaticamente para evitar uma revisão duplicada.')
          return
        }
        if (currentQuote.error) {
          toast.error('Não foi possível confirmar o estado atual do orçamento. Atualize a página antes de tentar novamente.')
          return
        }
        toast.error('O orçamento foi alterado em outra sessão. O estado atual foi recarregado; revise os dados antes de tentar novamente.')
        return
      }
      throw error
    }
  }

  function handleDownload() {
    try {
      const fileName = downloadExamQuotePdf(activeQuote, activeSettings)
      toast.success(`PDF gerado: ${fileName}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível gerar o PDF.')
    }
  }

  function handleDuplicate() {
    duplicateMutation.mutate(activeQuote.id, {
      onSuccess: (copy) => {
        toast.success(`Orçamento duplicado como ${copy.number}.`)
        navigate(`/comercial/orcamentos-exames/${copy.id}`)
      },
      onError: (error) => toast.error(error instanceof Error ? error.message : 'Não foi possível duplicar.'),
    })
  }

  return (
    <ExamQuoteForm
      key={quote.id ? `${quote.id}-${quote.updatedAt}` : `new-${quote.number}`}
      quote={quote}
      settings={settings}
      catalog={catalogQuery.data ?? []}
      clients={clients.data}
      pending={saveMutation.isPending || duplicateMutation.isPending}
      revisionCount={revisionsQuery.data?.length ?? 0}
      onSave={handleSave}
      onPreview={() => {
        if (!quote.id) {
          toast.info('Salve o rascunho antes de abrir a prévia completa.')
          return
        }
        navigate(`/comercial/orcamentos-exames/${quote.id}/previa`)
      }}
      onDownload={handleDownload}
      onBack={() => navigate('/comercial/orcamentos-exames')}
      onDuplicate={handleDuplicate}
      onHistory={() => {
        if (quote.id) navigate(`/comercial/orcamentos-exames/${quote.id}/historico`)
      }}
    />
  )
}
