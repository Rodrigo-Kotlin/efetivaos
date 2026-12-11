# EFETIVAOS-ORCAMENTOS-EXAMES-TIMBRADO-02 — Correção de renderização/paginação do PDF

Data: 2026-12-11  
Worktree: `C:\Users\1cori\AppData\Local\Temp\opencode\efetivaos-orcamentos-exames-07`  
Branch: `feat/orcamentos-exames-07`  
Base de correção: `2b6da86` (`feat(exam-quotes): apply official Efetiva letterhead`)

## Resultado

```text
EFETIVAOS_ORCAMENTOS_EXAMES_TIMBRADO_02 = PASS_WITH_REVIEW

MULTIPAGE_TEXT_VISIBILITY = PASS
PDF_RENDERING_PARITY = PASS
BACKGROUND_DRAW_ORDER = PASS
TABLE_CONTINUATION = PASS
EMPTY_PAGE_PREVENTION = PASS_WITH_REVIEW
OFFICIAL_LETTERHEAD = PASS
PREVIEW_PDF_CONSISTENCY = PASS

TYPECHECK = PASS
BUILD = PASS
TESTS = 55 aprovados / 55 executados (src/features/exam-quotes)

DATABASE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
```

`PASS_WITH_REVIEW`: correção validada por texto extraído + renderização independente PyMuPDF (10/10 páginas visíveis) e por renderização PDF.js (texto extraível). A revisão visual final do proprietário permanece recomendada.

## Diagnóstico (causa confirmada)

Arquivo crítico: `src/features/exam-quotes/pdf/exam-quote-pdf.ts`.

1. **Ordem de desenho do fundo nas páginas adicionadas pelo autoTable (causa raiz da invisibilidade):** as tabelas principais usavam `didDrawPage` para redesenhar o timbrado. No `jspdf-autotable`, `didDrawPage` é disparado no hook de fim de página (`callEndPageHooks`) após o conteúdo da tabela já ter sido desenhado. Como `drawOfficialBackground()` pinta a imagem A4 inteira (`210x297mm`), o fundo cobria linhas/textos já renderizados nas páginas de continuação. O texto permanecia no PDF (extraível), mas ficava visualmente oculto.
2. **Páginas afetadas:** páginas de continuação criadas pelo autoTable (ex.: p2/p3 da proposta extensa). Páginas criadas manualmente por `newPage()` desenhavam fundo antes do conteúdo e permaneciam visíveis.
3. **Evidências PNG anteriores:** o renderizador Node (`pdfjs-dist` + `@napi-rs/canvas`) emitia avisos `Helvetica_path_* not resolved`, omitindo glifos no raster; por isso os PNGs podiam parecer sem texto mesmo com texto extraível. Isso foi tratado no pipeline de evidência (ver abaixo), não por alteração visual no PDF.
4. **Modo A (2ª página):** o fechamento (agendamento + data + assinaturas) era empurrado para nova página por limiares de espaço conservadores, deixando a página 2 curta.

## Correção aplicada

- `autoTable` (itens e programas): trocado `didDrawPage` por `willDrawPage` para desenhar o timbrado **antes** do conteúdo da tabela em páginas adicionadas pelo autoTable. Comentário explícito no código.
- `newPage()` manual: mantido (já desenhava fundo antes do conteúdo).
- Fechamento: bloco agendamento + assinatura mantido junto (`scheduling + signature`), com estimativa de altura para evitar página final quase vazia/somente assinatura. Sem redução de fonte.
- Nenhuma alteração na imagem `assets/exam-quotes/letterhead/efetiva-timbre-a4-original.jpg`.
- Sem alteração de regras comerciais, cálculos, catálogo, Supabase, Financeiro ou EfetivaConnect.

## Paginação (Modo A)

- `01-modo-a-tabela-unitaria.pdf`: 2 páginas.
- Página 1: cabeçalho/cliente/tabela/condições/observações.
- Página 2: agendamento + local/data + assinaturas (conteúdo real; não é página em branco). O fechamento foi mantido junto para evitar órfão de assinatura; não houve redução de fonte.

## Testes visuais reais (dois mecanismos independentes)

Script: `scripts/render-exam-quote-letterhead-samples.ts`.

- **PyMuPDF (`fitz`)**: renderização raster independente + extração de texto/blocos. Usado como verificação visual autoritativa.
- **PDF.js (`pdfjs-dist` + `@napi-rs/canvas`)**: renderização/extração independente. Mantido como segunda extração/render; o raster PDF.js em Node pode perder glifos Helvetica (diagnóstico registrado), portanto não é usado como prova isolada de ausência visual.

Regressão automatizada: falha se PyMuPDF detectar página com texto significativo extraível porém conteúdo visual ausente/oculto (razão de pixels escuros muito baixa na área útil).

Resultado (`artifacts/exam-quotes-letterhead/render-compare-report.json`):

```json
{
  "pdfCount": 4,
  "pageCount": 10,
  "pdfjsVisiblePages": 7,
  "pymupdfVisiblePages": 10,
  "pdfjsVisuallyMissingPages": 3,
  "pymupdfVisuallyMissingPages": 0,
  "textExtractablePagesPdfjs": 9,
  "textExtractablePagesPymupdf": 10,
  "failures": [],
  "pass": true
}
```

Foco na proposta extensa (`04-proposta-extensa-multipaginas.pdf`, 4 páginas):

| Página | Texto (PyMuPDF chars) | Blocos | Visível (PyMuPDF) | Texto (PDF.js chars) | Visível (PDF.js raster) |
|---:|---:|---:|:---:|---:|:---:|
| 1 | 1522 | 26 | PASS | 1522 | PASS |
| 2 | 1522 | 27 | PASS | 1522 | PASS |
| 3 | 1154 | 22 | PASS | 1154 | PASS |
| 4 | 1073 | 16 | PASS | 1073 | diagnóstico raster PDF.js (texto ok) |

As páginas 2 e 3, antes invisíveis, agora têm tabela/valores visíveis no render PyMuPDF e texto extraível.

## Amostras corrigidas

- `artifacts/exam-quotes-letterhead/pdf/01-modo-a-tabela-unitaria.pdf` (2 páginas)
- `artifacts/exam-quotes-letterhead/pdf/02-modo-b-orcamento-quantitativo.pdf` (2 páginas)
- `artifacts/exam-quotes-letterhead/pdf/03-programas-sst-opcionais.pdf` (2 páginas)
- `artifacts/exam-quotes-letterhead/pdf/04-proposta-extensa-multipaginas.pdf` (4 páginas)

Renderizações independentes:
- `artifacts/exam-quotes-letterhead/render-pymupdf/` (autoritative visual)
- `artifacts/exam-quotes-letterhead/render-pdfjs/` (segunda renderização/extração)
- `artifacts/exam-quotes-letterhead/pages/` (cópia das páginas PyMuPDF para revisão rápida)

Manifesto/hashes:
- `artifacts/exam-quotes-letterhead/manifest.json`
- `artifacts/exam-quotes-letterhead/pdf/manifest.json`
- `artifacts/exam-quotes-letterhead/render-compare-report.json`

ZIP:
- `artifacts/exam-quotes-letterhead-fix.zip`

## Validações

```text
npx tsc -b --pretty false                                               PASS
npx vitest run src/features/exam-quotes                                55/55 PASS
npx eslint src/features/exam-quotes/pdf/exam-quote-pdf.ts scripts/generate-exam-quote-letterhead-samples.ts scripts/render-exam-quote-letterhead-samples.ts  PASS
npm run safety:imports                                                  PASS
npm run build                                                           PASS
git diff --check                                                        PASS (apenas avisos LF/CRLF normais do Windows)
```

## Preservação / limites

- Preservado: timbrado oficial, modelo anterior, preços negociáveis, catálogo, cálculos/descontos, histórico comercial, integração Supabase, numeração/revisões.
- Não alterado: Financeiro, EfetivaConnect, migrations, Supabase remoto, produção.
- Sem push/deploy.
- Limitação conhecida do ambiente: rasterização PDF.js em Node pode omitir glifos Helvetica; isso não afeta o PDF gerado (texto real/selecionável) e foi coberto por renderização PyMuPDF independente.
