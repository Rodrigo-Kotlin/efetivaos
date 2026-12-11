# EFETIVAOS-ORCAMENTOS-EXAMES-06 — Tratamento dos achados HML

Data: 2026-12-11
Branch: `feat/orcamentos-exames-06`
Base funcional: `b6694e7`
Projeto HML: `xktbqykxmfuuzepfnjns`
Projeto produção: `bxviuzluxcijbqqbpyzb`

## Resultado

```text
EFETIVAOS_ORCAMENTOS_EXAMES_06 = PASS_WITH_REVIEW

REVISION_CONCURRENCY = REVIEW
HTTP_TIMEOUT_HANDLING = REVIEW
DUPLICATE_REVISION_PROTECTION = PASS
SNAPSHOT_INTEGRITY = PASS
HISTORICAL_HTTP_400 = CLASSIFIED

MIGRATION_CORRECTION_REQUIRED = NO
NEW_MIGRATION_APPLIED_HML = NO

TYPECHECK = PASS
BUILD = PASS
TESTS = 18 dirigidos aprovados/executados

PRODUCTION_DATABASE_CHANGES = NO
PRODUCTION_DATA_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO

READY_FOR_PRODUCTION_REVIEW = YES
```

`READY_FOR_PRODUCTION_REVIEW = YES` significa pronto para revisão formal de
produção, não autorização para aplicar migration, alterar dados ou publicar.
O comportamento de timeout HTTP permanece um item de observação operacional,
por isso o resultado não é `PASS`.

## 1. Base e isolamento

- O workspace original `D:\PWA PROJETOS\efetivaos-orcamentos-exames` não foi
  modificado.
- A etapa foi executada no worktree temporário:
  `C:\Users\1cori\AppData\Local\Temp\opencode\efetivaos-orcamentos-exames-06`.
- Branch: `feat/orcamentos-exames-06`.
- Base: `b6694e7` (`test(exam-quotes): validate HML security migration`).
- `origin/main`: `4b61d82727cbbcec91876f46513bd9c5b6861ecd`.
- Produção não foi acessada para SQL, mutação, migration ou deploy.
- Nenhum teste mutante novo foi executado na HML nesta etapa: a autorização
  explícita registrada cobria a homologação da etapa 05, e não foi presumida
  como autorização para novas mutações da etapa 06.

## 2. Concorrência de revisões

### Contrato transacional

A RPC `public.submit_exam_quote` da migration
`20261209000100_create_exam_quotes.sql`:

1. trava a proposta com `SELECT ... FOR UPDATE`;
2. compara `p_expected_version` com a versão efetiva;
3. retorna `40001` quando a intenção está obsoleta;
4. cria o snapshot antes de substituir o conteúdo;
5. incrementa a versão somente quando uma proposta emitida sofre alteração;
6. mantém `UNIQUE (quote_id, version)` no histórico.

Portanto, o bloqueio observado é de linha PostgreSQL. A camada HTTP pode
aguardar o término do bloqueio e expirar antes de devolver o SQLSTATE ao
cliente.

### Evidência da etapa 05

- Uma sessão venceu e a outra recebeu `upstream request timeout`.
- A proposta vencedora foi efetivamente atualizada.
- A execução sequencial do caso stale retornou `40001`.
- A numeração concorrente foi aprovada com números distintos.
- O snapshot anterior foi preservado e validado pelo preço histórico.

O timeout não foi interpretado como rollback nem como ausência de gravação.
Sem nova autorização para mutação HML, não foi repetida a corrida remota nesta
etapa.

## 3. Tratamento seguro implementado

### Repositório

`src/features/exam-quotes/repository/supabase-repository.ts` agora classifica:

- `40001` como conflito otimista;
- `upstream request timeout`, falhas de transporte equivalentes e timeout
  como resultado indeterminado;
- validação, permissão e demais erros como falhas normais.

O SQLSTATE é preservado no erro de domínio quando disponível. Nenhuma chamada
de mutation recebeu retry automático.

### Editor

`src/features/exam-quotes/pages/exam-quote-editor-page.tsx` agora:

- não repete automaticamente uma operação não idempotente;
- em timeout de uma proposta existente, recarrega proposta e histórico;
- informa que o servidor pode ter concluído a operação;
- em conflito `40001`, recarrega o estado e informa que os dados devem ser
  revisados antes de uma nova tentativa;
- não trata timeout como confirmação silenciosa de sucesso;
- mantém o estado recarregado como fonte de verdade.

Isso evita duplicação de revisão e preserva a decisão de nova tentativa com o
usuário, já baseada na versão atual.

### Limitação residual

Se o timeout ocorrer na criação de uma proposta nova, ainda não existe um
`quoteId` conhecido para reconciliação individual. O erro é comunicado sem
repetição automática. Uma chave de idempotência poderia resolver esse caso, mas
exigiria nova coluna/RPC/migration e não foi introduzida sem decisão adicional.

## 4. Integridade e proteção contra duplicação

`DUPLICATE_REVISION_PROTECTION = PASS` porque a proteção é composta por:

- lock de linha durante a RPC;
- comparação de `expected_version`;
- erro `40001` para versão stale;
- snapshot criado uma única vez dentro da transação vencedora;
- constraint única `(quote_id, version)`;
- ausência de retry automático no frontend.

`SNAPSHOT_INTEGRITY = PASS` com base na validação remota da etapa 05:

- snapshot anterior preservou o preço original;
- histórico não foi atualizado ou excluído pelo frontend;
- proposta aprovada/cancelada permaneceu imutável;
- nenhuma migration nova alterou o schema ou dados históricos.

## 5. Os dois HTTP 400 históricos

Os registros do smoke test da etapa 05 foram correlacionados com o código
executado no carregamento da rota `/`:

| Endpoint | Módulo | Causa | Impacto |
|---|---|---|---|
| `GET /rest/v1/quotations?select=...` | Motor de Preços histórico / `useQuotations` | A HML parcial não contém o conjunto histórico de migrations de `quotations`, `suppliers` e relações usadas pelo select | Não afeta `/comercial/orcamentos-exames`; afeta apenas métricas/visões do Motor de Preços na Home |
| `GET /rest/v1/client_list_v?select=...&status=eq.active` | CRM / `useClientLists` | A view `client_list_v` e suas dependências não estão disponíveis no recorte parcial da HML | Não afeta a RPC nem a tabela de Orçamentos; afeta somente a métrica de clientes e opções de cliente fora do módulo |

O `HomePage` dispara essas duas consultas independentemente da rota de
Orçamentos. A rota `/comercial/orcamentos-exames` carregou o estado vazio do
Supabase e não entrou em modo demonstração na etapa 05.

`HISTORICAL_HTTP_400 = CLASSIFIED`.

Não foram alterados Financeiro, CRM, autenticação, migrations históricas ou
fallbacks para mascarar a ausência desses objetos. Em um ambiente produtivo
com o histórico completo, esses endpoints são dependências já existentes do
shell; o achado não representa regressão introduzida pelo módulo de exames.

## 6. Segurança

Sem alteração de banco nesta etapa:

- RLS e grants da migration permanecem os validados na etapa 05;
- RPCs continuam sendo o caminho de escrita;
- numeração continua autoritativa no servidor;
- não foi criado bypass por GUC;
- nenhuma conexão com o projeto produtivo foi usada;
- nenhum dado real foi usado.

## 7. Validação local

Executado no worktree isolado:

```text
npx vitest run \
  src/features/exam-quotes/repository/error-handling.test.ts \
  src/features/exam-quotes/repository/supabase-repository.test.ts \
  src/features/exam-quotes/repository/local-repository.test.ts
18 testes aprovados em 3 arquivos

npx tsc -b --pretty false
PASS

npx eslint src/features/exam-quotes
PASS

npm run build
PASS
```

Os testes remotos de concorrência, RLS e snapshots não foram repetidos porque
já passaram na etapa 05 e a autorização para novas mutações HML não foi
reassumida.

## 8. Git e publicação

Alterações deste worktree:

- classificação de erros de concorrência/timeout;
- reconciliação segura no editor;
- teste unitário de classificação;
- decisão `DEC-083`;
- aprendizado `LL-ORC-04`;
- este relatório.

```text
PRODUCTION_DATABASE_CHANGES = NO
PRODUCTION_DATA_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO
```

## 9. Próximo passo recomendado

1. revisão formal do diff e deste relatório;
2. se desejado, autorizar explicitamente uma nova corrida sintética somente na
   HML para medir o tempo de espera do lock, o status final e a resposta HTTP;
3. decidir se a equipe quer uma migration futura de idempotência para criação
   após timeout;
4. somente depois avaliar o gate separado de produção.
