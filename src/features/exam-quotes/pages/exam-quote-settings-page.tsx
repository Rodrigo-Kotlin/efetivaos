import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ImagePlus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { ErrorState, PageHeader, TableSkeleton, textareaClassName } from '@/components/shared/operational-ui'
import { Button } from '@/components/ui/button'
import { DemoModeNotice } from '@/features/exam-quotes/components/demo-mode-notice'
import { readExamQuoteDocumentModel, saveExamQuoteDocumentModel, type ExamQuoteDocumentModel } from '@/features/exam-quotes/lib/document-model'
import { isValidNumberPattern, NUMBER_PATTERN_TOKENS, renderNumberPattern } from '@/features/exam-quotes/lib/numbering'
import { isExamQuoteDemoMode } from '@/features/exam-quotes/repository/repository-mode'
import {
  useExamQuoteSettings,
  useResetExamQuoteDemoData,
  useSaveExamQuoteSettings,
} from '@/features/exam-quotes/queries/exam-quote-queries'
import type { ExamQuoteClinicImage, ExamQuoteSettings } from '@/features/exam-quotes/types'

const inputClassName = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-700'
const labelClassName = 'text-xs font-semibold text-slate-700'

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler o arquivo.'))
    reader.readAsDataURL(file)
  })
}

function SettingsForm({
  settings,
  onSave,
  onReset,
  pending,
  resetting,
}: {
  settings: ExamQuoteSettings
  onSave: (settings: ExamQuoteSettings) => Promise<void>
  onReset?: () => void
  pending: boolean
  resetting: boolean
}) {
  const [draft, setDraft] = useState<ExamQuoteSettings>(settings)
  const [documentModel, setDocumentModel] = useState<ExamQuoteDocumentModel>(readExamQuoteDocumentModel)
  const currentYear = new Date().getFullYear()
  const previewNumber = useMemo(
    () =>
      isValidNumberPattern(draft.numberPattern)
        ? renderNumberPattern(draft.numberPattern, { year: currentYear, month: new Date().getMonth() + 1, sequence: 12 })
        : 'Padrão inválido',
    [draft.numberPattern, currentYear],
  )

  function update(patch: Partial<ExamQuoteSettings>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  async function handleLogo(file: File | null) {
    if (!file) return
    if (file.size > 1_500_000) {
      toast.error('A logo deve ter no máximo 1,5 MB.')
      return
    }
    const dataUrl = await readFileAsDataUrl(file)
    update({ logoDataUrl: dataUrl })
  }

  async function addClinicImages(files: FileList | null) {
    if (!files || files.length === 0) return
    const accepted = Array.from(files).slice(0, Math.max(0, 8 - draft.clinicImages.length))
    const images: ExamQuoteClinicImage[] = []
    for (const file of accepted) {
      if (!file.type.startsWith('image/')) continue
      if (file.size > 2_000_000) {
        toast.error(`${file.name}: imagem maior que 2 MB ignorada.`)
        continue
      }
      const dataUrl = await readFileAsDataUrl(file)
      images.push({ id: `image-${Date.now()}-${images.length}`, dataUrl, caption: '' })
    }
    if (images.length > 0) update({ clinicImages: [...draft.clinicImages, ...images] })
  }

  async function submit() {
    if (!isValidNumberPattern(draft.numberPattern)) {
      toast.error('O padrão de numeração precisa conter exatamente um token {SEQ}.')
      return
    }
    try {
      saveExamQuoteDocumentModel(documentModel)
      await onSave(draft)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar as configurações.')
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-serif text-lg font-semibold">Modelo de documento</h2>
        <div className="mt-4 max-w-xl">
          <label htmlFor="document-model" className={labelClassName}>Modelo de documento</label>
          <select
            id="document-model"
            value={documentModel}
            onChange={(event) => setDocumentModel(event.target.value as ExamQuoteDocumentModel)}
            className={`${inputClassName} mt-1`}
          >
            <option value="official_letterhead">Timbrado oficial Efetiva SST — padrão</option>
            <option value="classic">Modelo anterior — compatibilidade</option>
          </select>
          <p className="mt-1 text-xs text-slate-500">
            A escolha é local neste navegador e não altera a estrutura do Supabase.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-serif text-lg font-semibold">Identidade institucional</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="company-name" className={labelClassName}>Nome institucional *</label>
            <input id="company-name" value={draft.companyName} onChange={(event) => update({ companyName: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="legal-name" className={labelClassName}>Razão social</label>
            <input id="legal-name" value={draft.legalName} onChange={(event) => update({ legalName: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="company-tax-id" className={labelClassName}>CNPJ</label>
            <input id="company-tax-id" value={draft.taxId} onChange={(event) => update({ taxId: event.target.value })} placeholder="Preencha com o CNPJ oficial" className={`${inputClassName} mt-1`} />
            <p className="mt-1 text-xs text-slate-500">Deixado em branco de propósito: não havia CNPJ na referência disponível.</p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="company-address" className={labelClassName}>Endereço</label>
            <input id="company-address" value={draft.address} onChange={(event) => update({ address: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="company-phone" className={labelClassName}>Telefone</label>
            <input id="company-phone" value={draft.phone} onChange={(event) => update({ phone: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="company-email" className={labelClassName}>E-mail</label>
            <input id="company-email" type="email" value={draft.email} onChange={(event) => update({ email: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="scheduling-phone-setting" className={labelClassName}>Telefone de agendamento</label>
            <input id="scheduling-phone-setting" value={draft.schedulingPhone} onChange={(event) => update({ schedulingPhone: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="scheduling-email-setting" className={labelClassName}>E-mail de agendamento</label>
            <input id="scheduling-email-setting" type="email" value={draft.schedulingEmail} onChange={(event) => update({ schedulingEmail: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="business-hours" className={labelClassName}>Horário de atendimento</label>
            <input id="business-hours" value={draft.businessHours} onChange={(event) => update({ businessHours: event.target.value })} className={`${inputClassName} mt-1`} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="institutional-text" className={labelClassName}>Texto institucional</label>
            <textarea id="institutional-text" value={draft.institutionalText} onChange={(event) => update({ institutionalText: event.target.value })} className={`${textareaClassName} mt-1`} />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-serif text-lg font-semibold">Logo e imagens</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div>
            <p className={labelClassName}>Logo do PDF</p>
            <div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {draft.logoDataUrl ? (
                <img src={draft.logoDataUrl} alt="Logo personalizada" className="h-12 w-auto object-contain" />
              ) : (
                <span className="text-xs text-slate-500">Usando a logo institucional padrão do sistema.</span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                <ImagePlus className="size-4" /> Enviar logo
                <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(event) => void handleLogo(event.target.files?.[0] ?? null)} />
              </label>
              {draft.logoDataUrl && (
                <Button variant="ghost" size="sm" onClick={() => update({ logoDataUrl: null })}>Remover logo</Button>
              )}
            </div>
          </div>
          <div>
            <p className={labelClassName}>Fotos da clínica ({draft.clinicImages.length}/8)</p>
            <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <ImagePlus className="size-4" /> Adicionar imagens oficiais
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(event) => void addClinicImages(event.target.files)} />
            </label>
            <p className="mt-1 text-xs text-slate-500">Sem imagens oficiais, a página institucional permanece desabilitada.</p>
          </div>
        </div>

        {draft.clinicImages.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {draft.clinicImages.map((image) => (
              <div key={image.id} className="rounded-xl border border-slate-200 p-3">
                <img src={image.dataUrl} alt={image.caption || 'Imagem institucional'} className="h-32 w-full rounded object-cover" />
                <label htmlFor={`caption-${image.id}`} className="mt-2 block text-xs font-semibold text-slate-600">Legenda</label>
                <input
                  id={`caption-${image.id}`}
                  value={image.caption}
                  onChange={(event) => update({
                    clinicImages: draft.clinicImages.map((entry) =>
                      entry.id === image.id ? { ...entry, caption: event.target.value } : entry,
                    ),
                  })}
                  className={`${inputClassName} mt-1`}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => update({ clinicImages: draft.clinicImages.filter((entry) => entry.id !== image.id) })}
                >
                  <Trash2 className="size-4 text-red-600" /> Remover
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-serif text-lg font-semibold">Numeração e padrões</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="number-pattern" className={labelClassName}>Padrão do número *</label>
            <input id="number-pattern" value={draft.numberPattern} onChange={(event) => update({ numberPattern: event.target.value })} className={`${inputClassName} mt-1 font-mono`} />
            <p className="mt-1 text-xs text-slate-500">Tokens: {NUMBER_PATTERN_TOKENS.join(' ')}</p>
            <p className={`mt-1 text-xs ${isValidNumberPattern(draft.numberPattern) ? 'text-emerald-700' : 'text-red-700'}`}>
              Prévia: {previewNumber}
            </p>
          </div>
          <div>
            <label htmlFor="default-validity" className={labelClassName}>Validade padrão (dias)</label>
            <input id="default-validity" type="number" min={1} max={365} value={draft.defaultValidityDays} onChange={(event) => update({ defaultValidityDays: Math.max(1, Number(event.target.value) || 1) })} className={`${inputClassName} mt-1`} />
            <p className="mt-1 text-xs text-slate-500">
              A numeração definitiva é atribuída pela função transacional no banco quando o modo servidor for ativado.
            </p>
          </div>
          <div>
            <label htmlFor="default-intro" className={labelClassName}>Texto de abertura padrão</label>
            <textarea id="default-intro" value={draft.defaultIntroText} onChange={(event) => update({ defaultIntroText: event.target.value })} className={`${textareaClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="default-notes" className={labelClassName}>Observações padrão</label>
            <textarea id="default-notes" value={draft.defaultNotes} onChange={(event) => update({ defaultNotes: event.target.value })} className={`${textareaClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="default-payment" className={labelClassName}>Condições de pagamento padrão</label>
            <textarea id="default-payment" value={draft.defaultPaymentTerms} onChange={(event) => update({ defaultPaymentTerms: event.target.value })} className={`${textareaClassName} mt-1`} />
          </div>
          <div>
            <label htmlFor="default-special" className={labelClassName}>Condições especiais padrão</label>
            <textarea id="default-special" value={draft.defaultSpecialConditions} onChange={(event) => update({ defaultSpecialConditions: event.target.value })} className={`${textareaClassName} mt-1`} />
          </div>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={draft.includeInstitutionalPageDefault}
            disabled={draft.clinicImages.length === 0}
            onChange={(event) => update({ includeInstitutionalPageDefault: event.target.checked })}
            className="size-4 accent-emerald-700"
          />
          Incluir página institucional por padrão (requer imagens oficiais cadastradas)
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void submit()} disabled={pending}><Save className="size-4" /> Salvar configurações</Button>
        {onReset && (
          <>
            <Button variant="outline" onClick={onReset} disabled={resetting}><RotateCcw className="size-4" /> Restaurar dados de demonstração</Button>
            <span className="text-xs text-slate-500">A restauração recria catálogo, configurações e orçamentos de exemplo neste navegador.</span>
          </>
        )}
      </div>
    </div>
  )
}

export default function ExamQuoteSettingsPage() {
  const navigate = useNavigate()
  const settingsQuery = useExamQuoteSettings()
  const saveMutation = useSaveExamQuoteSettings()
  const resetMutation = useResetExamQuoteDemoData()

  if (settingsQuery.isLoading) return <TableSkeleton columns={4} />
  if (settingsQuery.isError || !settingsQuery.data) {
    return <ErrorState onRetry={() => void settingsQuery.refetch()} />
  }

  return (
    <div className="mx-auto max-w-[1080px]">
      <PageHeader
        eyebrow="Comercial · Orçamentos de Exames"
        title="Configurações dos orçamentos"
        description="Dados institucionais, textos padrão, numeração e imagens usados na prévia e no PDF."
        actions={<Button variant="ghost" onClick={() => navigate('/comercial/orcamentos-exames')}><ArrowLeft className="size-4" /> Voltar</Button>}
      />
      <DemoModeNotice />
      <SettingsForm
        key={settingsQuery.data.updatedAt}
        settings={settingsQuery.data}
        pending={saveMutation.isPending}
        resetting={resetMutation.isPending}
        onSave={async (settings) => {
          await saveMutation.mutateAsync(settings)
          toast.success('Configurações salvas.')
        }}
        onReset={isExamQuoteDemoMode() ? () => {
          if (!window.confirm('Restaurar todos os dados de demonstração deste navegador? Os orçamentos locais serão substituídos.')) return
          resetMutation.mutate(undefined, {
            onSuccess: () => toast.success('Dados de demonstração restaurados.'),
            onError: (error) => toast.error(error instanceof Error ? error.message : 'Não foi possível restaurar.'),
          })
        } : undefined}
      />
    </div>
  )
}
