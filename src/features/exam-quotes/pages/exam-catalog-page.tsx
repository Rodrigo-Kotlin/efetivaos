import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Pencil, Plus, Save, X } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState, ErrorState, PageHeader, TableShell, TableSkeleton, selectClassName, textareaClassName } from '@/components/shared/operational-ui'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DemoModeNotice } from '@/features/exam-quotes/components/demo-mode-notice'
import { useAuth } from '@/features/auth/auth-context'
import { MoneyInput } from '@/features/exam-quotes/components/money-input'
import { EXAM_CATEGORY_LABELS } from '@/features/exam-quotes/lib/format'
import { formatCents } from '@/features/exam-quotes/lib/money'
import { useApproveExamCatalogItemPrice, useExamCatalog, useSaveExamCatalogItem } from '@/features/exam-quotes/queries/exam-quote-queries'
import type { ExamCatalogItem, ExamCategory } from '@/features/exam-quotes/types'

const inputClassName = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-700'

type FormState = {
  id?: string
  code: string
  description: string
  category: ExamCategory
  unitPriceCents: number
  deliveryDays: number
  active: boolean
  sortOrder: number
  notes: string
}

const emptyForm: FormState = {
  code: '',
  description: '',
  category: 'clinico',
  unitPriceCents: 0,
  deliveryDays: 3,
  active: true,
  sortOrder: 100,
  notes: '',
}

export default function ExamCatalogPage() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [includeInactive, setIncludeInactive] = useState(true)
  const [form, setForm] = useState<FormState | null>(null)
  const catalogQuery = useExamCatalog(includeInactive)
  const saveMutation = useSaveExamCatalogItem()
  const approveMutation = useApproveExamCatalogItemPrice()

  function openNew() {
    setForm({ ...emptyForm })
  }

  function openEdit(item: ExamCatalogItem) {
    setForm({
      id: item.id,
      code: item.code,
      description: item.description,
      category: item.category,
      unitPriceCents: item.unitPriceCents,
      deliveryDays: item.deliveryDays,
      active: item.active,
      sortOrder: item.sortOrder,
      notes: item.notes ?? '',
    })
  }

  async function submit() {
    if (!form) return
    if (form.description.trim().length < 2) {
      toast.error('Informe a descrição do exame.')
      return
    }
    try {
      await saveMutation.mutateAsync({
        ...(form.id ? { id: form.id } : {}),
        code: form.code,
        description: form.description,
        category: form.category,
        unitPriceCents: form.unitPriceCents,
        deliveryDays: form.deliveryDays,
        active: form.active,
        sortOrder: form.sortOrder,
        notes: form.notes || null,
      })
      toast.success(form.id ? 'Exame atualizado.' : 'Exame cadastrado no catálogo.')
      setForm(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar o exame.')
    }
  }

  async function toggleActive(item: ExamCatalogItem) {
    try {
      await saveMutation.mutateAsync({
        ...item,
        active: !item.active,
      })
      toast.success(item.active ? 'Exame inativado.' : 'Exame reativado.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível alterar o exame.')
    }
  }

  async function approvePrice(item: ExamCatalogItem) {
    try {
      await approveMutation.mutateAsync(item.id)
      toast.success(`Preço de ${item.code} homologado.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível homologar o preço.')
    }
  }

  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader
        eyebrow="Comercial · Orçamentos de Exames"
        title="Catálogo de exames"
        description="Preços e prazos de exemplo, sujeitos a revisão administrativa. Alterações aqui não recalculam propostas já emitidas."
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate('/comercial/orcamentos-exames')}><ArrowLeft className="size-4" /> Voltar</Button>
            <Button onClick={openNew}><Plus className="size-4" /> Novo exame</Button>
          </>
        }
      />

      <DemoModeNotice />

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        Os valores semeados são referências de exemplo extraídas de um orçamento Efetiva disponível, não uma tabela
        oficial. Revise preços e prazos antes de uso comercial.
      </div>

      {form && (
        <section className="mb-5 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold">{form.id ? 'Editar exame' : 'Novo exame'}</h2>
            <Button variant="ghost" size="icon" onClick={() => setForm(null)} aria-label="Fechar formulário"><X className="size-4" /></Button>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="catalog-code" className="text-xs font-semibold text-slate-700">Código</label>
              <input id="catalog-code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="Automático (EXA-019)" className={`${inputClassName} mt-1`} />
            </div>
            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="catalog-description" className="text-xs font-semibold text-slate-700">Descrição *</label>
              <input id="catalog-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={`${inputClassName} mt-1`} />
            </div>
            <div>
              <label htmlFor="catalog-category" className="text-xs font-semibold text-slate-700">Categoria</label>
              <select id="catalog-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as ExamCategory })} className={`${selectClassName} mt-1 w-full`}>
                {(Object.keys(EXAM_CATEGORY_LABELS) as ExamCategory[]).map((category) => (
                  <option key={category} value={category}>{EXAM_CATEGORY_LABELS[category]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="catalog-price" className="text-xs font-semibold text-slate-700">Preço unitário</label>
              <MoneyInput id="catalog-price" valueCents={form.unitPriceCents} onCommit={(cents) => setForm({ ...form, unitPriceCents: cents ?? 0 })} />
            </div>
            <div>
              <label htmlFor="catalog-days" className="text-xs font-semibold text-slate-700">Prazo (dias)</label>
              <input id="catalog-days" type="number" min={0} max={365} value={form.deliveryDays} onChange={(event) => setForm({ ...form, deliveryDays: Math.max(0, Number(event.target.value) || 0) })} className={`${inputClassName} mt-1`} />
            </div>
            <div>
              <label htmlFor="catalog-order" className="text-xs font-semibold text-slate-700">Ordem</label>
              <input id="catalog-order" type="number" min={0} value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Math.max(0, Number(event.target.value) || 0) })} className={`${inputClassName} mt-1`} />
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
              <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} className="size-4 accent-emerald-700" />
              Exame ativo
            </label>
            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="catalog-notes" className="text-xs font-semibold text-slate-700">Observações internas</label>
              <textarea id="catalog-notes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className={`${textareaClassName} mt-1`} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => void submit()} disabled={saveMutation.isPending}><Save className="size-4" /> Salvar exame</Button>
            <Button variant="ghost" onClick={() => setForm(null)}>Cancelar</Button>
          </div>
        </section>
      )}

      <div className="mb-3 flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={includeInactive} onChange={(event) => setIncludeInactive(event.target.checked)} className="size-4 accent-emerald-700" />
          Exibir exames inativos
        </label>
        <span className="text-xs text-slate-500">{catalogQuery.data?.length ?? 0} exame(s)</span>
      </div>

      {catalogQuery.isLoading ? (
        <TableSkeleton columns={6} />
      ) : catalogQuery.isError ? (
        <ErrorState onRetry={() => void catalogQuery.refetch()} />
      ) : (catalogQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          title="Catálogo vazio"
          description="Cadastre o primeiro exame para começar a montar orçamentos."
          action={<Button onClick={openNew}><Plus className="size-4" /> Novo exame</Button>}
        />
      ) : (
        <TableShell>
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3 text-right">Preço</th>
                <th className="px-4 py-3 text-center">Prazo</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {catalogQuery.data?.map((item) => (
                <tr key={item.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{item.code}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.description}</p>
                    {item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{EXAM_CATEGORY_LABELS[item.category]}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCents(item.unitPriceCents)}</td>
                  <td className="px-4 py-3 text-center">{item.deliveryDays} dia(s)</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={item.active ? 'default' : 'secondary'}>{item.active ? 'Ativo' : 'Inativo'}</Badge>
                        <Badge variant={item.priceApproved ? 'default' : 'outline'}>
                          {item.priceApproved ? 'Preço homologado' : 'Preço pendente'}
                        </Badge>
                      </div>
                    </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(item)} aria-label={`Editar ${item.description}`}><Pencil className="size-4" /></Button>
                      <Button variant="outline" size="sm" onClick={() => void toggleActive(item)}>{item.active ? 'Inativar' : 'Reativar'}</Button>
                      {profile?.role === 'admin' && !item.priceApproved && (
                        <Button variant="outline" size="sm" onClick={() => void approvePrice(item)} disabled={approveMutation.isPending}>
                          <CheckCircle2 className="size-4" /> Homologar preço
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  )
}
