import { ChevronDown, ChevronUp, Eye, EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState, type Dispatch, type SetStateAction } from 'react'

import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'
import { pricingModeLabel } from '@/features/engineering-quotes/pricing/calculator'
import { templateForKind } from '@/features/engineering-quotes/technical/templates'
import { addCustomSection, removeSection, reorderSection, resetSection, setTechnicalField, updateSection, validateTechnicalIntegration } from '@/features/engineering-quotes/technical/editor'
import { technicalLibrary } from '@/features/engineering-quotes/technical/library'
import type { TechnicalDraft } from '@/features/engineering-quotes/technical/types'
import type { ProposalKind } from '@/features/engineering-quotes/types'
import type { QuoteItemDraft } from '@/features/engineering-quotes/pricing/types'

type Props = {
  kind: ProposalKind
  draft: TechnicalDraft
  setDraft: Dispatch<SetStateAction<TechnicalDraft>>
  items: QuoteItemDraft[]
}

export function TechnicalSectionEditor({ kind, draft, setDraft, items }: Props) {
  const [libraryId, setLibraryId] = useState(technicalLibrary[0]?.id ?? '')
  const [customTitle, setCustomTitle] = useState('')
  const template = templateForKind(kind)
  const validation = useMemo(() => validateTechnicalIntegration(draft, items, kind), [draft, items, kind])

  function addLibraryBlock() {
    const source = technicalLibrary.find((block) => block.id === libraryId)
    if (!source) return
    setDraft((current) => addCustomSection(current, source.label, `${source.objective}\n\nEscopo: ${source.scope}\n\nMetodologia: ${source.methodology}\n\nEntregáveis: ${source.deliverables}\n\nPremissas: ${source.premises}\n\nExclusões: ${source.exclusions}`))
  }

  return <div className="space-y-5">
    <Panel>
      <PanelTitle title="Editor técnico" description="Edite, oculte e reorganize as seções. O conteúdo permanece local e não altera o motor comercial." />
      <div className="mb-5 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
        <p className="text-sm font-semibold text-emerald-950">Modelo ativo: {template.label} · versão {template.version}</p>
        <p className="mt-1 text-xs leading-5 text-emerald-900">{template.description}</p>
      </div>
      <div className="space-y-3">{draft.sections.map((section, index) => <article key={section.id} className={`rounded-xl border p-4 ${section.visible ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-slate-50'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{index + 1}</span><span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{section.required ? 'Essencial' : 'Opcional'}</span></div>
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon" onClick={() => setDraft((current) => reorderSection(current, section.id, -1))} disabled={index === 0} aria-label={`Mover ${section.title} para cima`}><ChevronUp className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" onClick={() => setDraft((current) => reorderSection(current, section.id, 1))} disabled={index === draft.sections.length - 1} aria-label={`Mover ${section.title} para baixo`}><ChevronDown className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" onClick={() => setDraft((current) => resetSection(current, section.id))} aria-label={`Restaurar ${section.title}`}><RotateCcw className="size-4" /></Button>
            {!section.required && <Button type="button" variant="ghost" size="icon" onClick={() => setDraft((current) => updateSection(current, section.id, { visible: !section.visible }))} aria-label={`${section.visible ? 'Ocultar' : 'Exibir'} ${section.title}`}><>{section.visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</></Button>}
            {!section.required && <Button type="button" variant="ghost" size="icon" onClick={() => setDraft((current) => removeSection(current, section.id))} aria-label={`Remover ${section.title}`}><Trash2 className="size-4 text-red-600" /></Button>}
          </div>
        </div>
        {section.visible ? <div className="mt-3 space-y-3"><label className="block text-xs font-semibold text-slate-700">Título<input aria-label={`Título da seção ${section.title}`} value={section.title} onChange={(event) => setDraft((current) => updateSection(current, section.id, { title: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></label><label className="block text-xs font-semibold text-slate-700">Conteúdo técnico<textarea aria-label={`Conteúdo da seção ${section.title}`} value={section.content} onChange={(event) => setDraft((current) => updateSection(current, section.id, { content: event.target.value }))} className="mt-1 min-h-28 w-full rounded-lg border border-slate-200 p-3 text-sm leading-6 outline-none focus:border-emerald-700" /></label></div> : <p className="mt-3 text-sm text-slate-500">Seção opcional oculta na prévia.</p>}
      </article>)}</div>
      <div className="mt-5 border-t border-slate-100 pt-5"><p className="text-sm font-semibold text-slate-900">Adicionar bloco reutilizável</p><div className="mt-2 flex flex-col gap-2 sm:flex-row"><select aria-label="Biblioteca técnica" value={libraryId} onChange={(event) => setLibraryId(event.target.value)} className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm">{technicalLibrary.map((block) => <option key={block.id} value={block.id}>{block.label} · {block.category}</option>)}</select><Button type="button" variant="outline" onClick={addLibraryBlock}><Plus className="size-4" /> Adicionar bloco</Button></div><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input aria-label="Título de seção personalizada" value={customTitle} onChange={(event) => setCustomTitle(event.target.value)} placeholder="Título de seção personalizada" className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm" /><Button type="button" variant="outline" onClick={() => { setDraft((current) => addCustomSection(current, customTitle, '')); setCustomTitle('') }}><Plus className="size-4" /> Seção vazia</Button></div></div>
    </Panel>
    {template.fields.length > 0 && <Panel><PanelTitle title="Campos estruturados" description="Campos opcionais do modelo, separados do texto livre para apoiar validações cruzadas." /><div className="grid gap-4 md:grid-cols-2">{template.fields.map((field) => <label key={field.key} className="text-xs font-semibold text-slate-700">{field.label}<span className="ml-1 font-normal text-slate-500">— {field.description}</span><input type={field.type ?? 'text'} inputMode={field.type === 'number' ? 'numeric' : undefined} aria-label={field.label} value={draft.fields[field.key] ?? ''} onChange={(event) => setDraft((current) => setTechnicalField(current, field.key, event.target.value))} placeholder={field.placeholder} className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700" /></label>)}</div></Panel>}
    <Panel><PanelTitle title="Validação cruzada" description="Alertas locais para manter conteúdo técnico e dimensionamento comercial coerentes." />{validation.errors.length === 0 && validation.warnings.length === 0 ? <p className="text-sm text-emerald-800">Nenhuma divergência encontrada até o momento.</p> : <div className="space-y-2 text-sm">{validation.errors.map((error) => <p key={error} className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">{error}</p>)}{validation.warnings.map((warning) => <p key={warning} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">{warning}</p>)}</div>}<div className="mt-4 border-t border-slate-100 pt-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Serviços vinculados ao escopo comercial</p>{items.length === 0 ? <p className="mt-2 text-sm text-slate-500">Nenhum serviço selecionado.</p> : <ul className="mt-2 space-y-1 text-sm text-slate-700">{items.map((item) => <li key={item.id}>• {item.description} · {item.unitLabel} · {pricingModeLabel(item.mode)}</li>)}</ul>}</div></Panel>
  </div>
}
