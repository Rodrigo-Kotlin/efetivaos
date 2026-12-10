# EFETIVAOS-ORCAMENTOS-EXAMES-04 — Security readiness

## ETAPA 04 — STATUS

`BLOCKED`

O pacote está preparado para homologação real, mas nenhum SQL remoto foi executado.
O projeto isolado está ativo; falta autorização explícita para operações mutantes
nesse project ref.

## Flags obrigatórias

```text
EFETIVAOS_ORCAMENTOS_EXAMES_04 = BLOCKED

SUPABASE_PRODUCTION_IDENTIFIED = YES
ISOLATED_DATABASE_AVAILABLE = YES
ISOLATED_DATABASE_AUTHORIZED = NO

MIGRATION_STATIC_REVIEW = REVIEW
RLS_RUNTIME_TESTS = NOT_EXECUTED
RPC_SECURITY = PASS
SERVER_NUMBERING = PASS
SNAPSHOT_INTEGRITY = PASS

SUPABASE_REPOSITORY = PASS
PRODUCTION_AUDIT_FINDINGS = 3 (2 high, 1 moderate)
NEW_SECURITY_VULNERABILITIES = NO

PDF_REFERENCE_COMPARISON = PASS
TYPECHECK = PASS
BUILD = PASS
TESTS = 51/51 direcionados; executados nesta etapa

DATABASE_CHANGES = NO
PRODUCTION_DATABASE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO

READY_FOR_ISOLATED_DATABASE_EXECUTION = YES
READY_FOR_PRODUCTION = NO
```

## 1. Ambiente e integridade do repositório

- Worktree: `D:\PWA PROJETOS\efetivaos-orcamentos-exames`.
- Branch: `feat/orcamentos-exames-01`.
- HEAD local: `a90acfbb2b1c01c9bd1ff10c0a6229b0f65bf984`
  (`a90acfb`).
- `origin/main`: `4b61d82727cbbcec91876f46513bd9c5b6861ecd`.
- Divergência: local está 9 commits à frente de `origin/main`; não existe branch
  remota `feat/orcamentos-exames-01` observada no `ls-remote`.
- Working tree estava limpo antes deste relatório.
- `git fsck --full` não encontrou objetos corrompidos; apenas objetos dangling
  históricos, sem alteração nos refs ativos.
- Migration candidata:
  `supabase/migrations/20261209000100_create_exam_quotes.sql`.
- Suíte SQL:
  `supabase/tests/exam_quotes_security.sql`.

## 2. Identificação dos projetos Supabase

O inventário foi obtido por `supabase projects list --output json`, sem SQL,
migration, alteração de configuração ou criação de projeto.

### Produção

```text
project ref: bxviuzluxcijbqqbpyzb
name: efetivaos
status: ACTIVE_HEALTHY
database engine: PostgreSQL 17
region: sa-east-1
frontend associado: https://efetivaos.pages.dev
```

Este projeto é tratado expressamente como **PRODUCTION**. Nenhuma operação foi
executada nele.

### Homologação isolada

```text
project ref: xktbqykxmfuuzepfnjns
name: efetivaos-homologacao
status: ACTIVE_HEALTHY
database engine: PostgreSQL 17
region: sa-east-1
```

O projeto é independente da produção e adequado como alvo técnico da
homologação. Contudo, não há nesta execução uma autorização específica
registrada para criar fixtures, aplicar a migration ou executar testes mutantes.
Por isso o bloqueio é procedimental, não de disponibilidade.

## 3. Revisão estática da migration

### Resultado positivo

- Dependências explícitas e compatíveis com migrations anteriores:
  `profiles`, `clients`, `auth.users`, `is_internal_user()`,
  `is_admin()` e `set_audit_fields()`.
- FKs, `ON DELETE` e índices definidos para catálogo, orçamento, itens,
  programas, revisões e contador.
- Número gerado no servidor por contador transacional com `ON CONFLICT DO UPDATE`
  e constraints únicas para sequência e número.
- RPCs de escrita usam `SECURITY DEFINER`, `set search_path = ''` e checagem de
  usuário interno.
- `EXECUTE` público revogado; apenas `authenticated` recebe execução das RPCs
  oficiais.
- Tabelas sensíveis usam RLS e `FORCE ROW LEVEL SECURITY`.
- Escrita direta de orçamento, filhos e histórico é bloqueada por ACL e guards.
- Propostas aprovadas, rejeitadas e canceladas não aceitam edição comercial;
  duplicação cria novo rascunho com nova numeração.
- Revisão de proposta emitida exige motivo e grava snapshot anterior na mesma
  RPC transacional.
- Não foram encontrados `current_setting`, `set_config` nem os GUCs de bypass
  removidos na migration.
- Catálogo é editável por usuário interno; configurações e imagens exigem Admin.

### Pontos que exigem confirmação runtime

1. Policies das tabelas de orçamento usam `TO public` para permitir que o owner
   das RPCs atravesse `FORCE RLS`; a proteção efetiva depende da combinação ACL +
   `is_internal_user()`. Isso deve ser confirmado com roles reais.
2. O owner efetivo das funções SECURITY DEFINER e o comportamento de
   `FORCE RLS` precisam ser validados no projeto HML.
3. A suíte de concorrência deve confirmar duas transações simultâneas para
   numeração e revisão com `expected_version`.

Por esses pontos, a classificação é `REVIEW`, não aprovação de produção.

## 4. Pacote de testes de segurança

O arquivo `supabase/tests/exam_quotes_security.sql` contém dados sintéticos,
rollback, asserts de resultado efetivo e casos positivos/negativos para:

- Admin, Equipe, outsider e anônimo.
- criação, leitura e edição de rascunho;
- emissão, revisão com motivo, aprovação, rejeição e cancelamento;
- imutabilidade de propostas terminais;
- proteção de preços e snapshots históricos;
- delete físico somente de draft;
- ACL direta em cabeçalho, filhos e revisões;
- execução indevida de contador, trigger e helper;
- duplicação com nova numeração;
- roteiro de duas sessões para numbering e revisão concorrente.

O teste não será considerado aprovado por HTTP 200: cada assert verifica linhas
visíveis, estado persistido, quantidade de revisões e ausência de mutação
indevida. Status atual: `NOT_EXECUTED`.

### Procedimento autorizado futuro

1. Confirmar novamente `xktbqykxmfuuzepfnjns` como HML, nunca usar
   `bxviuzluxcijbqqbpyzb`.
2. Confirmar autorização mutante e janela de rollback.
3. Criar apenas usuários/fixtures sintéticos prefixados.
4. Aplicar a migration somente na HML, após validar que ela não está aplicada.
5. Executar a suíte SQL em transação com rollback e os dois cenários de
   concorrência em sessões separadas.
6. Conferir contagens e ausência de fixtures após cleanup.
7. Registrar evidências do project ref, resultados e estado final antes de
   qualquer decisão de produção.

## 5. Correspondência do repositório

O repositório Supabase está alinhado com a migration e os contratos TypeScript:

- tabelas snake_case mapeadas para domínio camelCase;
- RPCs `submit_exam_quote`, `duplicate_exam_quote` e
  `delete_exam_quote_draft` correspondentes aos métodos de escrita;
- snapshots convertidos explicitamente antes de chegar à UI;
- preços, prazos e descrições dos itens preservados como retrato comercial;
- modo `unavailable` falha explicitamente e não grava em localStorage;
- `local-demo` é selecionável apenas como modo demonstrativo.

## 6. Dependências e audit produtivo

Com `npm audit --omit=dev --json`, foram encontrados 3 registros agregados:

| Pacote | Versão instalada | Tipo | Severidade | Alcance atual | Correção |
|---|---:|---|---|---|---|
| `dompurify` | 3.4.17 | transitiva | High | Não há import direto no `src`; aparece no bundle/dependência de PDF. O vetor depende de uso de `SAFE_FOR_TEMPLATES` e reparse de HTML não identificado no fluxo atual. | disponível; atualizar para versão que resolva `< 3.5.0`, após teste |
| `react-router` | 7.18.2 | transitiva de `react-router-dom` | High | Aplicação usa router cliente; não foi identificado SSR/document rendering no projeto. Ainda é dependência de runtime central e requer atualização controlada. | disponível; versão fora da faixa vulnerável |
| `react-router-dom` | 7.18.2 | direta | Moderate agregado / via `react-router` | Usada em todas as rotas e componentes de navegação. | disponível; atualizar conjunto compatível |

O baseline documentado em `docs/44-clientes-contratos-21-dependency-review.md`
registrava 1 vulnerabilidade produtiva residual (`xlsx`, dois advisories). O
estado atual do lockfile não foi alterado por esta etapa nem pelo módulo de
orçamentos; os 3 achados atuais não foram introduzidos pelo commit `a90acfb`.
Não foi executado `npm audit fix`, `--force` ou atualização indiscriminada.

## 7. PDF de referência

`artifacts/exam-quotes-03-reference/pdf-comparison-checklist.md` registra a
comparação com o PDF oficial Transglobal. A referência tem 3 páginas A4 e o
gerador cobre identidade, cabeçalho, cliente, tabela de exames, valores,
prazos, programas, condições comerciais, agenda, dados institucionais e
paginação. As diferenças principais são:

- a referência é um documento Word com composição visual própria; o gerador
  usa layout A4 programático;
- o gerador suporta tabela unitária e modo quantitativo;
- razão social/CNPJ dependem de configuração aprovada e não foram inventados;
- imagens institucionais são opcionais e usam data URLs, sem bucket não utilizado.

Os fixtures permanecem sintéticos; nenhum dado da Transglobal foi reutilizado
em testes ou seeds.

## 8. Validações

- `npx vitest run src/features/exam-quotes`: **51/51 PASS**.
- `npx tsc -b`: **PASS**.
- ESLint escopado: **PASS**.
- `npm run safety:imports`: **PASS**, zero violações.
- `npm run build`: **PASS** no commit `a90acfb`.
- `npm audit --omit=dev`: **3 findings**, conforme seção 6.
- RLS/RPC/concurrency runtime: **NOT_EXECUTED**.

## 9. Decisão de implantação

Não aplicar a migration em produção. Não executar SQL remoto nesta etapa por
ausência de autorização mutante explícita para `xktbqykxmfuuzepfnjns`.

O pacote está `READY_FOR_ISOLATED_DATABASE_EXECUTION = YES`, mas permanece
`READY_FOR_PRODUCTION = NO`. O próximo gate requer autorização do project ref
HML, execução com usuários sintéticos, rollback/cleanup comprovado e revisão
dos findings de dependências.
