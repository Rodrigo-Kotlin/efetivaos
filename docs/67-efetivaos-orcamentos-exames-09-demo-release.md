# EFETIVAOS-ORCAMENTOS-EXAMES-09 — Demonstração e preparação de implantação

Data: 2026-12-11  
Worktree: `C:\Users\1cori\AppData\Local\Temp\opencode\efetivaos-orcamentos-exames-07`  
Branch: `feat/orcamentos-exames-07`  
HEAD durante a demonstração: `e62960ef106a0c3cad161001d81584236b0dee3c`  
Origin/main: `4b61d82727cbbcec91876f46513bd9c5b6861ecd`

## Resultado

```text
EFETIVAOS_ORCAMENTOS_EXAMES_09 = PASS_WITH_REVIEW

WORKTREE = C:\Users\1cori\AppData\Local\Temp\opencode\efetivaos-orcamentos-exames-07
BRANCH = feat/orcamentos-exames-07
HEAD = e62960ef106a0c3cad161001d81584236b0dee3c
LOCAL_URL = http://127.0.0.1:5199
REPOSITORY_MODE = local-demo

COMMERCIAL_FLOW = PASS
NEGOTIATED_PRICES = PASS
CATALOG_PRESERVED = PASS
PDF_MODE_A = PASS
PDF_MODE_B = PASS
RESPONSIVE_UI = PASS

PRODUCTION_MIGRATION = NOT_APPLIED
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO

READY_FOR_PRODUCTION_AUTHORIZATION = NO
```

`PASS_WITH_REVIEW` significa que a demonstração local e o pacote de evidências
passaram, mas esta etapa não concede autorização produtiva.

## Execução local

Frontend iniciado no worktree da implementação com:

```text
VITE_EXAM_QUOTE_REPOSITORY=local-demo
VITE_SUPABASE_URL=https://demo.supabase.co
VITE_SUPABASE_ANON_KEY=demo-anon-key
npm run dev -- --host 127.0.0.1 --port 5199 --strictPort
```

URL: `http://127.0.0.1:5199`  
Modo: `local-demo` explícito.  
Persistência: browser/localStorage de demonstração; nenhuma operação mutante
foi direcionada ao Supabase produtivo.

Para facilitar a conferência pelo proprietário, o modo `local-demo` em
desenvolvimento cria automaticamente uma sessão e um perfil sintéticos locais.
Esse caminho exige simultaneamente `import.meta.env.DEV` e
`VITE_EXAM_QUOTE_REPOSITORY=local-demo`; builds de produção e o modo `supabase`
continuam exigindo Supabase Auth normalmente.

O worktree principal não foi modificado.

## Fluxo comercial demonstrado

O fluxo foi executado com clientes e dados sintéticos:

1. seleção de cliente de exemplo;
2. inclusão de três exames do catálogo;
3. carregamento dos preços-base;
4. alteração do preço unitário de um item;
5. alteração de quantidades;
6. desconto global e justificativa;
7. cálculo de subtotais e total;
8. condições de faturamento e condições especiais;
9. prévia inline e prévia em página;
10. download de PDF;
11. duplicação do orçamento;
12. revisão de orçamento emitido;
13. consulta do histórico da revisão.

Evidências do harness registraram:

```text
desktop: demo-mode notice visible on list
desktop: demo-mode notice visible on editor
draft saved
duplicated quote
issued revision saved
revision reason visible in history
draft edit kept version 1 and original number
```

O teste também confirmou que a alteração do preço negociado não modifica o
catálogo-base.

## Evidências persistentes

Diretório:

`artifacts/exam-quotes-09-demo/`

Conteúdo:

- `screens/`: 19 screenshots de lista, catálogo, configurações, formulário,
  prévia, histórico, revisão, desktop, tablet e mobile;
- `pdf/A-tabela-unitaria-*.pdf`: PDF sintético do Modo A;
- `pdf/B-quantitativo-*.pdf`: PDF sintético do Modo B;
- `responsive-report.json`: 9 combinações de rota/viewport;
- `commercial-flow-report.json`: checks do fluxo comercial;
- `manifest.json`: inventário e SHA-256 dos artefatos.

PDFs gerados:

- Modo A: `quote-demo-002`, tabela unitária;
- Modo B: `quote-demo-003`, orçamento quantitativo.

Não foram utilizados dados reais de clientes.

## Responsividade

Relatório automatizado em `responsive-report.json`:

- viewports: 1440, 834 e 390 px;
- rotas: lista, novo orçamento e prévia;
- casos: 9;
- overflow horizontal: 0;
- erros de página: 0;
- aviso de modo demonstração ausente: 0.

`RESPONSIVE_UI = PASS`.

## Prontidão de implantação

### Migration e Supabase

- `20261209000100_create_exam_quotes.sql` foi aplicada e validada
  anteriormente exclusivamente na HML `xktbqykxmfuuzepfnjns`, conforme
  `docs/63-efetivaos-orcamentos-exames-05-hml-validation.md`.
- RLS, RPCs, numeração autoritativa, snapshots, revisão e grants foram
  aprovados na validação HML anterior.
- A migration corretiva da etapa 07 foi removida na etapa 08 antes de qualquer
  aplicação por não corresponder à regra comercial.
- Nenhuma migration foi aplicada nesta etapa.
- Produção `bxviuzluxcijbqqbpyzb` não foi alterada nem usada para mutações.

### Código e dependências

- Repositório Supabase permanece implementado como modo explícito alternativo.
- `local-demo` foi selecionado explicitamente para esta demonstração.
- DOMPurify permanece em `3.5.1`.
- React Router/DOM permanecem em `7.18.7`.
- `npm audit --omit=dev` permaneceu com 0 vulnerabilidades runtime na etapa 08.
- `origin/main` está em `4b61d827`; a branch local está 16 commits à frente e
  não foi publicada.

### Integridade Git

O commit-base da demonstração foi:

```text
e62960e fix(exam-quotes): allow negotiated quote prices
```

Os artefatos e este relatório serão registrados em commit local posterior.
Nenhum push será executado.

## Testes e validações

Validações funcionais da demonstração:

```text
commercial flow: PASS
negotiated prices: PASS
catalog preserved: PASS
PDF Mode A: PASS
PDF Mode B: PASS
responsive UI: PASS
```

Validações de código já aprovadas na etapa 08 e preservadas nesta preparação:

```text
55 testes do módulo: PASS
TypeScript: PASS
Build: PASS
Lint escopado: PASS
Import boundaries: PASS
```

## Próximo passo recomendado

1. Proprietário revisar screenshots e os dois PDFs em
   `artifacts/exam-quotes-09-demo/`.
2. Revisar formalmente o diff e autorizar, em gate separado, eventual
   preparação produtiva.
3. Antes de qualquer publicação, repetir o checklist de autorização, backup,
   migration controlada, smoke test e reversão.
4. Não fazer push, deploy ou alteração de banco automaticamente.
