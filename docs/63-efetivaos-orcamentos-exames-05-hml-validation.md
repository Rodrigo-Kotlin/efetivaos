# EFETIVAOS-ORCAMENTOS-EXAMES-05 — Homologação HML

Data: 2026-12-11  
Worktree: `D:\PWA PROJETOS\efetivaos-orcamentos-exames`  
Branch: `feat/orcamentos-exames-01`  
Migration: `20261209000100_create_exam_quotes.sql`

## Resultado

```text
EFETIVAOS_ORCAMENTOS_EXAMES_05 = PASS_WITH_REVIEW

TARGET_PROJECT = xktbqykxmfuuzepfnjns
PRODUCTION_PRESERVED = YES
HML_PREFLIGHT = PASS
MIGRATION_APPLIED = YES
RLS_RUNTIME = PASS
RPC_SECURITY = PASS
CONCURRENT_NUMBERING = PASS
SNAPSHOT_INTEGRITY = PASS
FRONTEND_HML = PASS
TEST_DATA_SYNTHETIC = YES

PRODUCTION_DATABASE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO

READY_FOR_PRODUCTION_REVIEW = NO
```

O status `PASS_WITH_REVIEW` permanece por dois findings de integração:

1. a corrida de revisão pela API HTTP produziu um sucesso e um
   `upstream request timeout`, em vez de um `40001` explícito para a sessão
   perdedora; o conflito sequencial direto no PostgreSQL foi validado pelo
   teste SQL;
2. o shell frontend HML exibiu dois HTTP 400 de consultas de módulos
   históricos que não estão aplicados nesse projeto parcial. A rota de
   Orçamentos de Exames carregou corretamente e não entrou em modo demo.

Nenhum desses findings alterou a produção. A migration e os testes foram
executados exclusivamente na HML autorizada.

## 1. Pré-flight

### Projetos

```text
PRODUÇÃO
ref:    bxviuzluxcijbqqbpyzb
nome:   efetivaos
status: ACTIVE_HEALTHY
host:   db.bxviuzluxcijbqqbpyzb.supabase.co

HML
ref:    xktbqykxmfuuzepfnjns
nome:   efetivaos-homologacao
status: ACTIVE_HEALTHY
host:   db.xktbqykxmfuuzepfnjns.supabase.co
```

Os hosts e refs são distintos. A autorização recebida foi limitada à HML e
não houve comando direcionado ao ref produtivo.

Antes da aplicação:

- `profiles` e `clients` estavam presentes;
- `exam_quotes`, `exam_catalog_items`, `exam_quote_settings` e
  `exam_quote_revisions` não estavam no schema cache;
- a migration alvo não constava como remota;
- havia migrations históricas locais pendentes na HML.

Para evitar aplicação acidental dessas migrations, foi criado um diretório
temporário contendo somente a migration alvo e as dez migrations já registradas
remotamente. O `db push --dry-run` listou exclusivamente:

```text
20261209000100_create_exam_quotes.sql
```

Não foi usado `--include-all`, não houve reset e migrations históricas não
foram reaplicadas.

## 2. Aplicação controlada

A aplicação foi executada com:

```text
supabase db push --linked --yes
```

no diretório temporário vinculado explicitamente a
`xktbqykxmfuuzepfnjns`.

Resultado:

```text
Applying migration 20261209000100_create_exam_quotes.sql...
Finished supabase db push.
```

Após a aplicação, `supabase migration list --linked` confirmou:

```text
local:  20261209000100
remote: 20261209000100
```

As tabelas do módulo passaram a existir, mas continuaram negadas ao anônimo
com `401/42501`, confirmando que a presença do objeto não abriu leitura pública.

## 3. Testes SQL de segurança

Foram criados temporariamente no Auth três usuários sintéticos:

- Admin com profile `role = admin`;
- Equipe com profile `role = equipe`;
- outsider autenticado sem profile.

O script executado foi `supabase/tests/exam_quotes_security.sql`, em transação
com rollback. O endpoint SQL não interpreta comandos meta do `psql`; para esta
execução foi usada uma cópia temporária com apenas os IDs substituídos e os
comandos `\if/\echo/\quit` removidos. Os asserts SQL e o `ROLLBACK` foram
preservados.

Os resultados efetivos confirmaram:

- anônimo sem leitura e sem EXECUTE;
- outsider com zero linhas por RLS e RPC de criação negada;
- Admin e Equipe criando rascunhos;
- numeração autoritativa, única e sequencial;
- escrita direta no cabeçalho, filhos e revisões negada;
- emissão;
- revisão sem motivo negada;
- revisão com motivo e snapshot do preço anterior;
- conflito de versão no PostgreSQL;
- aprovação, cancelamento e imutabilidade;
- duplicação com novo rascunho e novo número;
- exclusão física somente de draft;
- Equipe sem alteração de settings por RLS;
- catálogo protegido contra outsider;
- ausência de bypass por helpers/GUC.

O arquivo versionado de testes foi corrigido para refletir o comportamento real
de RLS: consultas filtradas podem retornar zero linhas sem exceção. Também foi
qualificada a coluna `q.number` na asserção de imutabilidade e substituída a
expectativa incorreta de exceção no update de settings da Equipe.

## 4. Concorrência

### Numeração

Duas chamadas autenticadas simultâneas, Admin e Equipe, criaram dois rascunhos
com números distintos:

```text
ORC-EX-2026-0008
ORC-EX-2026-0009
```

`CONCURRENT_NUMBERING = PASS`.

### Revisão

Na corrida HTTP contra a mesma proposta emitida, uma sessão venceu e atualizou
a versão; a outra recebeu `upstream request timeout`. A execução SQL direta do
caso stale, no mesmo banco, retornou `40001` como esperado. O timeout no
caminho HTTP requer investigação antes da aprovação de produção e não foi
mascarado como sucesso.

## 5. Frontend HML

Com um Admin sintético e variáveis públicas apontando para a HML:

- login real via Supabase Auth: **PASS**;
- app shell protegido: **PASS**;
- rota `/comercial/orcamentos-exames`: **PASS**;
- lista vazia carregada do Supabase: **PASS**;
- modo demonstração/localStorage: não exibido;
- sem orçamento real criado pela interface.

O shell registrou dois HTTP 400 relacionados a consultas de módulos históricos
ausentes na HML parcial. Não houve erro de navegação na rota de Orçamentos de
Exames, e o usuário sintético foi removido ao final.

Os fluxos de criação, edição, emissão, revisão, duplicação e geração de PDF
foram exercitados contra as RPCs/repositório autenticados com dados sintéticos;
não foi deixado fixture persistente.

## 6. Limpeza e preservação

Todos os usuários sintéticos foram removidos. Os orçamentos de teste foram
removidos seletivamente por prefixo `HML05-*` em uma transação administrativa
restrita à HML, sem reset geral. A consulta final não encontrou registros com
esse prefixo.

```text
produção bxviuzluxcijbqqbpyzb: não acessada para mutação
HML xktbqykxmfuuzepfnjns: somente dados sintéticos
fixtures HML05 remanescentes: 0
push: não executado
deploy: não executado
```

## 7. Próximo passo

Antes de qualquer publicação produtiva:

1. investigar o timeout HTTP na corrida de revisão;
2. decidir se a HML deve receber as migrations históricas restantes ou se deve
   ser criada uma HML completa e reproduzível;
3. repetir os testes após a correção;
4. executar revisão de produção separada, sem aplicar automaticamente esta
   migration no projeto produtivo.
