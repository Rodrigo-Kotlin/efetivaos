import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Pencil, Printer } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState, ErrorState, PageHeader, TableSkeleton } from '@/components/shared/operational-ui'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DemoModeNotice } from '@/features/exam-quotes/components/demo-mode-notice'
import { ExamQuotePreview } from '@/features/exam-quotes/components/exam-quote-preview'
import { effectiveStatus, effectiveStatusLabel } from '@/features/exam-quotes/lib/format'
import { examQuotePdfFileName, downloadExamQuotePdf } from '@/features/exam-quotes/pdf/exam-quote-pdf'
import { useExamQuote, useExamQuoteSettings } from '@/features/exam-quotes/queries/exam-quote-queries'

export default function ExamQuotePreviewPage() {
  const { quoteId } = useParams<{ quoteId: string }>()
  const navigate = useNavigate()
  const quoteQuery = useExamQuote(quoteId)
  const settingsQuery = useExamQuoteSettings()

  if (quoteQuery.isLoading || settingsQuery.isLoading) return <TableSkeleton columns={4} />

  if (quoteQuery.isError || settingsQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void quoteQuery.refetch()
          void settingsQuery.refetch()
        }}
      />
    )
  }

  if (!quoteQuery.data || !settingsQuery.data) {
    return (
      <EmptyState
        title="Orçamento não encontrado"
        description="O registro pode ter sido excluído ou o endereço está incorreto."
        action={<Button onClick={() => navigate('/comercial/orcamentos-exames')}>Voltar à lista</Button>}
      />
    )
  }

  const quote = quoteQuery.data
  const settings = settingsQuery.data
  const fileName = examQuotePdfFileName(quote)

  function handleDownload() {
    try {
      downloadExamQuotePdf(quote, settings)
      toast.success(`PDF gerado: ${fileName}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível gerar o PDF.')
    }
  }

  return (
    <div className="mx-auto max-w-[1280px]">
      <div className="no-print">
        <PageHeader
          eyebrow="Comercial · Orçamentos de Exames"
          title={`Prévia ${quote.number}`}
          description="Confira o documento antes de baixar. A prévia usa o mesmo conteúdo do PDF A4 e o número de páginas é definido pelo conteúdo."
          actions={
            <>
              <Button variant="ghost" onClick={() => navigate('/comercial/orcamentos-exames')}><ArrowLeft className="size-4" /> Lista</Button>
              <Button variant="outline" onClick={() => navigate(`/comercial/orcamentos-exames/${quote.id}`)}><Pencil className="size-4" /> Editar</Button>
              <Button variant="outline" onClick={() => window.print()}><Printer className="size-4" /> Imprimir</Button>
              <Button onClick={handleDownload}><Download className="size-4" /> Baixar PDF</Button>
            </>
          }
        />
        <DemoModeNotice />
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
          <Badge variant={quote.status === 'approved' ? 'default' : 'outline'}>{effectiveStatusLabel(quote)}</Badge>
          <Badge variant="secondary">{effectiveStatus(quote) === 'expired' && quote.status !== 'cancelled' ? 'Validade encerrada' : `Versão ${quote.version}`}</Badge>
          <span className="text-slate-600">Arquivo: <code className="break-all text-xs">{fileName}</code></span>
          <span className="ml-auto text-xs text-slate-500">Página institucional {quote.includeInstitutionalPage && settings.clinicImages.length > 0 ? 'incluída' : 'não incluída'}</span>
        </div>
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          A impressão do navegador é apenas uma conferência visual. O arquivo oficial deve ser gerado pelo botão
          <strong> Baixar PDF</strong>, que aplica cabeçalho, rodapé, numeração e quebras de página automáticas.
        </div>
      </div>

      <div className="no-print overflow-x-auto rounded-2xl border border-slate-200 bg-slate-200/60 p-3 sm:p-6">
        <ExamQuotePreview quote={quote} settings={settings} />
      </div>

      <div className="hidden print:block">
        <ExamQuotePreview quote={quote} settings={settings} />
      </div>
    </div>
  )
}
