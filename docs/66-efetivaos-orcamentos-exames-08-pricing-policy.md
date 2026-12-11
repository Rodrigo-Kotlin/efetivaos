# EFETIVAOS-ORCAMENTOS-EXAMES-08 — Política de preços comerciais

Data: 2026-12-11  
Branch: `feat/orcamentos-exames-07`  
Commit auditado: `0998d46`  
Projeto HML: `xktbqykxmfuuzepfnjns`  
Projeto produção: `bxviuzluxcijbqqbpyzb`

## Resultado

```text
EFETIVAOS_ORCAMENTOS_EXAMES_08 = PASS_WITH_REVIEW

NEGOTIATED_PRICES = ENABLED
ADMIN_PRICE_APPROVAL_REQUIRED = NO
BASE_CATALOG_PRESERVED = YES
HISTORICAL_SNAPSHOTS = PASS
COMMERCIAL_PERMISSIONS = PASS
UNNECESSARY_MIGRATION_REMOVED = YES

TYPECHECK = PASS
BUILD = PASS
PRODUCTION_DATABASE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
```

`PASS_WITH_REVIEW` registra que a correção foi validada localmente, mas não
autoriza migration, publicação ou alteração remota.

## Correção aplicada

O commit `0998d46` introduziu a exigência de `price_approved` no catálogo, a
RPC `approve_exam_catalog_item_price`, triggers de bloqueio e uma validação de
frontend antes da emissão. Essa política foi removida seletivamente.

Removidos:

- campos e tipos `priceApproved`;
- RPC, hook e interface de homologação;
- bloqueio de emissão no formulário;
- triggers e grants da migration
  `20261211000100_add_exam_catalog_price_approval.sql`;
- migration corretiva inteira, que nunca foi aplicada.

Preservados:

- DOMPurify `3.5.1`;
- React Router/DOM `7.18.7`;
- demais mudanças de segurança da etapa 07;
- RLS, ACL e RPCs da migration original;
- numeração autoritativa;
- controle de versão e `expected_version`;
- snapshots e histórico de revisões;
- tratamento de timeout/conflito sem retry automático.

## Regra comercial validada

Ao selecionar um item do catálogo, o formulário copia
`unitPriceCents` para o item do orçamento. Depois disso, o preço do item é
independente do catálogo e pode ser alterado pelo usuário interno autorizado.
Descontos, quantidades, acréscimos e condições permanecem no payload do
orçamento.

Consequentemente:

1. o catálogo continua sendo referência de preço-base;
2. uma proposta pode negociar preço diferente para cada cliente;
3. alterar o preço da proposta não altera o catálogo;
4. o preço negociado é persistido no item e no PDF;
5. uma revisão de proposta emitida cria snapshot do preço anterior;
6. a numeração e a versão continuam sob responsabilidade do servidor;
7. os modos `unit_table` (A) e `quantitative` (B) usam o mesmo item negociável.

## Banco e permissões

A migration original continua sendo a única migration necessária para o módulo:
`20261209000100_create_exam_quotes.sql`.

O caminho de escrita de propostas continua sendo exclusivamente
`public.submit_exam_quote(...)`, uma RPC `SECURITY DEFINER` que:

- exige `public.is_internal_user()`;
- valida o payload;
- exige `expected_version` quando fornecido;
- bloqueia transições inválidas;
- registra snapshot antes da revisão de proposta emitida;
- incrementa versão no servidor;
- preserva a numeração autoritativa.

As tabelas de orçamento têm `REVOKE ALL` para `anon`/`authenticated` e concedem
somente leitura direta ao usuário autenticado. Edição direta de proposta
emitida fora da RPC permanece bloqueada por ACL, RLS e triggers.

O catálogo-base continua editável somente conforme a policy existente de usuário
interno. A interface não é usada como mecanismo único de segurança; usuários
anônimos ou sem autorização interna não recebem acesso de escrita no banco.

Nenhuma migration foi aplicada em HML ou produção nesta etapa.

## Testes funcionais

| Cenário | Evidência |
|---|---|
| Preço-base aplicado inicialmente | fluxo `handleAddCatalogItem` copia o preço do catálogo |
| Preço alterado no orçamento | teste de preço negociado no repositório local |
| Emissão sem aprovação adicional | emissão `issued` com preço negociado passou |
| Preços por cliente | teste revisa cliente e preço sem alterar o catálogo |
| Catálogo preservado | preço-base permanece após negociação |
| Snapshot histórico | revisão preserva preço/desconto anteriores |
| Revisão de emitido | `revisionReason`, versão e histórico preservados |
| Descontos e quantidades | schema/cálculos/repositório cobrem ambos |
| Modo A e B | testes de cálculo/PDF e tipos de pricing mode |
| Bloqueio sem autorização | RPC/RLS/ACL da migration original; sem escrita direta |
| Edição direta de emitido | guardas de status e RPC impedem retorno a draft/mutação fora do fluxo |

## Validações executadas

```text
npx vitest run src/features/exam-quotes
PASS — 55 testes, incluindo preço negociado e snapshots

npx tsc -b --pretty false
PASS

npm run build
PASS

npx eslint src/features/exam-quotes src/types/database.ts
PASS

npm run safety:imports
PASS — 0 violações
```

As falhas globais históricas de router/login, lint legado e fixtures de safety
permanecem fora do escopo e continuam registradas no relatório 65.

## Arquivos principais

- `src/features/exam-quotes/pages/exam-quote-form.tsx`
- `src/features/exam-quotes/repository/local-repository.test.ts`
- `src/features/exam-quotes/repository/local-repository.ts`
- `src/features/exam-quotes/repository/supabase-repository.ts`
- `supabase/migrations/20261209000100_create_exam_quotes.sql`
- `package.json` e `package-lock.json`
- `docs/04-decision-register.md` — `DEC-085`
- `docs/05-roadmap.md`
- `docs/06-learning-log.md`

## Próximo passo

Revisão formal deste diff e, somente com autorização separada, eventual
homologação da migration original em ambiente controlado. Não aplicar
migrations, alterar Supabase, fazer push ou publicar automaticamente.
