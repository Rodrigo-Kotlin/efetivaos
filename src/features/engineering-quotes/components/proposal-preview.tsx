import { Download, Eye, LockKeyhole } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'
import { formatCents } from '@/features/engineering-quotes/lib/format'
import { buildEngineeringPdfDocument } from '@/features/engineering-quotes/pdf/document-model'
import { downloadEngineeringPdf } from '@/features/engineering-quotes/pdf/engineering-pdf'
import type { EngineeringPdfCondition } from '@/features/engineering-quotes/pdf/types'
import { buildEqualInstallments, calculateQuote, pricingModeLabel } from '@/features/engineering-quotes/pricing/calculator'
import type { ExpenseDraft, GeneralAdjustment, InstallmentDraft, QuoteItemDraft, TaxInput } from '@/features/engineering-quotes/pricing/types'
import { proposalKindLabels, type ProposalKind } from '@/features/engineering-quotes/types'
import { templateForKind } from '@/features/engineering-quotes/technical/templates'
import type { TechnicalDraft } from '@/features/engineering-quotes/technical/types'

type Props = {
  title: string
  client: string
  kind: ProposalKind
  draft: TechnicalDraft
  items: QuoteItemDraft[]
  adjustment: GeneralAdjustment
  expenses: ExpenseDraft[]
  tax: TaxInput
  installmentsCount: number
  conditions: EngineeringPdfCondition
}

export function ProposalPreview({ title, client, kind, draft, items, adjustment, expenses, tax, installmentsCount, conditions }: Props) {
  const [exportError, setExportError] = useState('')
  const totalForInstallments = useMemo(() => calculateQuote(items, adjustment, expenses, tax, { count: 1, valuesCents: [0] }).totalCents, [adjustment, expenses, items, tax])
  const installmentValues = useMemo(() => buildEqualInstallments(totalForInstallments, installmentsCount), [installmentsCount, totalForInstallments])
  const calculation = useMemo(() => calculateQuote(items, adjustment, expenses, tax, { count: installmentsCount, valuesCents: installmentValues } satisfies InstallmentDraft), [adjustment, expenses, installmentValues, installmentsCount, items, tax])
  const visibleSections = draft.sections.filter((section) => section.visible)

  function exportPdf() {
    try {
      const document = buildEngineeringPdfDocument({
        kind,
        title,
        client,
        technicalSections: draft.sections,
        structuredFields: templateForKind(kind).fields.map((field) => ({ label: field.label, value: draft.fields[field.key] ?? '' })),
        templateId: draft.templateId,
        templateVersion: draft.templateVersion,
        items,
        adjustment,
        expenses,
        tax,
        installmentsCount,
        conditions,
      })
      const fileName = downloadEngineeringPdf(document)
      setExportError(`Arquivo demonstrativo preparado: ${fileName}`)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Não foi possível preparar o PDF demonstrativo.')
    }
  }

  return <div className="space-y-5">
    <div className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-4"><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-900"><LockKeyhole className="size-4" /> PRÉVIA DEMONSTRATIVA — SEM VALIDADE COMERCIAL</p><p className="mt-1 text-xs text-amber-800">Não é PDF definitivo, não possui numeração autoritativa, assinatura ou timbrado oficial.</p></div>
    <Panel><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><PanelTitle icon={Eye} title="Prévia estruturada" description="Representação local do documento com textos editáveis e investimento calculado pelo motor comercial." /><Button type="button" variant="outline" onClick={exportPdf}><Download className="size-4" /> Exportar PDF demonstrativo</Button></div>{exportError && <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{exportError}</p>}<div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"><div className="border-b-2 border-emerald-800 pb-5"><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">Engenharia SST · PRÉVIA</p><h1 className="mt-3 font-serif text-2xl font-semibold text-slate-950">{title || 'Proposta sem título'}</h1><p className="mt-2 text-sm text-slate-600">Cliente: {client || 'Cliente demonstrativo não definido'}</p><p className="mt-1 text-xs text-slate-500">Modelo: {proposalKindLabels[kind]} · Documento local demonstrativo</p></div>{Object.entries(draft.fields).some(([, value]) => value.trim()) && <div className="mt-5 rounded-lg bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Dados estruturados</p><dl className="mt-3 grid gap-3 sm:grid-cols-2">{templateForKind(kind).fields.filter((field) => draft.fields[field.key]?.trim()).map((field) => <div key={field.key}><dt className="text-xs font-semibold text-slate-500">{field.label}</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{draft.fields[field.key]}</dd></div>)}</dl></div>}<div className="mt-6 space-y-6">{visibleSections.map((section) => <section key={section.id} className="border-b border-slate-100 pb-5 last:border-0"><h2 className="font-serif text-lg font-semibold text-slate-950">{section.title}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">{section.content || 'Conteúdo não informado.'}</p>{['investment', 'monthly-fee'].includes(section.key) && <CommercialTable items={items} calculation={calculation} />}</section>)}</div><div className="mt-5 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">Prévia local. Nenhuma assinatura, registro profissional ou obrigação jurídica foi inventada.</div></div></Panel>
  </div>
}

 function CommercialTable({ items, calculation }: { items: QuoteItemDraft[]; calculation: ReturnType<typeof calculateQuote> }) {
  return <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[660px] text-left text-sm"><caption className="sr-only">Quadro comercial demonstrativo</caption><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-3 py-2">Serviço</th><th className="px-3 py-2">Unidade</th><th className="px-3 py-2">Modo</th><th className="px-3 py-2 text-right">Valor líquido</th></tr></thead><tbody>{items.length === 0 ? <tr><td colSpan={4} className="px-3 py-4 text-slate-500">Nenhum serviço selecionado.</td></tr> : items.map((item) => <tr key={item.id} className="border-t border-slate-100"><td className="px-3 py-2 font-medium text-slate-800">{item.description}</td><td className="px-3 py-2 text-slate-600">{item.unitLabel}</td><td className="px-3 py-2 text-slate-600">{pricingModeLabel(item.mode)}</td><td className="px-3 py-2 text-right text-slate-700">{formatCents(calculation.calculatedItems.find((line) => line.id === item.id)?.netCents ?? 0)}</td></tr>)}</tbody><tfoot className="border-t-2 border-slate-200 bg-emerald-50"><tr><td colSpan={3} className="px-3 py-3 font-semibold text-emerald-950">Total negociado</td><td className="px-3 py-3 text-right font-bold text-emerald-900">{formatCents(calculation.totalCents)}</td></tr></tfoot></table></div>
}
