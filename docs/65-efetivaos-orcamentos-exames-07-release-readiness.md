# EFETIVAOS-ORCAMENTOS-EXAMES-07 — Release readiness

Data: 2026-12-11  
Branch: `feat/orcamentos-exames-07`  
Base: `c2954ec`  
Projeto HML: `xktbqykxmfuuzepfnjns`  
Projeto produção: `bxviuzluxcijbqqbpyzb`

## ETAPA 07 — STATUS

`COMPLETED_WITH_FINDINGS`

O módulo está pronto para revisão formal, mas **não está autorizado para
produção**. A aprovação administrativa dos preços e a validação HML da migration
corretiva continuam pendentes.

## Escopo executado

- Auditoria e correção mínima das dependências produtivas vulneráveis.
- Revisão do catálogo, migration, RLS, RPCs, triggers, snapshots e integração
  frontend/PDF.
- Proteção explícita contra emissão de proposta com preço de exame não
  homologado.
- Pré-flight somente leitura no projeto produtivo.
- Validação local de TypeScript, build, testes do módulo e limites de import.
- Nenhuma migration foi aplicada; nenhuma alteração de dados, push ou deploy foi
  executado.

## Dependências e segurança

Versões efetivas após a correção:

| Pacote | Caminho | Antes | Depois |
|---|---|---:|---:|
| `dompurify` | `jspdf` | 3.4.17 | 3.5.1 |
| `react-router` | `react-router-dom` | 7.18.2 | 7.18.7 |
| `react-router-dom` | direto | 7.18.2 | 7.18.7 |

`package.json` fixa `react-router-dom` em `^7.18.5` e aplica override de
`dompurify` em `^3.5.0`. Não foi usado `npm audit fix --force`.

Resultado final de `npm audit --omit=dev`: **0 vulnerabilidades** em runtime.
O audit completo ainda reporta 21 vulnerabilidades de dependências de
desenvolvimento/transitivas (1 baixa, 12 moderadas, 5 altas e 3 críticas);
elas não devem ser confundidas com o bundle produtivo e não foram atualizadas
indiscriminadamente.

## Catálogo

Os 14 registros da migration original continuam sendo referências sujeitas a
revisão administrativa. A nova migration deixa `price_approved = false` por
default, registra Admin/data da aprovação, invalida a aprovação quando o preço
muda e impede emissão definitiva sem aprovação.

| Código | Exame | Categoria | Preço referência | Prazo |
|---|---|---|---:|---:|
| EXA-001 | Exame clínico ocupacional - ASO | clínico | R$ 50,00 | 3 dias |
| EXA-002 | Audiometria tonal | audiometria | R$ 50,00 | 3 dias |
| EXA-003 | Acuidade visual | oftalmologia | R$ 60,00 | 3 dias |
| EXA-004 | Avaliação psicossocial | psicossocial | R$ 100,00 | 5 dias |
| EXA-005 | Espirometria | espirometria | R$ 60,00 | 3 dias |
| EXA-006 | Hemograma completo | laboratório | R$ 25,00 | 2 dias |
| EXA-007 | Glicemia de jejum | laboratório | R$ 20,00 | 2 dias |
| EXA-008 | Radiografia de tórax - OIT | imagem | R$ 80,00 | 3 dias |
| EXA-009 | Radiografia de coluna lombossacra | imagem | R$ 80,00 | 3 dias |
| EXA-010 | Eletrocardiograma - ECG | cardiologia | R$ 50,00 | 3 dias |
| EXA-011 | Eletroencefalograma - EEG | neurologia | R$ 100,00 | 5 dias |
| EXA-012 | Triglicerídeos | laboratório | R$ 29,00 | 2 dias |
| EXA-013 | Tipagem sanguínea e fator RH | laboratório | R$ 60,00 | 2 dias |
| EXA-014 | Colesterol total | laboratório | R$ 25,00 | 2 dias |

**Situação:** nenhum preço foi considerado aprovado administrativamente nesta
etapa.

## Banco/Supabase

### Migration original

`supabase/migrations/20261209000100_create_exam_quotes.sql`

- 1.038 linhas; SHA-256:
  `3BB76D5B7AB4B78414CFDACFEFAC8D20D408B80AF753303DC4BE3C133D0F68C0`.
- Não foi editada nesta etapa.
- Continua aplicada somente na HML conforme evidência anterior.

### Migration corretiva preparada

`supabase/migrations/20261211000100_add_exam_catalog_price_approval.sql`

- Adiciona campos de aprovação no catálogo.
- Expõe `approve_exam_catalog_item_price(uuid)` somente para `authenticated`;
  a função exige usuário interno com papel Admin.
- Invalida a aprovação em alteração do preço.
- Trava `issued`/`approved` quando algum item usa preço não homologado.
- Mantém a proteção no banco, além da validação de interface.
- SHA-256 local:
  `96ECC7B89A9E4B1053D2C20DBDAC7BC45CDF6A9C8B6106A20969947A5873947B`.
- **Não aplicada e não validada em HML.** Exige nova homologação isolada,
  incluindo RLS Admin/Equipe e teste de emissão bloqueada.

### Pré-flight produção (somente leitura)

Consulta executada contra `bxviuzluxcijbqqbpyzb`:

- PostgreSQL 17.12.
- `profiles`, `clients` e `auth.users` existem.
- Tabelas `exam_%`: nenhuma.
- Rotinas `%exam_quote%`: nenhuma.
- Registro `20261209000100` em `supabase_migrations.schema_migrations`: não.

Conclusão: produção permanece sem o módulo de exames; não houve mutação.

## Testes

| Validação | Resultado |
|---|---|
| `npx tsc -b --pretty false` | PASS |
| `npm run build` | PASS |
| `npx eslint src/features/exam-quotes src/types/database.ts` | PASS |
| `npx vitest run src/features/exam-quotes scripts/safety` | PASS — 54 testes |
| `npm run test` | 956 aprovados; 3 falhas fora do módulo (router/login) |
| `npm run safety:imports` | PASS — 265 arquivos, 0 violações |
| `npm run test:safety` | 38 aprovados; 4 falhas nos fixtures de quarentena operacional |
| `npm audit --omit=dev` | PASS — 0 vulnerabilidades |

As falhas globais não foram corrigidas nesta etapa por estarem fora do escopo
de Orçamentos de Exames e envolverem regressões/fixtures preexistentes. Elas
devem permanecer visíveis no gate de publicação.

## Arquivos principais alterados

- `package.json`, `package-lock.json`
- `supabase/migrations/20261211000100_add_exam_catalog_price_approval.sql`
- `src/features/exam-quotes/types.ts`
- `src/features/exam-quotes/repository/{index,local-repository,supabase-repository}.ts`
- `src/features/exam-quotes/queries/exam-quote-queries.ts`
- `src/features/exam-quotes/pages/{exam-catalog-page,exam-quote-form}.tsx`
- `src/types/database.ts`
- `docs/04-decision-register.md` — `DEC-084`
- `docs/05-roadmap.md`
- `docs/06-learning-log.md` — `LL-ORC-05`

## Git

- Branch: `feat/orcamentos-exames-07`.
- Workspace principal preservado.
- Nenhum push, deploy ou alteração produtiva.
- Commit local da etapa ainda deve ser criado após a revisão final deste
  relatório.

## Findings

1. **BLOCKER — aprovação administrativa pendente:** os 14 preços são
   referências, não lista comercial aprovada.
2. **BLOCKER — migration corretiva pendente:** a migration nova precisa ser
   aplicada e validada primeiro em HML; a original não deve ser reescrita.
3. **REVIEW — regressão global:** 3 testes globais falham em router/login.
4. **REVIEW — safety:** 4 testes de quarentena operacional falham; não foram
   causados por alterações do módulo identificadas nesta etapa.
5. **REVIEW — lint global:** existem erros fora do módulo; lint escopado passou.
6. **INFO — build:** há avisos de chunks acima de 500 kB, sem falha de build.

## Decisões registradas

- `DEC-084`: preço de exame exige homologação explícita antes da emissão.
- `LL-ORC-05`: seed de catálogo não é aprovação comercial.

## Próximo passo recomendado

1. Revisar e aprovar o diff local.
2. Autorizar explicitamente nova homologação HML da migration corretiva.
3. Executar em HML, somente após autorização, testes de migration, RLS com
   Admin/Equipe, aprovação, alteração de preço e emissão bloqueada.
4. Obter aprovação administrativa dos 14 itens.
5. Reavaliar as falhas globais de router/login e safety antes do gate final.
6. Somente depois decidir sobre produção, com plano de reversão e autorização
   explícita. Não aplicar migration, fazer push ou deploy automaticamente.
