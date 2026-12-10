# 60 — Orçamentos de Exames 02 — Homologação comercial, PDF e banco

**Data:** 2026-12-10
**Worktree:** `D:\PWA PROJETOS\efetivaos-orcamentos-exames`
**Branch:** `feat/orcamentos-exames-01`
**Base:** `origin/main` = `4b61d82`
**Workspace original:** `D:\PWA PROJETOS\efetivaos` — não alterado por esta etapa.

## Status

```text
EFETIVAOS_ORCAMENTOS_EXAMES_02 = PASS_WITH_REVIEW
COMMERCIAL_FLOW = PASS
RESPONSIVE_UI = PASS
PDF_GENERATION = PASS
PDF_VISUAL_REVIEW = PASS_WITH_REVIEW (geometria/texto/paginação automáticos OK; aprovação visual humana pendente)
REFERENCE_PDF_COMPARED = NO (arquivo de referência Transglobal não localizado)
EXAM_CATALOG_REVIEW = PASS_WITH_REVIEW (14 exames revisados; preços/prazos são referência)
PRICE_APPROVAL = PENDING
MIGRATION_REVIEW = PASS_WITH_FINDINGS (endurecida; não aplicada)
RLS_REVIEW = PASS_WITH_FINDINGS (revisão estática; sem execução em banco)
SERVER_NUMBERING = DESIGN_READY (não aplicado; autoridade no PostgreSQL)
HISTORICAL_SNAPSHOTS = YES
SUPABASE_REPOSITORY = NOT_IMPLEMENTED (somente repositório local de demonstração)
TYPECHECK = PASS
BUILD = PASS
TESTS = PASS (48/48 do módulo)
DATABASE_CHANGES = NO
SUPABASE_REMOTE_CHANGES = NO
ORIGINAL_WORKSPACE_CHANGES = NO
GIT_PUSH = NO
DEPLOY_EXECUTED = NO
READY_FOR_DATABASE_HOMOLOGATION = YES (plano e migration prontos; execução depende de ambiente isolado)
```

> Leitura dos flags: `PASS` = validado nesta etapa; `PASS_WITH_REVIEW` = validado com pendência
> humana explícita; `PENDING` = depende de decisão/aprovação do responsável; `NO` = não executado
> ou não foi possível executar. Nenhum `PASS` de banco significa migration aplicada.

---

## 1. Escopo executado

1. Verificação de integridade do worktree, branch, commits e estado do `origin/main`.
2. Revisão do fluxo comercial completo no navegador real (Playwright), sem tocar Supabase.
3. Validação de responsividade em desktop, tablet e smartphone com captura de telas.
4. Geração e verificação automática de PDFs representativos; nenhuma comparação visual
   com o PDF oficial Transglobal foi feita (arquivo indisponível).
5. Revisão dos 14 exames semeados, com preços marcados como referência pendente.
6. Auditoria dirigida da migration `20261209000100_create_exam_quotes.sql`, com
   endurecimento do SQL (sem aplicar).
7. Revisão da camada de acesso a dados (demo × Supabase), numeração e snapshots.
8. Preparação do plano de testes de segurança para ambiente isolado.
9. Registro de decisão, roadmap e aprendizado; este relatório.
10. Commits locais; sem push, sem deploy, sem alteração do workspace original.

---

## 2. Git e integridade

- Branch de trabalho: `feat/orcamentos-exames-01`.
- Commits da etapa 01 preservados:
  - `f323236` — domínio, repositório e catálogo;
  - `993139a` — editor, UI de catálogo e PDF A4;
  - `03585e7` — migration preparada;
  - `1089d94` — documentação.
- `origin` = `https://github.com/Rodrigo-Kotlin/efetivaos.git`.
- `origin/main` = `4b61d82`; branch de trabalho parte dele.
- Workspace original `D:\PWA PROJETOS\efetivaos` não foi aberto para escrita.
- Alterações da etapa 02 limitadas a `src/features/exam-quotes/**`, à migration do módulo,
  a `scripts/**` de homologação e a `docs/**`.
- Sem push e sem deploy nesta etapa.

---

## 3. Fluxo comercial — resultado

Executado com o app local (`http://127.0.0.1:5199`) em modo demonstração, com sessão
sintética e endpoints Supabase interceptados. Nenhum dado real ou remoto foi usado.

Verificações aprovadas:

- Listagem de orçamentos com busca, filtros e estado vazio.
- Criação de novo orçamento com número reservado ao salvar o primeiro rascunho.
- Seleção de cliente do CRM (amostra sintética) e cliente prospectivo em texto livre.
- Seleção de exames do catálogo (3 exames no cenário principal).
- Edição de quantidade, preço unitário, desconto por item e desconto global.
- Programa SST opcional (PGRS) e condições comerciais/pagamento.
- Prévia inline e página de prévia.
- Download do PDF.
- Duplicação: `quote-...` original `ORC-EX-2026-0006` → cópia emitida como `ORC-EX-2026-0007`.
- Rascunho salvo como `quote-2495def8-b17a-49dc-8b4f-3ec39b338575`.
- PDF baixado: `ORCAMENTO-EXAMES-ORC-EX-2026-0006-INDUSTRIA-EXEMPLO-ALFA-LTDA.pdf`.
- Edição de rascunho mantém `versão 1` e o mesmo número.
- Revisão de proposta emitida (`quote-demo-002`, `ORC-EX-2026-0002`) cria nova versão,
  registra motivo e o histórico exibe a revisão.
- Aviso de modo demonstração visível em lista, editor, prévia, histórico, catálogo e configurações.

Artefatos de tela: `artifacts/exam-quotes-02-homologation/screens/` (17 imagens).

---

## 4. Responsividade

Medição programática de `scrollWidth` × `innerWidth` e visibilidade do aviso de demonstração.
Resultado em `artifacts/exam-quotes-02-homologation/responsive-report.json`.

| Viewport | Largura | Rotas | Overflow horizontal | Aviso demo | Erros JS |
|---|---|---|---|---|---|
| Desktop | 1440 | lista, novo, prévia | não | visível | 0 |
| Tablet | 834 | lista, novo, prévia | não | visível | 0 |
| Smartphone | 390 | lista, novo, prévia | não | visível | 0 |

Telas capturadas: desktop (lista, catálogo, configurações, novo, formulário preenchido,
prévia inline, prévia, histórico de rascunho, histórico emitido, revisão emitida,
rascunho editado), tablet (lista, formulário, prévia) e smartphone (lista, formulário, prévia).

> A aprovação visual humana das telas permanece pendente; os arquivos estão prontos
> para conferência.

---

## 5. PDF — geração e verificação

Gerador A4 com identidade Efetiva SST, cabeçalho/rodapé por página, `Página X de Y`,
quebra automática de tabela, moeda pt-BR e texto selecionável.

Amostras em `artifacts/exam-quotes-02-homologation/pdf/`:

| Arquivo | Cenário | Páginas | Overlaps | Overflow de margem | `Página X de Y` |
|---|---|---|---|---|---|
| `01-poucos-exames-tabela-unitaria.pdf` | MODO A, poucos exames | 1 | 0 | 0 | correto |
| `02-orcamento-quantitativo-com-programas.pdf` | MODO B + programas SST | 2 | 0 | 0 | correto |
| `03-programas-sst.pdf` | Programas SST | 2 | 0 | 0 | correto |
| `04-tabela-completa.pdf` | MODO A, catálogo completo | 1 | 0 | 0 | correto |
| `05-lista-longa-multipagina.pdf` | 58 itens, múltiplas páginas | 4 | 0 | 0 | correto |
| `06-fluxo-comercial-baixado.pdf` | PDF real baixado pelo fluxo | 2 | 0 | 0 | correto |

Verificações:
- `pdf-render-report.json`: páginas rasterizadas em PNG (`pdf-png/`) com 0 caixas de texto
  sobrepostas e 0 transbordos de margem.
- `pdf-text-report.json`: fragmentos obrigatórios presentes em todas as amostras
  (`EFETIVA`, `ORÇAMENTO`, `Santarém`, `Página`, `Validade`, `Pagamento`) e numeração de
  página consistente.
- Nenhuma linha cortada ou texto sobreposto detectado pela checagem geométrica.

### 5.1 Comparação com o PDF oficial Transglobal

**`REFERENCE_PDF_COMPARED = NO`.**

O arquivo solicitado:

```text
087_26_PROPOSTA DE ORÇAMENTO SERVIÇOS CLÍNICOS - TRANSGLOBAL OPERAÇÕES PORTUÁRIAS [ATUALIZAÇÃO].pdf
```

não foi localizado no worktree, em `D:\PWA PROJETOS`, Downloads, Desktop, Documents ou
OneDrive no momento da verificação. A busca recursiva final está registrada nesta etapa.
Nenhuma comparação visual com documento não acessado foi declarada.

O PDF atual preserva a identidade institucional Efetiva SST (nome, endereço, telefone,
e-mail, textos de abertura/observações/condições) e organização de proposta comercial
(cabeçalho, identificação do cliente, dados comerciais, tabela de exames, programas,
prazos, pagamento, dados institucionais, rodapé e paginação). A modernização visual é
intencional, mas a equiparação ao modelo Transglobal depende do arquivo oficial.

**Pendência bloqueante para fechar a comparação:** disponibilizar o PDF de referência e
revisar lado a lado cabeçalho, logo, paleta, identificação do cliente, dados comerciais,
organização da tabela, prazos, pagamento, dados institucionais, rodapé e paginação.

---

## 6. Catálogo de exames — revisão dos 14 itens

Seed em `src/features/exam-quotes/seed/defaults.ts`; espelho na migration.
Todos os itens entram ativos; preços e prazos são **referência inicial**, não tabela oficial.

| Código | Descrição | Categoria | Preço ref. | Entrega (dias) | Ativo |
|---|---|---|---:|---:|---|
| EXA-001 | Exame clínico ocupacional — ASO | clínico | R$ 50,00 | 3 | sim |
| EXA-002 | Audiometria tonal | audiometria | R$ 50,00 | 3 | sim |
| EXA-003 | Acuidade visual | oftalmologia | R$ 60,00 | 3 | sim |
| EXA-004 | Avaliação psicossocial | psicossocial | R$ 100,00 | 5 | sim |
| EXA-005 | Espirometria | espirometria | R$ 60,00 | 3 | sim |
| EXA-006 | Hemograma completo | laboratório | R$ 25,00 | 2 | sim |
| EXA-007 | Glicemia de jejum | laboratório | R$ 20,00 | 2 | sim |
| EXA-008 | Radiografia de tórax — OIT | imagem | R$ 80,00 | 3 | sim |
| EXA-009 | Radiografia de coluna lombossacra | imagem | R$ 80,00 | 3 | sim |
| EXA-010 | Eletrocardiograma — ECG | cardiologia | R$ 50,00 | 3 | sim |
| EXA-011 | Eletroencefalograma — EEG | neurologia | R$ 100,00 | 5 | sim |
| EXA-012 | Triglicerídeos | laboratório | R$ 29,00 | 2 | sim |
| EXA-013 | Tipagem sanguínea e fator RH | laboratório | R$ 60,00 | 2 | sim |
| EXA-014 | Colesterol total | laboratório | R$ 25,00 | 2 | sim |

Regras confirmadas:
- Editar o catálogo **não** reescreve orçamentos existentes: itens e condições são copiados
  no snapshot comercial do documento.
- Inativação é preferível a exclusão; o catálogo não possui policy/grant de `delete`.
- Nenhum preço atual foi alterado nesta etapa.
- `PRICE_APPROVAL = PENDING`: a administração precisa aprovar descrições, preços e prazos
  antes de qualquer uso comercial oficial.

---

## 7. Auditoria da migration `20261209000100_create_exam_quotes.sql`

Arquivo: `supabase/migrations/20261209000100_create_exam_quotes.sql`.
**Não aplicada. Nenhum SQL executado em Supabase remoto ou local.**

### 7.1 Pontos conformes

- Enums de status, modalidade, pagamento e categoria.
- Tabelas `exam_catalog_items`, `exam_quote_settings` (singleton `id = 'default'`),
  `exam_quote_images`, `exam_quote_counters`, `exam_quotes`, `exam_quote_items`,
  `exam_quote_programs`, `exam_quote_revisions`.
- Constraints de faixa para preços, quantidades, descontos, validade, datas e códigos.
- `unique (number_year, number_sequence)` + índice único parcial em `number`.
- FKs: `client_id → clients` com `on delete set null`; filhos com `on delete cascade`;
  `created_by`/`updated_by → auth.users` com `on delete set null`.
- Índices de lista, cliente, itens, programas e revisões.
- RLS habilitado e forçado nas tabelas sensíveis.
- `revoke all` de `public/anon/authenticated` seguido de grants explícitos.
- Auditoria via `set_audit_fields()`.
- Snapshots de revisão em `exam_quote_revisions.snapshot` (jsonb) com itens e programas.
- Preço histórico preservado no item do orçamento (`exam_quote_items.unit_price_cents`),
  independente do catálogo atual.

### 7.2 Correções aplicadas nesta etapa (endurecimento)

1. **Bucket privado removido.** O módulo não envia arquivos ao Supabase Storage; logo e
   imagens ainda são data URLs no repositório local. Criar `exam-quote-branding` seria
   infraestrutura sem uso. O bucket e as policies ficam para a migration que implementar
   upload/download server-side.
2. **Numeração não pode ser enviada pelo cliente.** O trigger
   `assign_exam_quote_number()` sobrescreve `number`, `number_sequence`, `number_year`,
   `number_pattern` e força `version = 1` no insert. Número/sequência/ano/padrão/versão
   são imutáveis em update comum (`guard_exam_quote_number_update()`), salvo GUC
   transacional privilegiada de importação.
3. **Sequência não é executável pelo cliente.** `next_exam_quote_sequence()` teve o
   `grant execute` removido de `authenticated`; só o trigger `security definer` a chama.
   Isso evita que um usuário interno queime números e crie lacunas.
4. **Transição de status protegida.** `guard_exam_quote_status_transition()` impede
   `issued/approved → draft`, fechando o caminho “voltar para rascunho e excluir”.
   Transições permitidas: `draft → issued/cancelled`; `issued → approved/rejected/cancelled`;
   `approved → cancelled`; `rejected → cancelled`.
5. **Filhos de proposta emitida protegidos.** `guard_exam_quote_child_mutation()` bloqueia
   insert/update/delete em itens e programas de orçamentos `issued/approved` fora de uma
   revisão explícita (GUC `efetiva.revision_reason`).
6. **Snapshot sem revisão espúria.** `snapshot_exam_quote_revision()` ignora
   `updated_at`/`updated_by` ao detectar mudança, evitando revisão quando nada de negócio
   mudou. A versão é incrementada no próprio trigger.
7. **Padrão de número validado no banco.** Constraint exige exatamente um token
   `{SEQ}`/`{SEQ:n}` com `n` entre 1 e 6.
8. **Contadores com RLS habilitado** e sem grants para clientes.
9. **Frontend alinhado ao banco:** `isValidNumberPattern`/`renderNumberPattern` passaram a
   aceitar apenas `{SEQ:1..6}`, evitando padrão aceito na UI e rejeitado pela constraint.

### 7.3 Findings e pendências da migration

| # | Finding | Impacto | Recomendação |
|---|---|---|---|
| M1 | O modelo de settings do app usa `logoDataUrl` + `clinicImages` (data URLs); o banco usa `logo_storage_path` + `exam_quote_images(storage_path)` | O futuro repositório Supabase não mapeia 1:1 | Implementar storage privado + upload server-side antes do modo servidor; ou decidir explicitamente por data URL no banco (não recomendado) |
| M2 | Bypass de revisão por GUC `efetiva.revision_reason` | Qualquer papel com SQL direto/`set_config` pode editar filhos de proposta emitida sem revisão | Não é alcançável pelo PostgREST; a futura RPC de revisão deve ser o único ponto que liga a GUC. Documentar como fronteira de confiança |
| M3 | Bypass de numeração por GUC `efetiva.allow_manual_number` | Importação privilegiada pode definir número; uso indevido fura a sequência | Restringir a operação de importação e auditar; nunca expor via RPC pública |
| M4 | `cancelled` permite edição de itens no demo e no banco | Proposta cancelada poderia ser alterada (histórico anterior já está em snapshot) | Decidir se `cancelled` também deve congelar conteúdo |
| M5 | `issued → approved` gera snapshot/revisão de conteúdo | Aprovação pode incrementar versão | Confirmar semântica desejada (aprovação como revisão ou apenas estado) |
| M6 | Inserção de revisão depende de função `security definer` (owner com bypass de RLS) | Se a migration for aplicada por papel sem bypass/`FORCE RLS`, o insert pode falhar | Aplicar com o papel padrão do Supabase (`postgres`) e validar no gate de banco |
| M7 | `number` é anulável até o trigger preencher | Insert fora do trigger poderia ficar sem número | O trigger cobre inserts da aplicação; validar no teste de banco |
| M8 | Sem execução real de RLS/migration | Revisão é estática | Executar o plano da seção 10 em banco isolado |

---

## 8. RLS e permissões (revisão estática)

Matriz projetada:

| Recurso | Admin | Equipe | Anon |
|---|---|---|---|
| Catálogo — leitura | sim | sim | não |
| Catálogo — insert/update | sim | sim (política de catálogo) | não |
| Catálogo — delete | não | não | não |
| Settings — leitura | sim | sim | não |
| Settings — update | sim | **não** (policy exige `is_admin()`) | não |
| Imagens — leitura | sim | sim | não |
| Imagens — escrita | sim | não | não |
| Orçamentos — leitura | sim | sim | não |
| Orçamentos — insert/update | sim | sim | não |
| Orçamentos — delete | apenas `draft` | apenas `draft` | não |
| Itens/programas | sim (via orçamento) | sim (via orçamento) | não |
| Revisões — leitura | sim | sim | não |
| Revisões — escrita | apenas trigger de sistema | apenas trigger de sistema | não |
| Contadores | sem acesso direto | sem acesso direto | sem acesso direto |

Observações:
- O modelo é **equipe-wide**: qualquer usuário interno ativo vê todos os orçamentos.
  Isolamento por dono não existe por decisão atual; se for requisito, precisa de policy
  por `created_by`/`commercial_owner` e revisão de UX.
- `RLS_REVIEW = PASS_WITH_FINDINGS`: a matriz está coerente, mas não foi executada em banco.
  O gate de banco deve provar Admin e Equipe com JWT sintético.

---

## 9. Numeração, snapshots e repositório

### 9.1 Numeração

- **Produção (desenho):** autoridade no PostgreSQL.
  `next_exam_quote_sequence(year)` faz `insert ... on conflict do update` atômico no
  contador anual; `assign_exam_quote_number()` renderiza e grava o número no insert.
  Concorrência é serializada pela linha do contador; `unique (number_year, number_sequence)`
  é a rede de segurança. Números nunca são reaproveitados (contador só cresce).
- **Demo:** `Web Locks` + contador local + derivação do maior número existente.
  É explicitamente demonstração; não é autoridade de produção.
- Conflito de numeração: o insert falha de forma atômica e a UI mostra o erro; não há
  reutilização de número emitido.

### 9.2 Snapshots históricos

- O documento guarda cliente, itens, preços unitários, quantidades, descontos, programas,
  condições, validade e pagamento.
- Editar catálogo/settings depois não altera documento existente.
- Revisão de proposta emitida cria `ExamQuoteRevision` com snapshot da versão anterior e
  incrementa a versão; no banco, `exam_quote_revisions` é somente leitura para clientes.
- Rascunho pode ser editado/excluído; emitido/aprovado não volta a rascunho.

### 9.3 Camada de acesso a dados

- `repository/index.ts` é a fachada única; a UI não importa o repositório local diretamente.
- `repository-mode.ts` concentra o marcador `EXAM_QUOTE_REPOSITORY_MODE = 'local-demo'`.
- `DemoModeNotice` aparece em todas as telas operacionais e é não dispensável.
- `local-repository.ts`: persistência em `localStorage`, CAS por `expectedVersion`,
  transições de status, imutabilidade de padrão de número em orçamento existente e
  preservação de payload corrompido para diagnóstico.
- **`SUPABASE_REPOSITORY = NOT_IMPLEMENTED`.** Não existe repositório Supabase; trocar o
  modo exige implementar a persistência server-side e desligar o aviso no mesmo commit.
- Offline: o modo demo funciona offline por natureza; o modo servidor deverá tratar
  indisponibilidade explicitamente (o MVP não é offline-first para dados transacionais).
- Erros: mutações lançam mensagens claras; a UI converte em toast e mantém o formulário.
  Não há rota de produção que aparente gravar definitivamente usando apenas `localStorage`:
  o aviso e o marcador impedem essa leitura.

---

## 10. Plano de testes de segurança (banco isolado)

**Ambiente:** projeto Supabase local (`supabase start`) ou PostgreSQL efêmero com as
migrations do repositório. Dados sintéticos. Executar como `authenticated` com JWT
sintético de Admin/Equipe e como `anon`. Destruir o banco ao final. **Nunca no remoto.**

Casos e resultados esperados:

1. **Admin autorizado:** lê/escreve catálogo, settings, orçamentos, itens, programas;
   atualiza settings.
2. **Equipe autorizada:** lê/escreve catálogo e orçamentos; `UPDATE` em settings deve
   afetar 0 linhas / ser negado pela policy.
3. **Usuário não autorizado (anon):** `SELECT/INSERT/UPDATE/DELETE` negados em todas as
   tabelas do módulo.
4. **Acesso a orçamento de outro usuário:** confirmar o modelo equipe-wide atual; se
   isolamento for requisito, o teste deve falhar e exigir policy por dono.
5. **Adulteração de preço histórico:** alterar `exam_catalog_items.unit_price_cents` e
   provar que `exam_quote_items.unit_price_cents` e o snapshot da revisão não mudam.
6. **Concorrência de numeração:** N inserts paralelos; nenhum número duplicado; sequência
   monotônica; constraint única nunca violada.
7. **Exclusão de rascunho:** `DELETE` em `draft` permitido; em `issued/approved` negado.
8. **Revisão de proposta emitida:** `UPDATE` em emitido cria revisão e incrementa versão;
   editar item de emitido sem a GUC de revisão é negado.
9. **Adulteração cruzada:** usuário B tentando alterar orçamento emitido de A; resultado
   depende do modelo de isolamento decidido (documentar).
10. **Transição de status:** `issued → draft` negado; `issued → approved/cancelled` aceito.
11. **Número manual:** `PATCH` tentando definir `number`/`number_sequence` é sobrescrito
    pelo trigger ou negado; nenhuma numeração manual não privilegiada.
12. **Storage:** não aplicável nesta etapa (bucket inexistente).

Ferramentas sugeridas: `supabase start`, `psql`, `pgTAP` ou testes SQL transacionais;
assinar JWT com `request.jwt.claims`/`auth.uid()` para simular papéis.

**Nota de ambiente:** nesta máquina há binários do PostgreSQL 17, mas sem `share/postgres.bki`
e sem Docker, portanto não foi possível subir um cluster isolado nesta execução. A migration
permanece **não executada**.

---

## 11. Testes e build

| Item | Comando | Resultado |
|---|---|---|
| Testes do módulo | `npx vitest run src/features/exam-quotes` | 7 arquivos, **48/48 testes** |
| TypeScript | `npx tsc -b` | sem erros |
| Lint do módulo/scripts | `npx eslint src/features/exam-quotes scripts/generate-exam-quote-pdf-samples.ts` | sem erros |
| Build | `npm run build` | sucesso (PWA gerado) |

Testes novos nesta etapa:
- proposta emitida não volta para rascunho;
- padrão de número original é preservado ao revisar orçamento existente.

Falhas pré-existentes fora do escopo (não introduzidas aqui): `src/features/auth/login-page.test.tsx`
(exige env Supabase) e um teste de DFC em `src/app/router.test.tsx` sensível a carga.
O lint global do repositório tem erros antigos fora de `exam-quotes`; o escopo do módulo está limpo.

---

## 12. Artefatos

```text
artifacts/exam-quotes-02-homologation/
├── pdf/                    6 PDFs de amostra + manifest.json
├── pdf-png/                páginas rasterizadas para inspeção
├── screens/                17 telas (desktop, tablet, mobile, fluxo, revisão)
├── pdf-render-report.json  overlaps/overflow por página
├── pdf-text-report.json    fragmentos e numeração por página
└── responsive-report.json  overflow/avisos/erros por viewport
```

Scripts de homologação:
- `scripts/capture-exam-quotes-02-homologation.mjs`
- `scripts/verify-exam-quotes-02-flow.mjs`
- `scripts/verify-exam-quotes-02-responsive.mjs`
- `scripts/generate-exam-quote-pdf-samples.ts`
- `scripts/render-exam-quote-pdf-samples.ts`
- `scripts/extract-exam-quote-pdf-text.ts`

---

## 13. Restrições cumpridas

- Financeiro e EfetivaConnect não foram alterados.
- Nenhum dado real utilizado; apenas dados sintéticos.
- Nenhum SQL executado em Supabase remoto.
- Nenhuma migration aplicada.
- Nenhum bucket criado.
- Nenhum push e nenhum deploy.
- Workspace original preservado.

---

## 14. Findings e riscos residuais

1. `REFERENCE_PDF_COMPARED = NO`: falta o PDF oficial Transglobal. Sem ele, a equiparação
   visual não pode ser declarada.
2. `PRICE_APPROVAL = PENDING`: preços e prazos do seed são referência.
3. `SUPABASE_REPOSITORY = NOT_IMPLEMENTED`: o módulo é demonstrativo; não há persistência
   multiusuário até aplicar a migration e implementar o repositório servidor.
4. Divergência de mídia (M1): data URL no app × storage path no banco; decidir antes do
   modo servidor.
5. Revisão/numeração dependem de GUCs transacionais (M2/M3); manter fora do alcance de
   clientes e documentar como fronteira de confiança.
6. `cancelled` editável (M4) e aprovação gerando revisão (M5): decisões funcionais pendentes.
7. RLS e migration não executadas (M8): a matriz é estática até o gate de banco.

---

## 15. Próximo passo recomendado

1. **Aprovação humana** dos 6 PDFs e das 17 telas em
   `artifacts/exam-quotes-02-homologation/`.
2. **Enviar o PDF oficial Transglobal** para fechar `REFERENCE_PDF_COMPARED`.
3. **Aprovar preços/prazos** do catálogo (`PRICE_APPROVAL`).
4. Em gate próprio e isolado, executar a migration e o plano de segurança da seção 10
   (Admin, Equipe, anon, concorrência, snapshots, transições).
5. Somente depois: implementar o repositório Supabase, desligar o aviso de demonstração no
   mesmo commit e validar o fluxo comercial em modo servidor.

**Não autorizar deploy/publicação antes** de persistência, segurança e preços aprovados.
