# 62 — Orçamentos de Exames 01

**Data:** 2026-12-09
**Worktree:** `D:\PWA PROJETOS\efetivaos-orcamentos-exames` (detached HEAD em `origin/main` = `4b61d82`)
**Workspace original:** `D:\PWA PROJETOS\efetivaos` — não alterado por esta etapa.

## Status

```text
EFETIVAOS_ORCAMENTOS_EXAMES_01 = PASS_WITH_REVIEW
EXISTING_COMPONENTS_REUSED = YES (app shell, router, UI compartilhada, TanStack Query, jsPDF + autotable, logo oficial, leitura do CRM)
EXAM_CATALOG = 14 exames semeados, editáveis
PRICE_EDITING = YES (catálogo, itens do orçamento e condições comerciais)
QUANTITY_CALCULATIONS = YES (MODO B com quantidade, unitário, subtotal e total; MODO A sem quantidades/total)
PDF_GENERATION = YES (A4, identidade Efetiva SST, cabeçalho/rodapé por página, Página X de Y, texto selecionável)
PDF_VISUAL_REVIEW = PASS_WITH_REVIEW (páginas renderizadas e inspecionadas; PDF de referência ausente; página institucional de fotos desativada)
CLIENT_INTEGRATION = READ_ONLY (CRM para sugestões; cliente prospectivo em texto livre permitido)
HISTORICAL_PRICES = YES (snapshot comercial no orçamento + histórico de revisões)
RESPONSIVE_UI = PASS_WITH_REVIEW (layout table-first com overflow local; sem sessão de navegador real nesta execução)
TYPECHECK = PASS (npx tsc -b)
BUILD = PASS (npm run build)
TESTS = 46/46 do módulo; suíte completa 949 passaram e 2 falharam por fatores fora do módulo (ver Findings)
DATABASE_MIGRATIONS_REQUIRED = YES (migration preparada, NÃO aplicada)
PRODUCTION_DATABASE_CHANGES = NO
ORIGINAL_WORKSPACE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
```

## Escopo executado

- Auditoria prévia de `pricing/quotations`, contratos do CRM, utilitários de PDF
  do Financeiro, componentes compartilhados, assets de logo, migrations e testes.
- Novo módulo `src/features/exam-quotes` com tipos, dinheiro em centavos,
  cálculos, numeração, formatação, schema Zod, seeds, repositório local, queries
  TanStack, gerador de PDF, prévia HTML, formulário, lista, catálogo,
  configurações, histórico e páginas de prévia.
- Rotas lazy em `/comercial/orcamentos-exames` e item “Orçamentos de Exames” no
  menu Comercial.
- Migration `supabase/migrations/20261209000100_create_exam_quotes.sql` preparada
  (tabelas, RLS, funções de numeração, seed e bucket de storage), sem aplicação.
- Sete arquivos de teste do módulo e estilos globais de impressão.

## Decisões centrais

1. **Não reutilizar o Motor de Preços.** `pricing/quotations` é cotação de custo
   de fornecedor; preço de exame clínico não recebe acréscimo nem aprovação do
   Motor. O catálogo de exames é próprio.
2. **Não reutilizar contratos do CRM.** Contratos apenas anexam PDF; o orçamento
   de exames é documento comercial versionado com snapshot próprio.
3. **Modo demonstração rotulado.** Persistência em `localStorage` atrás da mesma
   camada de domínio, para revisão sem tocar o Supabase. A troca para servidor
   depende de aplicar a migration.
4. **Numeração duplicada-safe.** Web Locks + contador local no navegador; desenho
   de produção com RPC transacional.
5. **Modalidades comerciais.** MODO A: tabela unitária, sem quantidade nem total
   geral. MODO B: quantidade, unitário, subtotal e total geral.
6. **Snapshot e revisão.** Orçamento emitido não muda quando o catálogo muda;
   revisar cria nova versão e preserva a anterior.
7. **PDF dirigido por conteúdo.** Nenhuma quantidade de páginas é forçada.
8. **Imagens institucionais.** Página de fotos permanece desativada até cadastro
   de imagens oficiais; nenhuma imagem foi inventada.
9. **Sem WhatsApp automático** nesta fase.

## Catálogo inicial (14 exames)

ASO, audiometria tonal, acuidade visual, avaliação psicossocial, espirometria,
hemograma completo, glicemia de jejum, RX tórax OIT, RX coluna lombossacra, ECG,
EEG, triglicerídeos, tipagem sanguínea/fator RH e colesterol total. Preços e
prazos são **exemplos sujeitos a revisão administrativa**.

## PDF — verificação

Amostras geradas com `vite-node` e renderizadas com `pdfjs-dist` +
`@napi-rs/canvas`:

| Amostra | Páginas |
| --- | --- |
| MODO B quantitativo | 2 |
| MODO A tabela unitária | 1 |
| Rascunho MODO B | 2 |
| Conteúdo longo (55 itens, 6 programas) | 4 |

Inspeção por texto e coordenadas confirmou: A4 595,3 × 841,9 pt; cabeçalho e
rodapé em todas as páginas; `Página X de Y`; nenhuma sobreposição detectada;
margens de texto dentro da área útil; valores em pt-BR. As páginas 1–2 do MODO B
foram abertas como imagem para revisão visual (logo, tabela, totais, assinatura).
O PDF de referência “TRANSGLOBAL OPERAÇÕES PORTUÁRIAS” não foi encontrado; foi
usado o orçamento oficial `Orçamento 09.12.26.pdf` apenas como amostra de dados
institucionais e faixa de preços, sem copiar conteúdo ausente. CNPJ/razão social
permanecem em branco quando não informados.

## Arquivos principais

- `src/features/exam-quotes/**` (27 arquivos, incluindo 7 suítes de teste).
- `src/app/router.tsx`, `src/app/app-shell.tsx`, `src/styles/globals.css`.
- `supabase/migrations/20261209000100_create_exam_quotes.sql`.
- `docs/04-decision-register.md` (DEC-080), `docs/05-roadmap.md`,
  `docs/06-learning-log.md` (LL-ORC-01) e este relatório.

## Testes e qualidade

- `npx vitest run src/features/exam-quotes`: 7 arquivos, 46 testes, todos passam.
- `npx tsc -b`: sem erros.
- `npm run build`: concluído com sucesso.
- `npx eslint src/features/exam-quotes src/app/router.tsx src/app/app-shell.tsx`:
  sem erros nem avisos.
- Suíte completa: 949 testes passaram; 2 falharam:
  1. `src/features/auth/login-page.test.tsx` — teste pré-existente depende de
     conexão Supabase configurada; o worktree não possui `.env`.
  2. `src/app/router.test.tsx` (DFC) — rota do Financeiro não tocada por esta
     etapa; passa isoladamente e no grupo `src/app`, indicando falha sensível a
     carga/tempo no run paralelo completo.

## Findings

1. **Persistência demo.** O módulo é funcional no navegador, mas não é
   multiusuário nem autoritativo. Não usar em produção antes de aplicar a
   migration e validar RLS com Admin e Equipe.
2. **Numeração.** Web Locks protegem a mesma origem; a autoridade definitiva deve
   ser a RPC no banco.
3. **Preços/prazos de exemplo.** Revisão administrativa obrigatória antes de
   emitir orçamento real.
4. **PDF de referência ausente.** Nenhum conteúdo foi inventado a partir dele.
5. **Imagens institucionais.** Página de fotos desativada por ausência de imagens
   oficiais.
6. **Revisão visual limitada.** Sem rasterizador externo, a checagem combinou
   renderização via `pdfjs-dist`/`@napi-rs/canvas`, texto, coordenadas e contagem
   de páginas. Uma revisão humana do PDF final continua recomendada.
7. **Suíte completa instável em teste alheio ao módulo.** O teste de DFC deve ser
   investigado separadamente; não foi alterado nesta etapa.

## Próximo passo recomendado

Revisar o módulo no navegador (lista, editor, prévia e download), aprovar preços e
prazos do seed e, em gate próprio, aplicar a migration em ambiente controlado com
validação de RLS Admin/Equipe e troca do repositório local pelo repositório
servidor. Não publicar automaticamente.
