# ENG-CATALOG-01 — implementação final local

```text
STATUS = HML_APPLIED — INTEGRATION_RECONCILED
BRANCH = feat/engenharia-eng-01
HEAD_AT_IMPLEMENTATION = ecb270ceea5f06ab0bb8358df90488d1ff4113fc
HML_EVIDENCE = USER_CONFIRMED
PRODUCTION_ACCESSED = NO
PGTAP_FULL_SUITE = NOT_CONFIRMED
```

## Reconciliação ENG_INTEGRATION_RECONCILIATION_01

Atualização posterior, sem acesso remoto nesta reconciliação:

- O responsável confirmou que a HML `xktbqykxmfuuzepfnjns` tem as três
  migrations de Engenharia aplicadas: `20261215102427`
  (`engineering_persistence`), `20261215122624`
  (`harden_engineering_table_grants`) e `20261216113627`
  (`engineering_catalog_admin_contracts`).
- A verificação ENG_MIGRATION_VERIFICATION_06 confirmou os três conteúdos SQL
  contra os statements remotos da HML após normalizar CRLF para LF e remover o
  LF final. Os hashes SHA-256 normalizados são: `43a2c8ed6481b51c19f620480e1f11049333381e502cac7e53e9e36140ed3edb`
  (persistence), `06a9d3b55931f24795678815c519e2c246e89e6ba4dbbfdf5b5b7d5e2e0ddd1f`
  (grants) e `a54ee4e75c78b78bc5618c6947d2ec750d9c9b19ae84db0751d181f164cf220a`
  (catalog contracts). Os nomes locais foram alinhados às versões HML sem
  modificar o conteúdo SQL. A lista de migrations e o dry-run ainda são gates
  separados; não reaplicar essas migrations nem executar `db push` nesta etapa.
- Também foi confirmada execução de testes PostgreSQL transacionais com rollback
  para operações administrativas e restrições de acesso. Isso é evidência de
  validação PostgreSQL, mas não comprova execução da suíte pgTAP integral.
- O teste pgTAP local preparado declara `plan(54)` e permanece sem comprovação
  de execução.
- Regra observada no SQL local: serviço inativo pode ser editado mantendo sua
  categoria histórica inativa; não pode ser movido para outra categoria
  inativa. Serviço ativo não pode ser atribuído a categoria inativa, e reativar
  serviço exige categoria ativa. O teste pgTAP contém cenários para esses casos,
  mas não há confirmação de que todos foram cobertos nos testes transacionais
  já executados na HML. Nenhuma regra foi alterada nesta reconciliação.
- Git local: `origin/main` é ancestral da branch; 34 commits à frente, zero
  commits exclusivos em `origin/main`, working tree limpo. Commits locais de
  consolidação: `481331e` e `56fc878`. Sem merge, push ou deploy.

Classificação: a suíte pgTAP integral e a verificação independente do SQL
implantado são validações complementares pendentes, não ausência total de
validação PostgreSQL nem impedimentos para integrar o código. O tratamento do
histórico de migrations é obrigatório antes de qualquer rollout automatizado.

## ETAPA ENG-CATALOG-01 — COMPLETED_WITH_FINDINGS

## Escopo executado

- Integração do catálogo de categorias e serviços aos repositórios Supabase e
  demonstrativo, com leitura tipada, ordenação, filtros, CRUD administrativo,
  tratamento de erros e controle de concorrência CAS.
- Página do catálogo com loading/skeleton, vazio, erro com retry, busca,
  filtros, formulários de categoria/serviço e ações de ativação com confirmação.
- Administração restrita a Admin na interface e nas RPCs; Equipe consulta
  serviços elegíveis e navega para a proposta com o ID real do serviço.
- Editor e painel comercial consomem somente serviços do repositório carregado.
  O modo de cobrança usa `default_pricing_mode`, sem inferência por unidade;
  novos itens começam sem preço presumido. Não há fallback silencioso para
  fixtures no modo Supabase.
- Migration local preparada com RPCs Admin-only, revisão monotônica CAS,
  auditoria append-only e regras de estado. Serviço inativo pode manter seu
  vínculo histórico com a categoria inativa, mas não pode ser reassociado a
  outra categoria inativa; criação/reativação exige categoria ativa.
- Testes de frontend/repositórios ampliados. A suíte pgTAP foi ajustada para
  54 assertions, mas não foi executada.
- Sem alteração de regras de emissão, snapshots, cálculo comercial existente,
  PDF, Modelos ou Configurações.

## Git

- Branch `feat/engenharia-eng-01`; HEAD permanece
  `ecb270ceea5f06ab0bb8358df90488d1ff4113fc`.
- Nenhum commit foi criado.
- Foram preservadas alterações anteriores que já estavam no working tree,
  incluindo as de `docs/05-roadmap.md`,
  `docs/engenharia/18d-hml-02d-connection-auth-validation.md`,
  `src/app/app-shell.test.tsx` e os relatórios HML/ENG-CATALOG anteriores.
- `git diff --check` passou; Git emitiu apenas avisos locais de conversão
  LF/CRLF.

## Banco/Supabase

- Migration: `supabase/migrations/20261216113627_engineering_catalog_admin_contracts.sql`
- SHA-256: `2F55FABCD5A93D46B25CBEFFA4EAB04274D9D17246C30886557766160E60E83F`
- Teste preparado: `supabase/tests/engineering_catalog_admin_contracts.test.sql`
  (`plan(54)`). Não executado por restrição expressa de não usar Docker ou
  PostgreSQL local.
- Migration não aplicada. Nenhuma consulta, autenticação, escrita ou outra
  operação remota ocorreu; HML e produção não foram acessadas.
- Não houve push, merge ou deploy. A validação real de PostgreSQL/RLS continua
  pendente e não é inferida pelos testes frontend.

## Testes

- `npx tsc --noEmit`: passou.
- `npm run build`: passou; permanece aviso conhecido de chunks maiores que
  500 kB.
- `npx eslint src/types/database.ts src/features/engineering-quotes`: passou.
- `node scripts/safety/check-import-boundaries.mjs`: passou
  (309 arquivos verificados, zero violações).
- `npx vitest run src/features/engineering-quotes src/app/app-shell.test.tsx --maxWorkers=1`:
  12 arquivos e 92 testes passaram antes do último teste unitário de modo de
  cobrança; a suíte completa abaixo inclui esse teste adicional.
- `npm test -- --maxWorkers=1`: 86 arquivos e 1037 testes passaram.
- pgTAP: não executado, conforme restrição. Nenhuma aprovação de SQL/RLS é
  declarada.

## Arquivos principais desta implementação

- `supabase/migrations/20261216113627_engineering_catalog_admin_contracts.sql`
- `supabase/tests/engineering_catalog_admin_contracts.test.sql`
- `src/features/engineering-quotes/pages/engineering-services-page.tsx`
- `src/features/engineering-quotes/pages/engineering-proposal-editor-page.tsx`
- `src/features/engineering-quotes/components/commercial-investment-panel.tsx`
- `src/features/engineering-quotes/repository/`
- `src/features/engineering-quotes/pricing/factory.ts`
- `src/features/engineering-quotes/pages/engineering-pages.test.tsx`
- `src/features/engineering-quotes/repository/catalog.test.ts`
- `src/features/engineering-quotes/pricing/factory.test.ts`
- `src/types/database.ts`

## Decisões registradas

- `DEC-091`: Admin administra; Equipe consulta e seleciona; CAS e auditoria;
  preservação dos snapshots; sem preço-base.
- `LL-ENG-02`: revisão estática/Vitest não substitui evidência PostgreSQL.

## Findings

- A migration e os tipos preparados dependem de futura aplicação para que
  mutações de catálogo funcionem no backend. A migration segue intencionalmente
  sem aplicação.
- SQLSTATE, grants, RLS, RPCs e concorrência ainda precisam de validação
  PostgreSQL antes de qualquer rollout.
- Não há wireframe específico de Engenharia SST em `docs/wireframes/`; a
  interface segue os padrões operacionais existentes e a especificação
  `docs/engenharia/23-hml-03d-catalog-contract-specification.md`.

## Próximo passo recomendado

Integração de código pode seguir mediante decisão posterior do usuário. Antes de
qualquer publicação, reconciliar os identificadores do histórico de migrations
com os arquivos versionados e seguir a autorização de rollout aplicável. A
ausência de evidência pgTAP integral deve permanecer registrada, sem reaplicar
migrations já existentes na HML.
