# EFETIVAOS-ORCAMENTOS-EXAMES-03 — Supabase readiness

## ETAPA 03 — STATUS

`COMPLETED_WITH_FINDINGS`

O módulo possui persistência Supabase autoritativa em código e migration endurecida,
mas não está liberado para produção. A migration não foi aplicada e os testes reais
de RLS/RPC/concurrency aguardam um banco isolado.

## Flags

| Flag | Resultado |
|---|---|
| `EFETIVAOS_ORCAMENTOS_EXAMES_03` | `COMPLETED_WITH_FINDINGS` |
| `SUPABASE_REPOSITORY` | `PASS` |
| `MIGRATION_HARDENING` | `PASS_STATIC_REVIEW` |
| `RLS_STATIC_REVIEW` | `PASS_WITH_FINDINGS` |
| `RLS_RUNTIME_TESTS` | `NOT_EXECUTED` |
| `SERVER_NUMBERING` | `PASS_STATIC_REVIEW` |
| `REVISION_INTEGRITY` | `PASS_STATIC_REVIEW` |
| `GUC_BYPASS_PROTECTION` | `PASS` |
| `HISTORICAL_SNAPSHOTS` | `PASS_STATIC_REVIEW` |
| `PDF_GENERATION` | `PASS_WITH_FINDINGS` |
| `UNIT_TESTS` | `PASS_MODULE; 51 tests` |
| `TYPECHECK` | `PASS` |
| `BUILD` | `PASS` |
| `LINT_SCOPE` | `PASS; src/features/exam-quotes + src/types/database.ts` |
| `DATABASE_CHANGES` | `NO` |
| `SUPABASE_REMOTE_CHANGES` | `NO` |
| `ORIGINAL_WORKSPACE_CHANGES` | `NO` |
| `GIT_PUSH` | `NO` |
| `DEPLOY_EXECUTED` | `NO` |
| `READY_FOR_ISOLATED_DATABASE_TEST` | `YES` |
| `READY_FOR_PRODUCTION` | `NO` |

## Escopo executado

- Repositório Supabase com mapeamento snake_case/camelCase, filtros, catálogo,
  configurações, revisões, duplicação e exclusão de rascunho.
- Fachada com modos explícitos `supabase`, `local-demo` e `unavailable`; falhas de
  conexão não gravam silenciosamente em `localStorage`.
- Migration sem bypass por GUC, com RPCs SECURITY DEFINER, `search_path` vazio,
  checagem de usuário interno, grants mínimos, numbering transacional, transições,
  snapshots e proteção contra escrita direta.
- Testes unitários de mapeamento, incluindo preços históricos e snapshots.
- Plano SQL em `supabase/tests/exam_quotes_security.sql`, incluindo Admin, Equipe,
  outsider, anônimo, ACL, bypass, estados terminais, delete de draft e roteiro de
  concorrência.
- Comparação documental com a referência Transglobal em
  `artifacts/exam-quotes-03-reference/pdf-comparison-checklist.md`.

## Testes e findings

- `npx vitest run src/features/exam-quotes`: **51/51 passou**.
- `npm run build`: **passou**.
- `npx tsc -b`: **passou**.
- ESLint escopado: **passou**.
- `npm run safety:imports`: **passou**, 0 violações.
- Renderização dos PDFs: **6 amostras, 0 overflow e 0 sobreposição**.
- `npm test`: 953 passaram; 3 falharam em testes preexistentes de autenticação/
  router (`login-page` e dois cenários de `router`), fora do escopo desta etapa.
- `npm audit --omit=dev --audit-level=high`: **falhou por findings produtivos
  preexistentes** em `dompurify` e `react-router`; não foi executado `npm audit fix`.
- Testes SQL reais: **NOT_EXECUTED**. Não há PostgreSQL/Supabase isolado funcional,
  e Docker/instalações não foram adicionados.

## Banco/Supabase

Nenhuma migration foi aplicada e nenhum dado remoto foi criado, alterado ou apagado.
O script SQL é candidato a execução somente em ambiente descartável com rollback.
A política de escrita foi deliberadamente mantida em RPCs; `authenticated` recebe
apenas SELECT nas tabelas de orçamento e EXECUTE nas RPCs oficiais. A policy `TO
public` nas tabelas protegidas existe para permitir que o owner das RPCs atravesse
`FORCE ROW LEVEL SECURITY`; ACLs e `is_internal_user()` continuam sendo as barreiras
para clientes.

## PDF e dados

A referência contém três páginas A4, cliente, CNPJ, data, validade, responsável,
tabela de exames, programas, condições, agenda, dados da clínica, rodapé e página
institucional. O gerador atual cobre esses blocos e mantém o modelo unitário e o
quantitativo. Razão social/CNPJ permanecem sujeitos a aprovação e não foram
inventados. Imagens permanecem em data URLs; nenhum bucket sem uso foi criado.

## Arquivos principais

- `supabase/migrations/20261209000100_create_exam_quotes.sql`
- `supabase/tests/exam_quotes_security.sql`
- `src/features/exam-quotes/repository/supabase-repository.ts`
- `src/features/exam-quotes/repository/index.ts`
- `src/features/exam-quotes/repository/supabase-repository.test.ts`
- `docs/61-efetivaos-orcamentos-exames-03-supabase-readiness.md`

## Git

Branch: `feat/orcamentos-exames-01`. Não houve push. As alterações permanecem locais
para revisão e commit coerente desta etapa.

## Próximo passo recomendado

Executar `supabase/tests/exam_quotes_security.sql` e os cenários de duas sessões em
um banco isolado, revisar os findings de dependências fora deste escopo e somente
então decidir o gate de produção. Não aplicar a migration em produção como atalho.
