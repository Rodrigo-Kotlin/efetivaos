# ENG_NATIVE_INTEGRATION_16 — Integração nativa (local)

**Base de trabalho:** `integration/engenharia-eng-01-candidate`
**Commit-base:** `126b188a1ee9e66134cce777b1723589d499cd3c`
**Publicação:** não realizada nesta etapa.

## Diagnóstico e decisão

A Engenharia já importava `@/lib/supabase`; não havia um segundo cliente ou
login. O bloqueio arquitetural era `repository-mode.ts`, que só aceitava o
project ref HML `xktbqykxmfuuzepfnjns`, além de permitir demo implícito em
desenvolvimento. A decisão `DEC-086` mantém a Engenharia como módulo nativo,
usando `supabase`, `AuthProvider`, sessão, `profiles`, `ProtectedRoute` e os
papéis existentes do EfetivaOS.

`VITE_ENGINEERING_REPOSITORY` continua opcional apenas para:

- `local-demo`: habilitar fixtures explicitamente em build de desenvolvimento
  e somente quando a configuração Supabase compartilhada não for válida;
- `unavailable`: desabilitar explicitamente o módulo.

Esse valor não escolhe projeto nem sobrepõe a configuração Supabase. Com URL
HTTPS e chave pública válida configuradas, o modo é `supabase`; sem uma
configuração válida, é `unavailable`, inclusive em Preview/Production. Não há
fallback para dados fictícios no modo operacional.

A validação compartilhada aceita chave anon JWT com claim `role=anon` ou
`sb_publishable_`; recusa URL inválida/não HTTPS, `sb_secret_` e JWT com papel
`service_role`. O cliente único continua usando somente as variáveis da
aplicação. Nenhuma chave remota foi consultada ou alterada.

## Schema e operações

Antes de renderizar qualquer rota da Engenharia em modo Supabase, uma barreira
faz consultas read-only `select(id).limit(0)` às seis tabelas usadas pelo
repositório. Falha de configuração, permissão, conexão ou tabela ausente
bloqueia o módulo e oferece retry; erros PostgREST de tabela/coluna/função
ausente são convertidos em mensagem amigável. As chamadas mutáveis continuam
restritas às RPCs existentes, sem sondá-las por execução.

Essa checagem confirma a disponibilidade das tabelas com o contexto autenticado,
mas não introspecta todas as RPCs sem invocá-las. A presença/contrato de cada RPC
é validada quando sua operação legítima é solicitada; função ausente falha
fechado, sem fallback local. A autorização efetiva de Admin/Equipe e as políticas
RLS ainda requerem testes em banco isolado com os dois papéis; nenhum banco foi
acessado nesta etapa.

O dashboard operacional agora consulta o repositório; fixtures só aparecem em
`local-demo`. Modelos-base locais e configurações sem persistência são
identificados como tal e não são apresentados como dados do Supabase.

## Preview, Production e deploy

Preview e Production devem usar a mesma arquitetura, mas os valores
`VITE_SUPABASE_URL`/chave pública são injetados separadamente por ambiente.
Não foi criado mecanismo de seleção de projeto no frontend nem solicitada
mudança de variável remota.

O histórico do repositório registra Cloudflare Pages com auto-deploy no push
(por exemplo, `docs/27-microgate-08g1-report.md`). O PR #1 também apresentou uma
verificação Cloudflare Pages automática em andamento. Portanto, merge na `main`
é risco de publicação automática; exigir aprovação e gate de deploy/schema antes
do merge. Nenhum merge ou deploy foi feito por esta etapa.

## Plano independente de rollout do banco operacional

Inventário anterior registrou 102 migrations locais, das quais 89 não tinham
correspondência HML confirmada. Esse inventário não comprova o estado da
Production; nenhuma consulta remota foi feita aqui.

1. Obter autorização e fazer inventário **read-only** do histórico real de
   migrations no projeto operacional, comparando versão e checksum.
2. Reconciliar as 89 migrations não correspondidas contra cada ambiente; não
   presumir aplicação, não renomear histórico e não executar `db push` sobre a
   pasta inteira.
3. Verificar pré-requisitos das três migrations de Engenharia (incluindo
   `profiles`, `clients`, `is_internal_user()` e `is_admin()`), dependências,
   objetos existentes, grants, RLS e funções.
4. Confirmar individualmente os checksums reconciliados das migrations
   `20261215102427`, `20261215122624` e `20261216113627` e o estado aplicado
   em cada ambiente. Nunca reaplicar migration já aplicada.
5. Construir um bundle/estratégia isolada contendo somente as migrations
   aprovadas e pré-requisitos comprovados; validar primeiro em clone/ambiente
   descartável com backup restaurado e testes Admin/Equipe/anon, pgTAP e
   rollback transacional.
6. Apresentar plano, artefatos, impacto e procedimento de recuperação para
   aprovação específica. Só então executar migrations no ambiente autorizado,
   verificar as três versões/checksums e smoke tests sem tocar outros módulos.

Nenhuma etapa acima foi executada. `db push`, `migration repair`, SQL manual e
alterações de banco continuam proibidos sem autorização própria.
