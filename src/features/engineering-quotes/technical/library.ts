import type { TechnicalBlock } from './types'

const block = (
  id: string,
  label: string,
  category: string,
  objective: string,
  scope: string,
  methodology: string,
  deliverables: string,
  premises: string,
  exclusions: string,
): TechnicalBlock => ({
  id,
  label,
  category,
  commercialDescription: `${label} — bloco técnico de referência editável.`,
  objective,
  scope,
  methodology,
  deliverables,
  premises,
  exclusions,
})

export const technicalLibrary: TechnicalBlock[] = [
  block('pgr', 'PGR', 'Programas SST', 'Organizar o gerenciamento de riscos no escopo definido.', 'Inventário e plano de ação conforme informações e unidades contratadas.', 'Levantamento documental e técnico com registro das premissas.', 'Documento do PGR e registros previstos na proposta.', 'Informações da contratante disponíveis e atualizadas.', 'Execução operacional das ações não incluídas no escopo.'),
  block('pcmso', 'PCMSO', 'Programas SST', 'Estruturar o programa no limite técnico contratado.', 'Escopo, unidades e interfaces definidos com a contratante.', 'Análise das informações fornecidas e composição documental aplicável.', 'Documento e orientações previstas no escopo.', 'Responsabilidades clínicas permanecem com profissionais habilitados quando aplicável.', 'Atendimento clínico, exames ou prontuários.'),
  block('ltcat', 'LTCAT', 'Laudos e pareceres técnicos', 'Registrar as condições ambientais avaliadas no escopo.', 'Agentes, locais e medições definidos na proposta.', 'Reconhecimento e avaliação conforme planejamento aprovado.', 'Laudo técnico e registros de campo previstos.', 'Acesso aos locais e informações necessárias.', 'Avaliações fora das unidades, agentes ou períodos definidos.'),
  block('aep', 'AEP', 'Ergonomia', 'Identificar fatores ergonômicos preliminares no escopo.', 'Atividades, postos e unidades selecionados.', 'Observação orientada e registro das condições informadas.', 'Relatório de avaliação e recomendações previstas.', 'Disponibilidade dos postos e trabalhadores para observação.', 'Implantação das recomendações pela contratada.'),
  block('aet', 'AET', 'Ergonomia', 'Analisar o trabalho real conforme recorte definido.', 'Atividades, postos, grupos e colaboradores informados.', 'Análise técnica do trabalho e consolidação de recomendações.', 'Relatório de AET e plano de recomendações.', 'Acesso às atividades e participação das áreas envolvidas.', 'Alterações de processo ou obra não contratadas.'),
  block('pae', 'PAE', 'Programas SST', 'Organizar orientações de resposta a emergências no escopo.', 'Cenários e unidades definidos pelo contratante.', 'Levantamento de informações e estruturação do documento.', 'Documento e orientações previstas.', 'Dados de emergência fornecidos e responsáveis indicados.', 'Execução de simulados não contratados.'),
  block('pca', 'PCA', 'Higiene Ocupacional', 'Apoiar o controle do agente definido no escopo.', 'Agente, população e atividades delimitados.', 'Análise das informações e recomendações compatíveis.', 'Programa e registros previstos.', 'Informações ambientais disponíveis.', 'Fornecimento de equipamentos ou acompanhamento não previsto.'),
  block('ppr', 'PPR', 'Higiene Ocupacional', 'Organizar orientações para proteção respiratória no escopo.', 'Populações, agentes e premissas informadas.', 'Avaliação documental e estruturação das orientações.', 'Programa e registros previstos.', 'Definição de responsáveis pela implantação.', 'Fornecimento ou compra de equipamentos.'),
  block('higiene-ocupacional', 'Higiene Ocupacional', 'Higiene Ocupacional', 'Avaliar agentes e condições ambientais selecionados.', 'Agentes, medições, GHEs e localidades configurados.', 'Planejamento, coleta quando contratada e consolidação técnica.', 'Relatório e registros das avaliações previstas.', 'Acesso, condições operacionais e equipamentos aplicáveis.', 'Agentes ou campanhas não previstos.'),
  block('visitas-tecnicas', 'Visitas Técnicas', 'Visitas e Inspeções Técnicas', 'Registrar condições observadas em visita técnica.', 'Local, objetivo e quantidade de visitas definidos.', 'Reconhecimento em campo e registro das observações.', 'Relatório de visita e anexos quando previstos.', 'Acesso ao local e acompanhamento da contratante.', 'Correção imediata das condições encontradas.'),
  block('treinamentos-normativos', 'Treinamentos normativos', 'Treinamentos', 'Capacitar o público definido no escopo da turma.', 'Tema, público, turmas, carga horária e modalidade informados.', 'Metodologia teórica/prática conforme configuração aprovada.', 'Materiais, presença e certificação somente quando configurados.', 'Infraestrutura, participantes e recursos combinados.', 'Certificação ou avaliação não configurada.'),
  block('brigada-incendio', 'Brigada de Incêndio', 'Treinamentos', 'Preparar a turma conforme o programa contratado.', 'Participantes, turmas e conteúdo definidos pelo usuário.', 'Atividades teóricas/práticas conforme proposta.', 'Registros e entregáveis configurados.', 'Local e recursos disponíveis conforme responsabilidade definida.', 'Atuação emergencial após o treinamento.'),
  block('consultoria-sst', 'Consultoria SST', 'Consultoria SST', 'Acompanhar rotinas de SST no período contratado.', 'Serviços, periodicidade e limites de atendimento definidos.', 'Reuniões, análise documental e acompanhamento conforme plano.', 'Relatórios e registros periódicos configurados.', 'Pessoas de contato e informações disponíveis.', 'Execução operacional fora dos serviços incluídos.'),
  block('esocial-sst', 'Gestão eSocial SST', 'Consultoria SST', 'Apoiar a gestão das informações SST no escopo definido.', 'Eventos, responsabilidades e limites de apoio descritos.', 'Análise e acompanhamento das informações fornecidas.', 'Registros e relatórios previstos.', 'Acesso às informações necessárias e responsáveis definidos.', 'Transmissão ou retificação fora da configuração contratada.'),
]
