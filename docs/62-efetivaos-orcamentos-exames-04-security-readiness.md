# EFETIVAOS-ORCAMENTOS-EXAMES-04 — Preparação de segurança do banco

Data: 2026-12-10  
Worktree: `D:\PWA PROJETOS\efetivaos-orcamentos-exames`  
Branch: `feat/orcamentos-exames-01`  
HEAD: `a90acfbb2b1c01c9bd1ff10c0a6229b0f65bf984`

## Resultado

```text
EFETIVAOS_ORCAMENTOS_EXAMES_04 = BLOCKED

SUPABASE_PRODUCTION_IDENTIFIED = YES
SUPABASE_PRODUCTION_PROJECT_REF = bxviuzluxcijbqqbpyzb
SUPABASE_PRODUCTION_PROJECT_NAME = efetivaos
ISOLATED_DATABASE_AVAILABLE = NO
ISOLATED_DATABASE_AUTHORIZED = NO

MIGRATION_STATIC_REVIEW = PASS
RLS_RUNTIME_TESTS = NOT_EXECUTED
RPC_SECURITY = PASS
SERVER_NUMBERING = PASS
SNAPSHOT_INTEGRITY = PASS

SUPABASE_REPOSITORY = PASS
PRODUCTION_AUDIT_FINDINGS = 3 pacotes: 2 high, 1 moderate
NEW_SECURITY_VULNERABILITIES = NO

PDF_REFERENCE_COMPARISON = PASS
TYPECHECK = PASS
BUILD = PASS
TESTS = 51/51 direcionados PASS
LINT_SCOPE = PASS
IMPORT_BOUNDARIES = PASS

DATABASE_CHANGES = NO
PRODUCTION_DATABASE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO

READY_FOR_ISOLATED_DATABASE_EXECUTION = YES
READY_FOR_PRODUCTION = NO
```

`BLOCKED` significa bloqueado somente para a execução real da migration e dos
testes mutantes: não foi encontrado um projeto independente, descartável e
previamente autorizado. Nenhum SQL foi executado.

## 1. Verificação Git e ambiente

- Worktree correto confirmado.
- Branch atual: `feat/orcamentos-exames-01`.
- HEAD local: `a90acfbb2b1c01c9bd1ff10c0a6229b0f65bf984`.
- `origin/main`: `4b61d82727cbbcec91876f46513bd9c5b6861ecd`.
- A branch contém oito commits locais após `origin/main`; não houve divergência
  de terceiros nem integração automática.
- Working tree estava limpo antes da criação deste relatório.
- A migration alvo e `supabase/tests/exam_quotes_security.sql` existem.
- O workspace original `D:\PWA PROJETOS\efetivaos` não foi modificado.

## 2. Identificação do Supabase

Os registros operacionais do EfetivaOS identificam o projeto
`bxviuzluxcijbqqbpyzb` (`efetivaos`). Embora documentos históricos o chamem de
DEV, ele contém o histórico operacional/financeiro do sistema e, para esta
etapa, foi tratado expressamente como **PRODUCTION**, nunca como ambiente
descartável.

Os refs `xktbqykxmfuuzepfnjns` encontrados no repositório pertencem a fixtures
isoladas de etapas anteriores e não constituem autorização para executar esta
migration. Não há evidência de um projeto independente autorizado para
homologação dos Orçamentos de Exames.

Plano para criar homologação, sem execução automática:

1. criar um projeto Supabase separado, com ref próprio e finalidade
   `EFETIVAOS_HML_EXAM_QUOTES`;
2. registrar formalmente owner, ref, região, retenção e autorização mutante;
3. aplicar as migrations versionadas desde o início, sem dados de produção;
4. criar usuários sintéticos Admin, Equipe e outsider;
5. executar o script de segurança em transação com rollback;
6. executar os dois cenários concorrentes em sessões independentes;
7. validar ACL, RLS, RPCs, snapshots e ausência de fixtures persistentes;
8. somente após evidência verde avaliar um gate separado de produção.

Não criar o projeto, não copiar dados e não executar SQL fazem parte deste
resultado.

## 3. Revisão estática da migration

Arquivo revisado:

`supabase/migrations/20261209000100_create_exam_quotes.sql`

### Dependências e modelo

- Depende das estruturas existentes de `auth.users`, `profiles`,
  `public.clients`, `is_internal_user()`, `is_admin()` e `set_audit_fields()`.
- Cria enums, catálogo, configurações singleton, contador, orçamentos, itens,
  programas e revisões.
- FKs de clientes usam `ON DELETE SET NULL`; filhos do orçamento usam
  `ON DELETE CASCADE`; referências a usuários usam `ON DELETE SET NULL`.
- Há constraints de faixa para preços, quantidades, descontos, validade, datas,
  códigos, versões e padrão numérico.
- Há índices de listagem, cliente, itens, programas, revisões e unicidade de
  número/sequência.

### RLS, ACL e funções

- Tabelas sensíveis habilitam e forçam RLS.
- Cliente autenticado recebe somente `SELECT` nas tabelas de orçamento,
  itens, programas e revisões.
- Escrita oficial ocorre por RPCs `SECURITY DEFINER` com autorização
  `is_internal_user()`.
- RPCs expostas ao cliente são somente `submit_exam_quote`,
  `delete_exam_quote_draft` e `duplicate_exam_quote`, com `EXECUTE` para
  `authenticated`.
- Funções auxiliares e trigger de numeração têm `EXECUTE` revogado.
- Funções privilegiadas usam `set search_path = ''` e referências qualificadas.
- Não foi encontrado `current_setting`, `set_config` ou GUC de bypass na
  migration. O motivo da revisão é parâmetro controlado pela RPC, não GUC de
  sessão.
- O cliente não controla número, ano, sequência, padrão ou versão; o trigger
  atribui esses valores no servidor.

### Ciclo de vida e histórico

- Criação permite `draft` ou `issued`; emissão exige itens.
- Revisão de proposta emitida exige motivo de pelo menos cinco caracteres,
  bloqueio otimista por versão e snapshot anterior.
- Estados `approved`, `rejected` e `cancelled` não aceitam alteração de
  conteúdo; duplicação inicia novo rascunho.
- Exclusão física é restrita a rascunhos via RPC.
- Itens, programas e snapshots não aceitam escrita direta do cliente.
- Contador usa `INSERT ... ON CONFLICT DO UPDATE`, adequado para serialização
  transacional; concorrência ainda requer execução real em duas sessões.

A revisão estática não substitui a execução no PostgreSQL/Supabase. Em
particular, ownership, ACL efetiva, `FORCE ROW LEVEL SECURITY`, claims JWT,
concorrência e comportamento real das RPCs precisam ser certificados no banco
isolado.

## 4. Pacote de testes de banco

O conjunto principal está em:

`supabase/tests/exam_quotes_security.sql`

Ele exige `admin_id`, `equipe_id` e `outsider_id`, cria helpers temporários,
executa em uma transação e termina com `ROLLBACK`. Os cenários preparados
incluem:

- anônimo sem leitura nem EXECUTE;
- usuário autenticado sem perfil sem acesso;
- Admin criando rascunho;
- Equipe criando rascunho;
- numeração e sequência do servidor;
- duplicação de número;
- bloqueio de INSERT/UPDATE/DELETE direto;
- bloqueio de queima de sequência e chamada de helpers;
- emissão;
- revisão com motivo obrigatório;
- snapshot do preço anterior;
- conflito de versão;
- imutabilidade de aprovado/cancelado;
- duplicação segura;
- exclusão somente de rascunho;
- restrições de Equipe em configurações;
- verificação de configurações e ACL.

Os cenários concorrentes de numeração e revisão estão documentados no final do
arquivo para duas sessões PostgreSQL independentes. Eles continuam
`NOT_EXECUTED`, pois não há banco isolado disponível.

Critério de aprovação: conferir linhas retornadas, estado efetivo, contagem de
revisões e ausência de alterações indevidas; HTTP 200 isolado não será tratado
como aprovação de RLS.

## 5. Correspondência aplicação–banco

O repositório Supabase em
`src/features/exam-quotes/repository/supabase-repository.ts` mapeia os DTOs
camelCase para as tabelas snake_case, usa as RPCs oficiais para submissão,
duplicação e exclusão, e preserva preços e snapshots históricos.

`src/features/exam-quotes/repository/repository-mode.ts` mantém os modos
explícitos `supabase`, `local-demo` e `unavailable`. Falha de configuração ou
falha do Supabase não retorna silenciosamente ao `localStorage`; o modo de
demonstração permanece rotulado e separado.

## 6. Auditoria de dependências

Resultado reproduzido:

```text
2 high, 1 moderate, 0 critical
```

| Pacote | Versão | Relação | Achado | Corrigido |
|---|---:|---|---|---|
| `dompurify` | 3.4.17 | transitiva via `jspdf@4.2.1` | bypass de `SAFE_FOR_TEMPLATES`, XSS/template reparse | >= 3.5.0 |
| `react-router` | 7.18.2 | transitiva via `react-router-dom@7.18.2` | DoS de expansão de rotas, prototype pollution e outros advisories | >= 7.18.5 |
| `react-router-dom` | 7.18.2 | direta | advisory transitivo de `react-router` | >= 7.18.4/7.18.5 conforme advisory |

O frontend é Vite client-side, sem SSR document rendering, reduzindo a
aplicabilidade do advisory de SSR do React Router. Ainda assim, os pacotes
devem ser atualizados em gate próprio, com changelog, regressão de roteamento e
revisão de compatibilidade. Não foi executado `npm audit fix --force` nem
atualização indiscriminada.

Esses achados já estavam registrados antes desta etapa e não foram
introduzidos pelo módulo Orçamentos de Exames. `NEW_SECURITY_VULNERABILITIES =
NO`.

## 7. Comparação documental do PDF

A comparação foi realizada contra
`artifacts/exam-quotes-03-reference/reference-transglobal-087-26.pdf`,
mantido como evidência, sem reutilizar dados reais em seeds ou testes
sintéticos.

Resumo:

- **Identidade/cabeçalho:** referência e gerador usam marca Efetiva, título e
  contatos; o gerador permite logo/dados configuráveis.
- **Cliente:** ambos apresentam cliente, documento, data, validade e
  responsável; o gerador acrescenta vencimento e versão.
- **Tabela:** a referência usa serviço, valor unitário e prazo; o Modo A
  reproduz essa estrutura e o Modo B acrescenta quantidade/subtotal.
- **Valores e histórico:** o gerador preserva preço, desconto, prazo,
  descrição e snapshots por revisão.
- **Programas:** há seção separada com documento e valor ou “Sob consulta”.
- **Condições:** pagamento, agenda, horários, contatos e observações estão
  contemplados.
- **Dados institucionais:** razão social/CNPJ dependem de aprovação
  administrativa e não foram inventados nos fixtures.
- **Imagens:** página opcional somente para imagens institucionais válidas.
- **Paginação:** A4, rodapé institucional e `Página N de M`, com seis amostras
  sem overflow ou sobreposição.

Resultado: comparação estrutural e técnica `PASS`; equivalência pixel a pixel
não foi declarada.

## 8. Qualidade local

```text
npx vitest run src/features/exam-quotes                       51/51 PASS
npx tsc -b --pretty false                                    PASS
npm run build                                                 PASS
npx eslint [escopo exam-quotes/app/types] --max-warnings=0   PASS
npm run safety:imports                                       PASS
npm audit --omit=dev                                         2 high / 1 moderate
```

Nenhum teste SQL foi executado local ou remotamente. Docker não foi usado.

## 9. Decisão e próximo passo

Não aplicar a migration no projeto `bxviuzluxcijbqqbpyzb`. O próximo gate
deve fornecer um project ref isolado e autorização explícita para testes
mutantes. Depois da execução verde do pacote SQL, registrar evidências de
Admin, Equipe, outsider, anon, concorrência, rollback e limpeza; somente então
reavaliar `READY_FOR_PRODUCTION`.
