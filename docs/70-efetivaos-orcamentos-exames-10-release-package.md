# EFETIVAOS-ORCAMENTOS-EXAMES-10 - Release package / pré-autorização produtiva

Data: 2026-12-11  
Worktree de release: `C:\Users\1cori\AppData\Local\Temp\opencode\efetivaos-orcamentos-exames-07`  
Branch: `feat/orcamentos-exames-07`  
HEAD local auditado: `b87dde7d0898418ba0c0594b3ff8c50a8eb337e3`  
Base remota: `origin/main` = `4b61d82727cbbcec91876f46513bd9c5b6861ecd` (`recovery/efetivaos-contratos-pdf-10`)

## Flags

```text
EFETIVAOS_ORCAMENTOS_EXAMES_10 = PASS_WITH_REVIEW
REMOTE_BASE = origin/main@4b61d82727cbbcec91876f46513bd9c5b6861ecd
LOCAL_RELEASE_HEAD = feat/orcamentos-exames-07@b87dde7d0898418ba0c0594b3ff8c50a8eb337e3
RELEASE_TREE = DIRTY_NON_RELEASE_ARTIFACTS_ONLY (D artifacts/exam-quotes-letterhead/render-report.json; ?? artifacts/exam-quotes-letterhead-fix.zip; ?? artifacts/exam-quotes-letterhead.zip)

MIGRATION_SHA256 = 3BB76D5B7AB4B78414CFDACFEFAC8D20D408B80AF753303DC4BE3C133D0F68C0
MIGRATION_HML_MATCH = YES
PRODUCTION_PREFLIGHT = PASS_READ_ONLY
NEGOTIATED_PRICES = PASS
SUPABASE_REPOSITORY = PASS
SERVER_NUMBERING = PASS
HISTORICAL_SNAPSHOTS = PASS
OFFICIAL_LETTERHEAD = PASS
MULTIPAGE_RENDERING = PASS
PDF_VISUAL_APPROVAL = PASS_USER_CONFIRMED
DEPENDENCY_AUDIT = PASS (npm audit --omit=dev: 0 vulnerabilities)
RUNTIME_VULNERABILITIES = NONE_FOUND
UNIT_TESTS = PASS (55/55, vitest src/features/exam-quotes)
TYPECHECK = PASS (tsc -b --pretty false)
BUILD = PASS (npm run build)
LINT_SCOPE = PASS (eslint exam-quotes + app-shell + router + database.ts + letterhead scripts)
IMPORT_BOUNDARIES = PASS (safety:imports 266 files, 0 violations)
PRODUCTION_DATABASE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO

READY_FOR_PRODUCTION_AUTHORIZATION = YES_WITH_REVIEW_GATE
```

`YES_WITH_REVIEW_GATE`: pacote técnico/documental pronto para decisão formal de autorização. Não há autorização automática para migration, push ou deploy neste documento.

## 1) Contexto obrigatório / documentação

Lidos conforme `docs/AGENTS.md`: `docs/AGENTS.md`, `docs/00-LEIA-PRIMEIRO.md`, `docs/09-handoff-sprint-00.md`, `docs/03-handoff-v0.3.md`, `docs/04-decision-register.md` (DEC-080/081/082/083/084 superseded/085/086 aplicáveis), `docs/05-roadmap.md`. Referências do módulo lidas: `docs/60-*`, `docs/61-*`, `docs/62-*`, `docs/63-*`, `docs/64-*`, `docs/65-*`, `docs/66-*`, `docs/67-*`, `docs/68-*`, `docs/69-*`.

Presença de documentos citados pelo AGENTS: `docs/01-especificacao-mvp-v0.2.docx` = SIM; `docs/02-projeto-tecnico-v0.3.docx` = SIM; `docs/06-learning-log.md` = SIM; `docs/07-sprint-checklist.md` = SIM; `docs/08-handoff-template.md` = SIM. Não foram reabertas decisões fechadas do Motor de Preços/Financeiro/CRM.

## 2) Worktrees, branches e integridade

`git worktree list --porcelain` (auditado):
- `D:/PWA PROJETOS/efetivaos` (`main`, `c999bae`, atrás de `origin/main` 14 commits) — **workspace original, não modificado**.
- `C:/Users/1cori/AppData/Local/Temp/opencode/efetivaos-orcamentos-exames-07` (`feat/orcamentos-exames-07`, `b87dde7`) — worktree desta consolidação.
- `D:/PWA PROJETOS/efetivaos-orcamentos-exames` (`feat/orcamentos-exames-01`, `b6694e7`) — etapa anterior.
- `C:/Users/1cori/AppData/Local/Temp/opencode/efetivaos-orcamentos-exames-06` (`feat/orcamentos-exames-06`, `c2954ec`).
- Outros worktrees não relacionados ao módulo (cc20/21/22/24/cleanup/pdf/recovery) presentes no host.

Sem evidência de escrita no workspace original. Nenhum comando de reset/checkout destrutivo executado.

## 3) Comparação com origin/main e inventário do pacote

- `merge-base(feat/orcamentos-exames-07, origin/main) = 4b61d827...` (branch está à frente; sem divergência por rebase no diff base).
- `git log origin/main..HEAD`: 20 commits locais do módulo (de `f323236` a `b87dde7`).

Commits-chave confirmados no pacote:
- `f323236` feat: add exam quote domain, repository and catalog seed.
- `993139a` feat: add exam quote editor, catalog UI and branded A4 PDF.
- `03585e7` feat: prepare exam quotes database migration.
- `1089d94` / `72e9da1` / `cdb807d` docs+fix: persistência demo explícita, guards, alinhamento numeração.
- `330bd0e` / `6d25806` homologação etapa 02.
- `a90acfb` feat: harden exam quote Supabase persistence (repo Supabase + mapping + security SQL).
- `6ec0c05` / `e6dc857` / `5e58370` / `b6694e7` security readiness / HML validation support.
- `c2954ec` fix: reconcile uncertain revision writes (concorrência/revisão).
- `0998d46` (superado por política posterior) + `e62960e` fix: allow negotiated quote prices (**política comercial definitiva**).
- `5965d7a` / `0b025fe` demo release/passwordless local-demo.
- `2b6da86` feat: apply official Efetiva letterhead.
- `b87dde7` fix: render multipage letterhead content visibly.

Inventário funcional (presente no diff contra origin/main):
- Módulo `src/features/exam-quotes/` (tipos, cálculo/format/schema/money/numbering, repositório local-demo, repositório Supabase, facade com modos explícitos, páginas lista/editor/preview/histórico/catálogo/configurações, componentes, PDF, testes).
- Rota `/comercial/orcamentos-exames` e sub-rotas lazy em `src/app/router.tsx`.
- Entrada de navegação "Orçamentos de Exames" em `src/app/app-shell.tsx`.
- Migration: `supabase/migrations/20261209000100_create_exam_quotes.sql`.
- Tipos DB atualizados: `src/types/database.ts`.
- Asset timbrado: `assets/exam-quotes/letterhead/efetiva-timbre-a4-original.jpg` (também copiado para build como `dist/assets/efetiva-timbre-a4-original-B4en_3ty.jpg`).
- Scripts de evidência PDF: `scripts/generate-exam-quote-letterhead-samples.ts`, `scripts/render-exam-quote-letterhead-samples.ts`.
- Docs/evidências: 61-69 + updates em `docs/04-decision-register.md`, `docs/05-roadmap.md`, `docs/06-learning-log.md`.
- Dependências do pacote (já no lock): `jspdf`, `jspdf-autotable` e override `dompurify ^3.5.0`; `react-router-dom@7.18.7`.

Sem inclusão de Financeiro/EfetivaConnect/migrations históricas fora do escopo.

## 4) Política comercial e migration

Política comercial definitiva (DEC-085, código/migration confirmados):
- Catálogo = preço-base editável (`exam_catalog_items.unit_price_cents`), sem campo/RPC de aprovação administrativa por preço.
- Orçamento copia preço-base por item (`exam_quote_items.unit_price_cents`) e permite edição por orçamento; descontos/quantidades/condições por proposta.
- `NEGOTIATED_PRICES = PASS` (form permite editar valor unitário/quantidade/desconto; repo mapeia `unitPriceCents`/`discountCents`; migration persiste esses campos e snapshots).
- `ADMIN_PRICE_APPROVAL_REQUIRED = NO` no pacote atual. Não há `price_approved`/`approve_exam_catalog_item_price` no código nem na migration.
- Emissão/revisão/numeração autoritativa via RPC `submit_exam_quote` (SECURITY DEFINER, `search_path=''`, checagem `is_internal_user()`); revisão exige motivo em proposta emitida (`DEC-083` tratamento de timeout/conflito no cliente).
- `HISTORICAL_SNAPSHOTS = PASS`: revisão grava snapshot antes de substituir (trigger/RPC/transação conforme migration) e itens/programas preservam valores do orçamento.
- Imutabilidade: escrita direta bloqueada por RLS/guards; transições válidas controladas; delete físico só draft por RPC.

Migration `supabase/migrations/20261209000100_create_exam_quotes.sql`:
- SHA-256 local recalculado: `3BB76D5B7AB4B78414CFDACFEFAC8D20D408B80AF753303DC4BE3C133D0F68C0`.
- `MIGRATION_HML_MATCH = YES` (igual ao hash HML registrado na etapa 07/solicitação).
- Inventário estático: enums, tabelas (`exam_catalog_items`, `exam_quote_settings`, `exam_quote_images`, `exam_quotes`, `exam_quote_items`, `exam_quote_programs`, `exam_quote_revisions`, `exam_quote_number_counters`), constraints/FKs/índices, triggers de audit/guards, RLS + FORCE RLS, RPCs `submit_exam_quote`, `duplicate_exam_quote`, `delete_exam_quote_draft`, grants mínimos (EXECUTE só authenticated nas RPCs oficiais; sem escrita direta cliente). Sem GUC de bypass.
- Migration corretiva descartada de aprovação obrigatória **não** integra o pacote.

## 5) Pré-flight produtivo (somente leitura)

Alvo produção confirmado por inventário Supabase CLI: `bxviuzluxcijbqqbpyzb` (`efetivaos`, ACTIVE_HEALTHY, sa-east-1). HML: `xktbqykxmfuuzepfnjns`.

Consultas read-only executadas via `supabase db query --linked` (projeto linkado = produção):
- `supabase_migrations.schema_migrations` não contém `20261209000100` => migration NÃO aplicada em produção.
- Tabelas `exam_*` do pacote: nenhuma encontrada.
- RPCs do pacote (`submit_exam_quote/duplicate_exam_quote/delete_exam_quote_draft/exam_quote_snapshot`): nenhuma encontrada.
- Dependências base presentes: `is_admin`, `is_internal_user`, `set_audit_fields` existem (SECURITY DEFINER/INVOKER conforme esperado).
- Extensões comuns presentes: `pgcrypto`, `uuid-ossp`.
- Não houve SQL mutante, DDL, apply, reset, seed, alteração de dados ou config.

Risco identificado: aplicar migration criará objetos novos `exam_*`; impacto esperado isolado ao módulo (sem alteração de tabelas Financeiro/CRM/pricing). Dependências pré-existentes ok. Sem conflito de nome detectado.

## 6) Segurança/dependências

- `npm audit --omit=dev --json`: 0 vulnerabilidades (info/low/moderate/high/critical = 0). `RUNTIME_VULNERABILITIES=NONE_FOUND`.
- Versões efetivas: `dompurify@3.5.1` (override, via jspdf), `react-router@7.18.7`, `react-router-dom@7.18.7`.
- `node scripts/safety/check-import-boundaries.mjs`: PASS (266 arquivos, 0 violações).
- `node scripts/safety/check-provisioning.mjs`: falha esperada por guardrail (`PROJECT_REF_REQUIRED`), sem `--linked`/alvo explícito; não executado contra projeto.

## 7) Testes/validações de release

Executados no worktree:
- `npx vitest run src/features/exam-quotes --reporter=verbose`: **55/55 PASS** (9 arquivos).
- `npx tsc -b --pretty false`: PASS.
- `npm run build`: PASS (Vite build concluído; warning pré-existente de chunk grande/Vite dynamic import não bloqueante).
- `npx eslint src/features/exam-quotes src/app/app-shell.tsx src/app/router.tsx src/types/database.ts scripts/generate-exam-quote-letterhead-samples.ts scripts/render-exam-quote-letterhead-samples.ts`: PASS.
- `npm run safety:imports`: PASS.

PDF/timbrado (sem alterar gerador):
- Amostra multipágina gerada localmente por `vite-node` usando `generateExamQuotePdf` + `official_letterhead` + dados longos (58 itens): `4 páginas`, arquivo `ORCAMENTO-EXAMES-ORC-LONGO-2026-0001-CLINICA-EXEMPLO-GAMA.pdf` (275829 bytes) gerado em `artifacts/_tmp-release-check/` e removido após verificação.
- Evidência visual existente/regenerada na etapa TIMBRADO-02: `artifacts/exam-quotes-letterhead/render-compare-report.json` => `pass:true`, `pymupdfVisiblePages:10/10`, `pymupdfVisuallyMissingPages:0`, `textExtractablePagesPymupdf:10/10`; proposta extensa 4 páginas com texto visível em todas as páginas PyMuPDF.
- Asset de timbrado no bundle: `dist/assets/efetiva-timbre-a4-original-B4en_3ty.jpg` (262305 bytes) presente.
- `PDF_VISUAL_APPROVAL = PASS_USER_CONFIRMED` (confirmação do proprietário registrada na solicitação).

Observação de cobertura: não reexecutei suite completa do monorepo nesta consolidação (escopo orientado a release do módulo + safety). A etapa 07 registrou 3 falhas preexistentes fora do escopo em suite completa anterior; nenhuma correção fora do escopo foi feita.

## 8) Ordem de implantação recomendada (sem executar)

1. **Gate formal**: revisão humana do diff `origin/main..feat/orcamentos-exames-07`, deste relatório e dos artefatos PDF (`artifacts/exam-quotes-letterhead/`).
2. **Freeze**: confirmar janela, responsável e backup/snapshot lógico externo antes de qualquer DDL em produção.
3. **Pré-checagem read-only imediata pré-migração**: confirmar novamente ref `bxviuzluxcijbqqbpyzb`, ausência de `20261209000100` em `supabase_migrations.schema_migrations` e ausência de objetos `exam_*`.
4. **Aplicar migration** somente após autorização explícita: `supabase/migrations/20261209000100_create_exam_quotes.sql` (hash conferido). Registrar horário/ator.
5. **Pós-migration read-only**: validar presença de tabelas/RPCs/policies/constraints e grants esperados; smoke SQL controlado apenas com dados sintéticos se autorizado.
6. **Publicação app**: somente após migration validada. Build/deploy pelo fluxo normal autorizado (sem atalho).
7. **Smoke funcional** (usuário interno autorizado): lista, criar rascunho, editar preço negociado, emitir, revisar com motivo, duplicar, PDF download/preview, histórico/snapshots, catálogo não alterado por negociação.
8. **Monitoramento**: erros RPC/RLS, timeouts de revisão (`DEC-083`), numeração/concorrência.

## 9) Plano de recuperação (sem rollback destrutivo automático)

- **Não executar rollback destrutivo automático** (sem drop cascade, sem reset, sem apagar dados).
- Se falha antes da migration: interromper; nenhum objeto criado.
- Se falha durante/após migration mas antes do deploy: manter schema/dados, não republicar frontend; coletar evidência (erro SQL, migration version, objetos criados), corrigir por migration corretiva forward-only em gate separado.
- Se falha após deploy: rollback de aplicação (versão anterior do frontend) por meio autorizado; preservar DB e dados comerciais/snapshots. Não remover tabelas `exam_*` automaticamente.
- Em qualquer incidente de timeout/revisão: reconciliar estado por leitura (`exam_quotes`/`exam_quote_revisions`) antes de repetir mutação.
- Preservar backups/evidências e registrar decisão no Decision Register.

## 10) Limites e achados

- Worktree não limpo contém apenas artefatos não-release (`artifacts/exam-quotes-letterhead/render-report.json` deletado localmente, zips não rastreados). Não removidos/committados.
- `READY_FOR_PRODUCTION_AUTHORIZATION=YES_WITH_REVIEW_GATE` não é autorização de execução.
- PDF.js raster no Node pode omitir glifos Helvetica (já conhecido na etapa 69); PyMuPDF confirma visibilidade.
- Suite completa do monorepo não reexecutada nesta consolidação; testes de módulo + typecheck + build + lint escopo + boundaries passaram.

```text
EFETIVAOS_ORCAMENTOS_EXAMES_10 = PASS_WITH_REVIEW
READY_FOR_PRODUCTION_AUTHORIZATION = YES_WITH_REVIEW_GATE
PRODUCTION_DATABASE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO
```
