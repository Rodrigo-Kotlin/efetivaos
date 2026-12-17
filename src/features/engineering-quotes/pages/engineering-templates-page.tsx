import { Check, FileText, LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { DemoBanner, EngineeringHeader, Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'
import { isEngineeringDemoMode } from '@/features/engineering-quotes/repository'
import { technicalLibrary } from '@/features/engineering-quotes/technical/library'
import { engineeringTemplates } from '@/features/engineering-quotes/technical/templates'
import { proposalKindLabels, type ProposalKind } from '@/features/engineering-quotes/types'

export default function EngineeringTemplatesPage() {
  const [selected, setSelected] = useState<ProposalKind>('objective')
  const template = engineeringTemplates.find((candidate) => candidate.kind === selected) ?? engineeringTemplates[0]

  return <div className="mx-auto max-w-[1180px]">
    <EngineeringHeader title="Modelos de propostas" description="Selecione uma família versionada e visualize seus blocos documentais." actions={<Link to="/engenharia/propostas/nova"><Button><FileText className="size-4" /> Abrir editor</Button></Link>} />
    {isEngineeringDemoMode()
      ? <DemoBanner />
      : <p role="note" className="mb-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">Os modelos e blocos desta tela são estruturas-base incluídas no aplicativo, não registros carregados do Supabase. Revise o conteúdo antes de utilizá-lo em uma proposta.</p>}
    <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
      <Panel><PanelTitle icon={FileText} title="Tipos disponíveis" description="Modelos locais configuráveis, sem conteúdo jurídico final." /><div className="space-y-2">{(Object.entries(proposalKindLabels) as Array<[ProposalKind, string]>).map(([kind, label]) => <button key={kind} type="button" onClick={() => setSelected(kind)} className={`flex w-full items-center justify-between rounded-xl border p-4 text-left ${selected === kind ? 'border-emerald-700 bg-emerald-50' : 'border-slate-200 hover:bg-slate-50'}`}><span><strong className="block text-sm text-slate-950">{label}</strong><span className="mt-1 block text-xs text-slate-600">{kind === 'training' ? 'Participantes, turmas e conteúdo.' : kind === 'recurring' ? 'Implantação e recorrência.' : kind === 'detailed' ? 'Blocos técnicos completos.' : 'Fluxo comercial curto.'}</span></span>{selected === kind && <Check className="size-5 text-emerald-800" />}</button>)}</div></Panel>
      <Panel><PanelTitle icon={LockKeyhole} title={proposalKindLabels[selected]} description="Blueprint demonstrativo das seções do documento." /><div className="mb-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">ID estável: <strong>{template.id}</strong> · versão <strong>{template.version}</strong></div><div className="grid gap-3 sm:grid-cols-2">{template.sections.map((section, index) => <div key={section.key} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"><span className="grid size-7 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{index + 1}</span><span><strong className="block text-sm font-medium text-slate-800">{section.title}</strong><span className="text-xs text-slate-500">{section.required ? 'Essencial' : 'Opcional'}</span></span></div>)}</div><p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><LockKeyhole className="size-3.5" /> PDF definitivo, versionamento persistente e publicação serão implementados em etapas futuras.</p></Panel>
    </div>
    <Panel className="mt-5"><PanelTitle icon={FileText} title="Biblioteca técnica" description="Blocos reutilizáveis editáveis, sem cláusulas automáticas ou preços oficiais." /><div className="flex flex-wrap gap-2">{technicalLibrary.map((block) => <span key={block.id} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">{block.label}</span>)}</div></Panel>
  </div>
}
