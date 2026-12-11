# EFETIVAOS-ORCAMENTOS-EXAMES-TIMBRADO-01 — Papel timbrado oficial

Data: 2026-12-11  
Worktree: `C:\Users\1cori\AppData\Local\Temp\opencode\efetivaos-orcamentos-exames-07`  
Branch: `feat/orcamentos-exames-07`  
Base: `0b025fe` — `feat(exam-quotes): enable passwordless local demo access`

## Resultado

```text
EFETIVAOS_ORCAMENTOS_EXAMES_TIMBRADO_01 = PASS_WITH_REVIEW

OFFICIAL_LETTERHEAD = PASS
BACKGROUND_ALL_PAGES = PASS
CONTENT_MARGINS = PASS
HEADER_FOOTER_OVERLAP = NONE
TEXT_SELECTABLE = YES
PREVIEW_PDF_CONSISTENCY = PASS
PDF_MODE_A = PASS
PDF_MODE_B = PASS
MULTIPAGE = PASS

TYPECHECK = PASS
BUILD = PASS
TESTS = 55 aprovados em 9 arquivos

DATABASE_CHANGES = NO
PRODUCTION_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
ORIGINAL_WORKSPACE_CHANGES = NO
```

`PASS_WITH_REVIEW` mantém a aprovação condicionada à conferência visual final
do proprietário. Os PDFs, imagens renderizadas e comparação estão em
`artifacts/exam-quotes-letterhead/`.

## Asset oficial

Arquivo recebido e validado:

```text
artifacts/efetiva_timbre_a4_original.jpg
```

Metadados:

```text
resolução = 2480 × 3507 pixels
DPI = 300 × 300
tamanho = 262305 bytes
SHA-256 = 9904B594294B1A6EDBFE651535719562FA5130B735CD9AACBEA942DB2420CB58
```

O mesmo arquivo foi incorporado sem alteração em:

```text
assets/exam-quotes/letterhead/efetiva-timbre-a4-original.jpg
```

O build confirmou a inclusão do asset no bundle:

```text
dist/assets/efetiva-timbre-a4-original-B4en_3ty.jpg
```

Não foi usada URL externa, armazenamento temporário ou referência ao
computador do proprietário.

## Implementação

- O PDF A4 usa a imagem oficial em `210 × 297 mm` como fundo de cada página.
- A composição mantém o texto e as tabelas como objetos PDF selecionáveis.
- O conteúdo oficial usa margem lateral de `18 mm`, início em `43 mm` e limite
  inferior em `268 mm`, mantendo livres o cabeçalho e o rodapé do timbrado.
- Quebras continuam orientadas pelo conteúdo e o cabeçalho de tabela é
  repetido pelo `jspdf-autotable`.
- O cabeçalho, logo, dados institucionais e rodapé antigos não são desenhados
  no modelo oficial.
- O modelo anterior continua disponível como compatibilidade.

O seletor foi adicionado em **Comercial → Orçamentos de Exames →
Configurações → Modelo de documento**:

```text
Timbrado oficial Efetiva SST — padrão
Modelo anterior — compatibilidade
```

A seleção é armazenada somente no `localStorage` deste navegador. Não houve
alteração de tabela, migration ou contrato Supabase.

## Prévia

A prévia HTML usa o mesmo asset oficial, as mesmas margens e o mesmo modelo
selecionado pelo gerador. A captura
`artifacts/exam-quotes-letterhead/preview-official-letterhead.png` confirmou a
logomarca, faixas, marca-d'água, rodapé oficial e conteúdo comercial no mesmo
papel.

O seletor foi capturado em:

```text
artifacts/exam-quotes-letterhead/model-selector.png
```

## Amostras sintéticas

Foram gerados quatro PDFs sem dados reais:

```text
01-modo-a-tabela-unitaria.pdf       2 páginas
02-modo-b-orcamento-quantitativo.pdf 2 páginas
03-programas-sst-opcionais.pdf      2 páginas
04-proposta-extensa-multipaginas.pdf 4 páginas
```

Diretório:

```text
artifacts/exam-quotes-letterhead/pdf/
```

As páginas foram renderizadas em:

```text
artifacts/exam-quotes-letterhead/pages/
```

Resultado automatizado:

```text
PDFs = 4
páginas = 10
fundos A4 detectados = 10/10
páginas com caixas de texto selecionável = 10/10
```

Os PDFs são válidos, possuem tamanho A4 e o conteúdo textual foi extraído pelo
PDF.js em todas as páginas. A renderização automatizada local em canvas emite
avisos de fonte Helvetica por limitação do ambiente Node; isso não remove o
texto dos PDFs, que permanece selecionável e foi validado por
`getTextContent()`. A prévia no Chromium foi conferida visualmente com texto,
tabelas e fundo oficial.

Comparação visual:

```text
artifacts/exam-quotes-letterhead/comparison/01-modelo-anterior.png
artifacts/exam-quotes-letterhead/comparison/02-timbrado-oficial.png
```

Manifesto com SHA-256 de todos os arquivos:

```text
artifacts/exam-quotes-letterhead/manifest.json
```

## Validações

```text
npx tsc -b --pretty false                         PASS
npm run build                                     PASS
npx vitest run src/features/exam-quotes           55 PASS
npx eslint ...                                    PASS
npm run safety:imports                            PASS
git diff --check                                  PASS
```

Nenhuma alteração foi feita em Financeiro, EfetivaConnect, Supabase,
migrations, produção, GitHub ou deploy.
