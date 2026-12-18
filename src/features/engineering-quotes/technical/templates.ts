import type { ProposalKind } from '@/features/engineering-quotes/types'
import type { TechnicalTemplate } from './types'

const fields = {
  training: [
    { key: 'participants', label: 'Participantes', description: 'Quantidade prevista de participantes.', placeholder: 'Ex.: 20', type: 'number' as const },
    { key: 'groups', label: 'Turmas', description: 'Quantidade de turmas previstas.', placeholder: 'Ex.: 2', type: 'number' as const },
    { key: 'workload', label: 'Carga horária', description: 'Informar unidade quando necessário.', placeholder: 'Ex.: 8 horas' },
    { key: 'modality', label: 'Modalidade', description: 'Formato teórico, prático ou combinado.', placeholder: 'Ex.: presencial' },
    { key: 'location', label: 'Local', description: 'Local previsto ou premissa de definição.', placeholder: 'Ex.: unidade da contratante' },
    { key: 'instructors', label: 'Instrutores', description: 'Preencher somente quando definido.', placeholder: 'Nome ou perfil do instrutor' },
  ],
  environmental: [
    { key: 'evaluatedAgent', label: 'Agente avaliado', description: 'Agente ou fator de risco avaliado.', placeholder: 'Ex.: ruído' },
    { key: 'measurements', label: 'Quantidade de medições', description: 'Número ou critério de amostras.', placeholder: 'Ex.: 4', type: 'number' as const },
    { key: 'locations', label: 'Unidades/localidades', description: 'Locais abrangidos pelo escopo.', placeholder: 'Descreva as unidades' },
    { key: 'exposureGroups', label: 'Grupos de exposição', description: 'GHEs ou agrupamentos considerados.', placeholder: 'Descreva os grupos' },
    { key: 'equipment', label: 'Equipamentos', description: 'Equipamentos aplicáveis, quando definidos.', placeholder: 'Informe ou deixe para definição' },
  ],
  ergonomics: [
    { key: 'workstations', label: 'Postos', description: 'Postos ou situações de trabalho.', placeholder: 'Ex.: 3 postos' },
    { key: 'activities', label: 'Atividades', description: 'Atividades incluídas.', placeholder: 'Descreva as atividades' },
    { key: 'ergonomicGroups', label: 'GHEs', description: 'Grupos avaliados, quando aplicável.', placeholder: 'Informe os grupos' },
    { key: 'employees', label: 'Colaboradores', description: 'Quantidade ou população abrangida.', placeholder: 'Ex.: 18', type: 'number' as const },
    { key: 'evaluatedUnits', label: 'Unidades avaliadas', description: 'Unidades incluídas no escopo.', placeholder: 'Descreva as unidades' },
  ],
  recurring: [
    { key: 'includedServices', label: 'Serviços incluídos', description: 'Rotinas abrangidas pela mensalidade.', placeholder: 'Liste os serviços' },
    { key: 'periodicity', label: 'Periodicidade', description: 'Frequência de rotinas e reuniões.', placeholder: 'Ex.: mensal' },
    { key: 'serviceLimits', label: 'Limites de atendimento', description: 'Franquias ou limites acordados.', placeholder: 'Descreva os limites' },
    { key: 'contractTerm', label: 'Prazo contratual', description: 'Prazo projetado, se definido.', placeholder: 'Ex.: 12 meses' },
  ],
} satisfies Record<string, TechnicalTemplate['fields']>

export const engineeringTemplates: TechnicalTemplate[] = [
  {
    id: 'template-objective',
    version: 1,
    kind: 'objective',
    label: 'Proposta objetiva',
    description: 'Fluxo curto para serviço, investimento e condições comerciais.',
    sections: [
      { key: 'client-data', title: 'Dados do cliente', content: 'Identificação demonstrativa do cliente e premissas de contato.', required: true },
      { key: 'objective', title: 'Objetivo', content: 'Descreva o objetivo da contratação.', required: true },
      { key: 'summary-scope', title: 'Escopo resumido', content: 'Resuma o escopo técnico e os limites da entrega.', required: true },
      { key: 'services', title: 'Serviços', content: 'Os serviços selecionados no catálogo serão apresentados nesta seção.', required: true },
      { key: 'investment', title: 'Investimento', content: 'O quadro comercial é calculado pelo motor de precificação.', required: true },
      { key: 'commercial-terms', title: 'Condições comerciais', content: 'Informe validade, pagamento, inclusões e exclusões.', required: true },
      { key: 'closing', title: 'Encerramento', content: 'Registre observações finais sem afirmar validade jurídica ou assinatura.', required: false },
    ],
    fields: [],
  },
  {
    id: 'template-detailed',
    version: 1,
    kind: 'detailed',
    label: 'Proposta técnica detalhada',
    description: 'Estrutura técnica para escopo, metodologia, equipe e cronograma.',
    sections: [
      { key: 'presentation', title: 'Apresentação', content: 'Apresente o contexto da proposta e sua finalidade.', required: true },
      { key: 'object', title: 'Objeto', content: 'Defina o objeto da contratação.', required: true },
      { key: 'technical-scope', title: 'Escopo técnico', content: 'Descreva atividades, limites e unidades abrangidas.', required: true },
      { key: 'methodology', title: 'Metodologia', content: 'Descreva a abordagem técnica prevista.', required: true },
      { key: 'team', title: 'Equipe', content: 'Informe responsáveis e perfis quando configurados.', required: false },
      { key: 'schedule', title: 'Cronograma', content: 'Registre fases e prazos apenas quando definidos.', required: false },
      { key: 'deliverables', title: 'Entregáveis', content: 'Liste os produtos e registros previstos.', required: true },
      { key: 'responsibilities', title: 'Responsabilidades', content: 'Separe responsabilidades da contratada e da contratante.', required: true },
      { key: 'investment', title: 'Investimento', content: 'O quadro comercial é calculado pelo motor de precificação.', required: true },
      { key: 'premises-exclusions', title: 'Premissas e exclusões', content: 'Registre premissas, dependências e exclusões.', required: true },
    ],
    fields: [...fields.environmental, ...fields.ergonomics],
  },
  {
    id: 'template-training',
    version: 1,
    kind: 'training',
    label: 'Proposta de treinamento',
    description: 'Modelo para turmas, participantes, conteúdo e certificação.',
    sections: [
      { key: 'objective', title: 'Objetivo', content: 'Descreva o objetivo do treinamento.', required: true },
      { key: 'audience', title: 'Público-alvo', content: 'Descreva o público-alvo e os pré-requisitos informados.', required: true },
      { key: 'participants-groups', title: 'Participantes e turmas', content: 'As quantidades devem permanecer consistentes com o investimento.', required: true },
      { key: 'workload', title: 'Carga horária', content: 'Informe a carga horária quando definida no escopo.', required: true },
      { key: 'program-content', title: 'Conteúdo programático', content: 'Descreva o conteúdo aprovado para esta proposta.', required: true },
      { key: 'methodology', title: 'Metodologia teórica/prática', content: 'Descreva a metodologia sem inventar modalidade ou duração.', required: true },
      { key: 'resources', title: 'Recursos', content: 'Liste recursos e responsabilidades de disponibilização.', required: false },
      { key: 'certification', title: 'Certificação', content: 'Descreva somente a certificação efetivamente configurada.', required: false },
      { key: 'responsibilities', title: 'Responsabilidades', content: 'Separe responsabilidades das partes.', required: true },
      { key: 'investment', title: 'Investimento', content: 'O quadro comercial é calculado pelo motor de precificação.', required: true },
    ],
    fields: fields.training,
  },
  {
    id: 'template-recurring',
    version: 1,
    kind: 'recurring',
    label: 'Consultoria recorrente',
    description: 'Modelo para implantação, rotinas, mensalidade e vigência.',
    sections: [
      { key: 'object', title: 'Objeto', content: 'Defina o objeto da consultoria recorrente.', required: true },
      { key: 'included-services', title: 'Serviços incluídos', content: 'Liste os serviços incluídos na recorrência.', required: true },
      { key: 'excluded-services', title: 'Serviços excluídos', content: 'Liste exclusões e atividades fora do escopo.', required: true },
      { key: 'implementation', title: 'Implantação', content: 'Descreva a etapa inicial e suas premissas.', required: true },
      { key: 'routines', title: 'Rotinas e periodicidade', content: 'Descreva as rotinas previstas e sua periodicidade.', required: true },
      { key: 'monthly-fee', title: 'Mensalidade', content: 'A mensalidade e o projetado são calculados pelo motor comercial.', required: true },
      { key: 'term', title: 'Vigência', content: 'Informe o prazo somente quando definido.', required: true },
      { key: 'responsibilities', title: 'Responsabilidades', content: 'Separe responsabilidades das partes.', required: true },
      { key: 'commercial-terms', title: 'Condições comerciais', content: 'Registre validade, pagamento e limites de atendimento.', required: true },
    ],
    fields: fields.recurring,
  },
]

export function templateForKind(kind: ProposalKind): TechnicalTemplate {
  return engineeringTemplates.find((template) => template.kind === kind) ?? engineeringTemplates[0]
}
