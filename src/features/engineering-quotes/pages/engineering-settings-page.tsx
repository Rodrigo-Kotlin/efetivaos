import { FileSignature, Hash, Landmark, Save, ShieldCheck, UsersRound } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DisabledAction, DemoBanner, EngineeringHeader, Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'
import { isEngineeringDemoMode } from '@/features/engineering-quotes/repository'

const settings = [
  { title: 'Timbrado da Engenharia', description: 'Asset institucional limpo e próprio para propostas de Engenharia.', icon: Landmark, state: 'Asset pendente de validação' },
  { title: 'Numeração', description: 'Série própria ou compartilhada e sequência transacional.', icon: Hash, state: 'Configuração futura' },
  { title: 'Dados institucionais', description: 'Dados da empresa e contatos exibidos no documento.', icon: Landmark, state: 'Sem dados produtivos' },
  { title: 'Responsáveis técnicos', description: 'Responsáveis e registros profissionais vinculados à proposta.', icon: UsersRound, state: 'Nenhum responsável configurado' },
  { title: 'Assinaturas', description: 'Papéis e metadados de assinatura, sem afirmar validade jurídica.', icon: FileSignature, state: 'Indisponível na demonstração' },
  { title: 'Condições padrão', description: 'Validade, pagamento, logística e textos comerciais autorizados.', icon: ShieldCheck, state: 'Sem presets comerciais' },
]

export default function EngineeringSettingsPage() {
  return <div className="mx-auto max-w-[1180px]"><EngineeringHeader title="Configurações" description="Estrutura inicial para identidade, numeração, responsáveis e condições da Engenharia SST." actions={<DisabledAction><Save className="size-4" /> Salvar configurações</DisabledAction>} />
    {isEngineeringDemoMode()
      ? <DemoBanner />
      : <p role="note" className="mb-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">Estas configurações ainda não têm persistência implementada. Os valores informativos abaixo não são configurações carregadas do Supabase; os controles permanecem desabilitados.</p>}
    <div className="grid gap-4 md:grid-cols-2">{settings.map(({ title, description, icon: Icon, state }) => <Panel key={title}><PanelTitle icon={Icon} title={title} description={description} /><div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600"><span className="font-semibold text-slate-800">Estado:</span> {state}</div><Button variant="outline" className="mt-4" disabled>Configurar</Button></Panel>)}</div></div>
}
