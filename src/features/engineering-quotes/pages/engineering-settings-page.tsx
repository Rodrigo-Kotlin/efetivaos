import { FileSignature, Hash, Landmark, Save, ShieldCheck, UsersRound } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DisabledAction, DemoBanner, EngineeringHeader, Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'

const settings = [
  { title: 'Timbrado da Engenharia', description: 'Asset institucional limpo e próprio para propostas de Engenharia.', icon: Landmark, state: 'Asset pendente de validação' },
  { title: 'Numeração', description: 'Série própria ou compartilhada e sequência transacional.', icon: Hash, state: 'Configuração futura' },
  { title: 'Dados institucionais', description: 'Dados da empresa e contatos exibidos no documento.', icon: Landmark, state: 'Sem dados produtivos' },
  { title: 'Responsáveis técnicos', description: 'Responsáveis e registros profissionais vinculados à proposta.', icon: UsersRound, state: 'Nenhum responsável configurado' },
  { title: 'Assinaturas', description: 'Papéis e metadados de assinatura, sem afirmar validade jurídica.', icon: FileSignature, state: 'Indisponível na demonstração' },
  { title: 'Condições padrão', description: 'Validade, pagamento, logística e textos comerciais autorizados.', icon: ShieldCheck, state: 'Sem presets comerciais' },
]

export default function EngineeringSettingsPage() {
  return <div className="mx-auto max-w-[1180px]"><EngineeringHeader title="Configurações" description="Estrutura inicial para identidade, numeração, responsáveis e condições da Engenharia SST." actions={<DisabledAction><Save className="size-4" /> Salvar configurações</DisabledAction>} /><DemoBanner /><div className="grid gap-4 md:grid-cols-2">{settings.map(({ title, description, icon: Icon, state }) => <Panel key={title}><PanelTitle icon={Icon} title={title} description={description} /><div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600"><span className="font-semibold text-slate-800">Estado:</span> {state}</div><Button variant="outline" className="mt-4" disabled>Configurar</Button></Panel>)}</div></div>
}
