import { Check, ChevronLeft, ChevronRight, FileText, LockKeyhole, Save, Send, Trash2, Wrench } from 'lucide-react'
import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { CommercialInvestmentPanel } from '@/features/engineering-quotes/components/commercial-investment-panel'
import { DemoBanner, EngineeringHeader, Panel, PanelTitle, ProposalStatusBadge } from '@/features/engineering-quotes/components/engineering-ui'
import { ProposalHistoryPanel } from '@/features/engineering-quotes/components/proposal-history-panel'
import { ProposalPreview } from '@/features/engineering-quotes/components/proposal-preview'
import { TechnicalSectionEditor } from '@/features/engineering-quotes/components/technical-section-editor'
import { formatCents } from '@/features/engineering-quotes/lib/format'
import { buildEngineeringPdfDocument } from '@/features/engineering-quotes/pdf/document-model'
import type { EngineeringPdfDocument, EngineeringPdfCondition } from '@/features/engineering-quotes/pdf/types'
import { createQuoteItem } from '@/features/engineering-quotes/pricing/factory'
import type { ExpenseDraft, GeneralAdjustment, QuoteItemDraft, TaxInput } from '@/features/engineering-quotes/pricing/types'
import { proposalKindLabels, type EngineeringService, type ProposalKind } from '@/features/engineering-quotes/types'
import { engineeringRepository, isEngineeringDemoMode } from '@/features/engineering-quotes/repository'
import type { EngineeringProposalRecord } from '@/features/engineering-quotes/repository'
import { createTechnicalDraft } from '@/features/engineering-quotes/technical/editor'
import { templateForKind } from '@/features/engineering-quotes/technical/templates'
import { validateTechnicalIntegration } from '@/features/engineering-quotes/technical/editor'
import type { TechnicalDraft } from '@/features/engineering-quotes/technical/types'

const steps = ['Dados gerais', 'Serviços e dimensionamento', 'Escopo técnico', 'Investimento', 'Condições comerciais', 'Revisão']
const emptyConditions: EngineeringPdfCondition = { validity: '', payment: '', inclusions: '', logistics: '' }

function asDocument(value: unknown): EngineeringPdfDocument | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const document = value as EngineeringPdfDocument
  if (!Array.isArray(document.sections) || !Array.isArray(document.services) || !document.commercial) return null
  return document
}

export default function EngineeringProposalEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const requestedServiceId = location.state && typeof location.state === 'object'
    ? (location.state as { engineeringServiceId?: unknown }).engineeringServiceId
    : null
  const [step, setStep] = useState(0)
  const [record, setRecord] = useState<EngineeringProposalRecord | null>(null)
  const [loadedProposalId, setLoadedProposalId] = useState<string | null>(null)
  const [kind, setKind] = useState<ProposalKind>('objective')
  const [title, setTitle] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientId, setClientId] = useState<string | null>(null)
  const [objective, setObjective] = useState('')
  const [items, setItems] = useState<QuoteItemDraft[]>([])
  const [services, setServices] = useState<EngineeringService[]>([])
  const [catalogServiceId, setCatalogServiceId] = useState('')
  const [adjustment, setAdjustment] = useState<GeneralAdjustment>({ mode: 'fixed', value: '' })
  const [expenses, setExpenses] = useState<ExpenseDraft[]>([])
  const [tax, setTax] = useState<TaxInput>({ mode: 'none', value: '' })
  const [installmentsCount, setInstallmentsCount] = useState(1)
  const [conditions, setConditions] = useState<EngineeringPdfCondition>(emptyConditions)
  const [technicalDraft, setTechnicalDraft] = useState<TechnicalDraft>(() => createTechnicalDraft('objective'))
  const [technicalTouched, setTechnicalTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [lifecycleError, setLifecycleError] = useState<string | null>(null)
  const [operation, setOperation] = useState<'publishing' | 'revising' | 'cancelling' | null>(null)

  useEffect(() => {
    let active = true
    engineeringRepository.listServices().then((rows) => {
      if (!active) return
      setServices(rows)
      setCatalogServiceId((current) => {
        if (rows.some((service) => service.id === current)) return current
        if (typeof requestedServiceId === 'string' && rows.some((service) => service.id === requestedServiceId)) return requestedServiceId
        return rows[0]?.id || ''
      })
    }).catch((cause: unknown) => {
      if (!active) return
      setServices([])
      setCatalogError(cause instanceof Error ? cause.message : 'Não foi possível carregar o catálogo de serviços.')
    }).finally(() => { if (active) setCatalogLoading(false) })
    return () => { active = false }
  }, [requestedServiceId])

  useEffect(() => {
    if (!id) {
      return
    }
    let active = true
    engineeringRepository.getProposal(id).then((loaded) => {
      if (!active) return
      setLoadError(null)
      if (!loaded) {
        setLoadError('Proposta não encontrada ou sem permissão de leitura.')
        setRecord(null)
        return
      }
      if (!loaded.draft) {
        setLoadError('Esta proposta não contém um rascunho editável. Recarregue a listagem e abra um rascunho.')
        setRecord(loaded)
        return
      }
      const draft = loaded.draft
      const document = asDocument(draft.renderDocument)
      setRecord(loaded)
      setKind(draft.kind)
      setTitle(draft.title)
      setClientName(draft.clientName ?? loaded.client)
      setClientId(draft.clientId ?? loaded.clientId)
      setObjective(draft.objective ?? '')
      setItems(draft.items)
      setTechnicalDraft({
        ...createTechnicalDraft(draft.kind),
        sections: draft.sections.length ? draft.sections : createTechnicalDraft(draft.kind).sections,
        fields: Object.fromEntries(templateForKind(draft.kind).fields.map((field) => {
          const savedField = document?.structuredFields.find((entry) => entry.label === field.label)
          return [field.key, savedField?.value ?? '']
        })),
      })
      if (document) {
        setAdjustment(document.adjustment)
        setExpenses(document.expenses)
        setTax(document.tax)
        setInstallmentsCount(document.commercial.installmentValuesCents.length || 1)
        setConditions(document.conditions)
      }
    }).catch((cause: unknown) => {
      if (active) setLoadError(cause instanceof Error ? cause.message : 'Não foi possível carregar a proposta.')
    }).finally(() => {
      if (active) setLoadedProposalId(id)
    })
    return () => { active = false }
  }, [id])

  const selectedServices = useMemo(() => services, [services])

  const updateTechnicalDraft: Dispatch<SetStateAction<TechnicalDraft>> = (action) => {
    setTechnicalTouched(true)
    setTechnicalDraft(action)
  }

  function changeKind(nextKind: ProposalKind) {
    if (nextKind === kind) return
    if (technicalTouched && !window.confirm('Trocar o modelo substituirá as seções técnicas atuais. O investimento e os serviços serão preservados. Continuar?')) return
    setKind(nextKind)
    setTechnicalDraft(createTechnicalDraft(nextKind))
    setTechnicalTouched(false)
  }

  function buildDocument() {
    return buildEngineeringPdfDocument({
        kind,
        title,
        client: clientName,
        technicalSections: technicalDraft.sections,
        structuredFields: templateForKind(kind).fields.map((field) => ({ label: field.label, value: technicalDraft.fields[field.key] ?? '' })),
        templateId: technicalDraft.templateId,
        templateVersion: technicalDraft.templateVersion,
        items,
        adjustment,
        expenses,
        tax,
        installmentsCount,
        conditions,
      })
  }

  async function saveDraft() {
    setSaving(true)
    setSaveError(null)
    try {
      const document = buildDocument()
      const saved = await engineeringRepository.saveDraft({
        id: record?.id,
        expectedUpdatedAt: record?.expectedUpdatedAt ?? null,
        title,
        objective,
        kind,
        clientId,
        clientName,
        items,
        sections: technicalDraft.sections,
        renderDocument: document,
      })
      setRecord(saved)
      if (!id) navigate(`/engenharia/propostas/${saved.id}`, { replace: true })
    } catch (cause: unknown) {
      setSaveError(cause instanceof Error ? cause.message : 'Não foi possível salvar o rascunho.')
    } finally {
      setSaving(false)
    }
  }

  async function reloadProposal(proposalId: string) {
    const loaded = await engineeringRepository.getProposal(proposalId)
    if (!loaded) throw new Error('A proposta não foi retornada após a operação.')
    setRecord(loaded)
    setLoadedProposalId(proposalId)
    if (loaded.draft) {
      const draft = loaded.draft
      const document = asDocument(draft.renderDocument)
      setKind(draft.kind)
      setTitle(draft.title)
      setClientName(draft.clientName ?? loaded.client)
      setClientId(draft.clientId ?? loaded.clientId)
      setObjective(draft.objective ?? '')
      setItems(draft.items)
      setTechnicalDraft({
        ...createTechnicalDraft(draft.kind),
        sections: draft.sections.length ? draft.sections : createTechnicalDraft(draft.kind).sections,
        fields: Object.fromEntries(templateForKind(draft.kind).fields.map((field) => [
          field.key,
          document?.structuredFields.find((entry) => entry.label === field.label)?.value ?? '',
        ])),
      })
      if (document) {
        setAdjustment(document.adjustment)
        setExpenses(document.expenses)
        setTax(document.tax)
        setInstallmentsCount(document.commercial.installmentValuesCents.length || 1)
        setConditions(document.conditions)
      }
    }
    return loaded
  }

  async function issueProposal() {
    if (!record || record.status !== 'draft' || operation || saving) return
    setLifecycleError(null)
    let document: EngineeringPdfDocument
    try {
      if (title.trim().length < 2) throw new Error('Informe um título válido antes de emitir.')
      if (!clientName.trim()) throw new Error('Informe o cliente antes de emitir.')
      const validation = validateTechnicalIntegration(technicalDraft, items, kind)
      if (validation.errors.length) throw new Error(validation.errors[0])
      document = buildDocument()
      const installments = document.commercial.installmentValuesCents
      const installmentsTotal = installments.reduce((sum, cents) => sum + cents, 0)
      if (!Number.isSafeInteger(document.commercial.totalCents) || document.commercial.totalCents <= 0
        || installments.length !== installmentsCount
        || installments.some((value) => !Number.isSafeInteger(value) || value < 0)
        || installmentsTotal !== document.commercial.totalCents) {
        throw new Error('Total e parcelas não conferem. Revise o investimento antes de emitir.')
      }
    } catch (cause) {
      setLifecycleError(cause instanceof Error ? cause.message : 'Revise os dados obrigatórios e os valores comerciais.')
      return
    }
    const installmentsSummary = document.commercial.installmentValuesCents.map(formatCents).join(' + ')
    if (!window.confirm(`Emitir esta proposta por ${formatCents(document.commercial.totalCents)} em ${document.commercial.installmentValuesCents.length} parcela(s) (${installmentsSummary})? A numeração oficial será atribuída pelo servidor.`)) return

    setOperation('publishing')
    let publishedNumber: string | null = null
    try {
      const saved = await engineeringRepository.saveDraft({
        id: record.id,
        expectedUpdatedAt: record.expectedUpdatedAt,
        title,
        objective,
        kind,
        clientId,
        clientName,
        items,
        sections: technicalDraft.sections,
        renderDocument: document,
      })
      const issued = await engineeringRepository.publish(saved.id, saved.expectedUpdatedAt, 'Emissão da proposta')
      publishedNumber = issued.number
      setRecord(issued)
      setLifecycleError(`Proposta emitida: ${issued.number} · revisão ${issued.revision}.`)
      try {
        await reloadProposal(issued.id)
      } catch {
        setLifecycleError(`Emissão confirmada: ${issued.number}. Não foi possível recarregar os dados; atualize a tela antes de continuar.`)
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Não foi possível emitir a proposta.'
      if (publishedNumber) {
        setLifecycleError(`Emissão confirmada: ${publishedNumber}. A atualização da tela falhou; recarregue antes de continuar.`)
      } else if (record && isIndeterminateMutationError(message)) {
        setLifecycleError('A resposta da emissão ficou indeterminada. Recarregando proposta; confira o histórico antes de tentar novamente.')
        try {
          const refreshed = await reloadProposal(record.id)
          setLifecycleError(refreshed.status === 'draft'
            ? 'A emissão não foi confirmada. Revise o rascunho antes de tentar novamente.'
            : `Emissão encontrada no servidor: ${refreshed.number}. Confira o histórico antes de continuar.`)
        } catch {
          setLifecycleError('A resposta da emissão ficou indeterminada e não foi possível recarregar. Não tente emitir novamente até conferir a proposta e o histórico.')
        }
      } else {
        setLifecycleError(message)
        if (message.includes('alterada em outra tela') && record) {
          try { await reloadProposal(record.id) } catch { /* keep the original conflict visible */ }
        }
      }
    } finally {
      setOperation(null)
    }
  }

  async function reviseProposal() {
    if (!record || !['issued', 'approved', 'rejected'].includes(record.status) || operation) return
    if (!window.confirm('Abrir uma nova revisão? O snapshot publicado permanecerá imutável no histórico.')) return
    const reason = window.prompt('Informe o motivo da revisão (mínimo de 5 caracteres):')?.trim() ?? ''
    if (reason.length < 5) {
      setLifecycleError('Informe um motivo de revisão com pelo menos 5 caracteres.')
      return
    }
    setOperation('revising')
    setLifecycleError(null)
    try {
      const revised = await engineeringRepository.revise(record.id, reason)
      setRecord(revised)
      try {
        await reloadProposal(revised.id)
        setLifecycleError('Nova revisão aberta. A emissão anterior permanece no histórico.')
      } catch {
        setLifecycleError('Nova revisão aberta no servidor, mas não foi possível recarregar o rascunho. Recarregue antes de editar.')
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Não foi possível abrir a revisão.'
      if (isIndeterminateMutationError(message)) {
        setLifecycleError('A resposta da revisão ficou indeterminada. Recarregando proposta; confira o histórico antes de tentar novamente.')
        try {
          const refreshed = await reloadProposal(record.id)
          setLifecycleError(refreshed.status === 'draft'
            ? 'A revisão foi encontrada no servidor. Recarregue o conteúdo antes de editar.'
            : 'A revisão não foi confirmada no servidor. Confira o histórico antes de nova tentativa.')
        } catch {
          setLifecycleError('A resposta da revisão ficou indeterminada e não foi possível recarregar. Não tente novamente até conferir a proposta e o histórico.')
        }
      } else {
        setLifecycleError(message)
      }
    } finally {
      setOperation(null)
    }
  }

  async function cancelDraft() {
    if (!record || record.status !== 'draft' || operation || saving) return
    if (!window.confirm('Cancelar este rascunho? A operação será registrada no histórico de eventos.')) return
    const reason = window.prompt('Informe o motivo do cancelamento (mínimo de 5 caracteres):')?.trim() ?? ''
    if (reason.length < 5) {
      setLifecycleError('Informe um motivo de cancelamento com pelo menos 5 caracteres.')
      return
    }
    setOperation('cancelling')
    setLifecycleError(null)
    try {
      const cancelled = await engineeringRepository.cancelDraft(record.id, reason)
      setRecord(cancelled)
      setLifecycleError('Rascunho cancelado.')
    } catch (cause) {
      setLifecycleError(cause instanceof Error ? cause.message : 'Não foi possível cancelar o rascunho.')
    } finally {
      setOperation(null)
    }
  }

  if (id && loadedProposalId !== id) return <div role="status" className="mx-auto max-w-[1180px] p-8 text-center text-sm text-slate-600">Carregando proposta…</div>

  return <div className="mx-auto max-w-[1180px]">
    <EngineeringHeader title={record ? record.status === 'draft' ? 'Editar rascunho' : 'Proposta' : 'Nova proposta'} description={record ? `Registro ${record.number} · revisão ${record.revision}` : 'Salve o rascunho no servidor; alterações concorrentes exigem recarga antes de novo salvamento.'} actions={<Link to="/engenharia/propostas"><Button variant="outline"><ChevronLeft className="size-4" /> Voltar</Button></Link>} />
    {isEngineeringDemoMode() && <DemoBanner />}
    {loadError && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{loadError}</div>}
    {lifecycleError && <div role={lifecycleError.startsWith('Proposta emitida') || lifecycleError.startsWith('Nova revisão') || lifecycleError === 'Rascunho cancelado.' ? 'status' : 'alert'} className={`mb-5 rounded-xl border px-4 py-3 text-sm ${lifecycleError.startsWith('Proposta emitida') || lifecycleError.startsWith('Nova revisão') || lifecycleError === 'Rascunho cancelado.' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}>{lifecycleError}</div>}
    {record && record.status !== 'draft' && <>
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><PanelTitle icon={FileText} title={record.title} description={`Cliente: ${record.client} · Número oficial: ${record.number}`} /><div className="mt-4 flex flex-wrap items-center gap-3"><ProposalStatusBadge status={record.status} /><span className="text-sm text-slate-600">Revisão {record.revision} · Atualizada em {new Date(record.updatedAt).toLocaleString('pt-BR')}</span></div></div>
          {['issued', 'approved', 'rejected'].includes(record.status) && <Button onClick={() => void reviseProposal()} disabled={operation !== null}><FileText className="size-4" />{operation === 'revising' ? 'Abrindo revisão…' : 'Abrir revisão'}</Button>}
        </div>
        <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">Esta proposta está em modo somente leitura. Para alterar uma proposta emitida, abra uma nova revisão. Os documentos emitidos abaixo são recuperados dos snapshots congelados.</p>
      </Panel>
      <ProposalHistoryPanel proposal={record} />
    </>}
    {!loadError && <>
      {saveError && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{saveError}</div>}
      {(!record || record.status === 'draft') && <>
      <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Etapas da proposta">{steps.map((item, index) => <button key={item} type="button" onClick={() => setStep(index)} className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${step === index ? 'bg-emerald-800 text-white' : index < step ? 'bg-emerald-50 text-emerald-900' : 'bg-slate-100 text-slate-600'}`} aria-current={step === index ? 'step' : undefined}><span className="grid size-5 place-items-center rounded-full bg-white/80 text-[10px] text-emerald-900">{index < step ? <Check className="size-3" /> : index + 1}</span>{item}</button>)}</div>
      <Panel>
        {step === 0 && <><PanelTitle icon={FileText} title="Dados gerais" description="Identificação da proposta e seleção do modelo documental." /><div className="grid gap-5 md:grid-cols-2"><label className="text-sm font-semibold text-slate-700 md:col-span-2">Cliente<input value={clientName} onChange={(event) => setClientName(event.target.value)} placeholder="Nome para identificação do cliente" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm" /></label><label className="text-sm font-semibold text-slate-700 md:col-span-2">Título<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex.: Elaboração de LTCAT" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></label><label className="text-sm font-semibold text-slate-700 md:col-span-2">Objetivo<textarea value={objective} onChange={(event) => setObjective(event.target.value)} className="mt-2 min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm" /></label><fieldset className="md:col-span-2"><legend className="text-sm font-semibold text-slate-700">Modelo de proposta</legend><div className="mt-2 grid gap-3 sm:grid-cols-2">{(Object.entries(proposalKindLabels) as Array<[ProposalKind, string]>).map(([value, label]) => <label key={value} className={`cursor-pointer rounded-xl border p-4 ${kind === value ? 'border-emerald-700 bg-emerald-50' : 'border-slate-200'}`}><input type="radio" name="kind" value={value} checked={kind === value} onChange={() => changeKind(value)} className="sr-only" /><span className="font-semibold text-slate-950">{label}</span><span className="mt-1 block text-xs text-slate-600">{value === 'training' ? 'Turmas, participantes e conteúdo programático.' : value === 'recurring' ? 'Implantação, mensalidade e vigência.' : value === 'detailed' ? 'Blocos técnicos, cronograma e responsabilidades.' : 'Fluxo curto para serviço e condições.'}</span></label>)}</div></fieldset></div></>}
        {step === 1 && <><PanelTitle icon={Wrench} title="Serviços e dimensionamento" description="Selecione serviços ativos do catálogo persistido; preços são definidos nesta proposta." />{catalogError && <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{catalogError}<Button type="button" variant="outline" className="ml-3" onClick={() => { setCatalogLoading(true); setCatalogError(null); void engineeringRepository.listServices().then((rows) => { setServices(rows); setCatalogServiceId(rows[0]?.id ?? '') }).catch((cause: unknown) => setCatalogError(cause instanceof Error ? cause.message : 'Não foi possível carregar o catálogo.')).finally(() => setCatalogLoading(false)) }}>Tentar novamente</Button></div>}{catalogLoading ? <div role="status" className="rounded-lg bg-slate-50 p-5 text-sm text-slate-600">Carregando catálogo…</div> : <><div className="flex flex-col gap-2 sm:flex-row"><select aria-label="Serviço para adicionar" value={catalogServiceId} onChange={(event) => setCatalogServiceId(event.target.value)} className="h-11 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm" disabled={!selectedServices.length}><option value="">Selecione um serviço</option>{selectedServices.map((service) => <option key={service.id} value={service.id}>{service.acronym} — {service.name}</option>)}</select><Button type="button" disabled={!catalogServiceId || !selectedServices.some((service) => service.id === catalogServiceId)} onClick={() => setItems((current) => [...current, createQuoteItem(catalogServiceId, selectedServices)])}>Adicionar serviço</Button></div>{items.length === 0 ? <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-600">{selectedServices.length ? 'Nenhum serviço selecionado.' : 'Nenhum serviço ativo disponível no catálogo.'}</div> : <div className="mt-5 space-y-2">{items.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p className="font-semibold text-slate-900">{item.description}</p><p className="text-xs text-slate-500">{item.unitLabel} · Valor inicial {formatCents(item.unitPriceCents)}</p></div><Button type="button" variant="ghost" size="icon" onClick={() => setItems((current) => current.filter((candidate) => candidate.id !== item.id))} aria-label={`Remover ${item.description}`}><Trash2 className="size-4 text-red-600" /></Button></div>)}</div>}</>}</>}
        {step === 2 && <TechnicalSectionEditor kind={kind} draft={technicalDraft} setDraft={updateTechnicalDraft} items={items} />}
        {step === 3 && <CommercialInvestmentPanel services={selectedServices} items={items} setItems={setItems} adjustment={adjustment} setAdjustment={setAdjustment} expenses={expenses} setExpenses={setExpenses} tax={tax} setTax={setTax} installmentsCount={installmentsCount} setInstallmentsCount={setInstallmentsCount} />}
        {step === 4 && <><PanelTitle icon={LockKeyhole} title="Condições comerciais" description="Condições persistidas junto com o documento da proposta." /><div className="grid gap-4 md:grid-cols-2">{([['validity', 'Validade da proposta'], ['payment', 'Condições de pagamento'], ['inclusions', 'Inclusões e exclusões'], ['logistics', 'Logística e despesas']] as const).map(([field, label]) => <label key={field} className="text-sm font-semibold text-slate-700">{label}<textarea value={conditions[field]} onChange={(event) => setConditions((current) => ({ ...current, [field]: event.target.value }))} className="mt-2 min-h-24 w-full rounded-lg border border-slate-200 p-3 text-sm" /></label>)}</div></>}
        {step === 5 && <ProposalPreview title={title} client={clientName} kind={kind} draft={technicalDraft} items={items} adjustment={adjustment} expenses={expenses} tax={tax} installmentsCount={installmentsCount} conditions={conditions} />}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <div className="flex gap-2"><Button variant="outline" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0 || operation !== null}><ChevronLeft className="size-4" /> Anterior</Button>{record && <Button variant="outline" onClick={() => void cancelDraft()} disabled={operation !== null || saving}>{operation === 'cancelling' ? 'Cancelando…' : 'Cancelar rascunho'}</Button>}</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={saveDraft} disabled={saving || operation !== null || !title.trim()}><Save className="size-4" /> {saving ? 'Salvando…' : record ? 'Salvar alterações' : 'Salvar rascunho'}</Button>
            {record && <Button onClick={() => void issueProposal()} disabled={saving || operation !== null}><Send className="size-4" />{operation === 'publishing' ? 'Emitindo…' : 'Emitir proposta'}</Button>}
            <Button onClick={() => setStep((value) => Math.min(steps.length - 1, value + 1))} disabled={step === steps.length - 1 || operation !== null}>Próxima etapa <ChevronRight className="size-4" /></Button>
          </div>
        </div>
      </Panel>
      </>}
    </>}
  </div>
}

function isIndeterminateMutationError(message: string): boolean {
  return /timeout|timed out|network|fetch|connection|conexão|tempo limite/i.test(message)
}
