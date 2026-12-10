# Comparação PDF — EFETIVAOS-ORCAMENTOS-EXAMES-03

**Status:** `COMPLETED_WITH_FINDINGS`  
**Referência:** `reference-transglobal-087-26.pdf` (3 páginas, A4)  
**Saída comparada:** PDFs sintéticos em `../exam-quotes-02-homologation/pdf/` e
seus PNGs rasterizados. Nenhum dado real foi copiado para seeds ou testes.

## Checklist

| Critério | Referência Transglobal | Gerador atual | Resultado |
|---|---|---|---|
| Identidade/header | Marca Efetiva, título de orçamento e dados de contato | Cabeçalho Efetiva, faixa institucional, logo configurável e dados de contato | PASS |
| Cliente | Cliente, CNPJ, data, validade e responsável | Bloco de cliente com cliente, CPF/CNPJ, data, validade, vencimento, responsável e versão | PASS |
| Tabela de exames | Serviço, valor unitário e prazo de entrega | Modo tabela unitária: descrição, prazo e valor; modo quantitativo acrescenta quantidade/subtotal | PASS |
| Valores históricos | Preços apresentados no documento | Itens persistem com preço, desconto, prazo e descrição no snapshot/revisão | PASS |
| Planos/programas | Seção separada com documento e valor | Seção “Programas e serviços complementares”, com valor ou “Sob consulta” | PASS |
| Condições comerciais | Pagamento, agenda, horário e observações | Condições, formas de pagamento, agenda, telefone/e-mail e observações | PASS |
| Dados da clínica | Razão social, CNPJ e apresentação institucional | Dados configuráveis e página institucional opcional | PARTIAL — razão social/CNPJ dependem de aprovação administrativa |
| Imagens | Página institucional com imagens da clínica | Página opcional somente quando houver imagens data URL válidas | PASS |
| Rodapé/paginação | Rodapé institucional e múltiplas páginas | Rodapé com contato e “Página N de M”; paginação automática | PASS |
| Legibilidade | Tabelas e textos legíveis em A4 | 6 PDFs homologados, 0 overflow e 0 sobreposição detectada | PASS |

## Findings

1. O gerador foi preservado; a comparação valida a estrutura, não uma cópia
   visual pixel a pixel do documento Word.
2. A referência mostra dados de clínica que não devem ser inventados. O seed
   mantém CNPJ/razão social vazios até aprovação administrativa.
3. A referência usa o modelo de tabela unitária; o módulo também mantém o modo
   quantitativo necessário ao fluxo comercial.
4. A estratégia de imagens está alinhada em data URLs no banco. Nenhum bucket
   Storage não utilizado foi criado.

## Evidências

- `reference-text-report.json`: texto, metadados, tamanhos e contagem da
  referência.
- `pdf-png/reference-p1.png` a `reference-p3.png`: raster da referência.
- `../exam-quotes-02-homologation/pdf-render-report.json`: caixas de texto,
  overflow e sobreposições dos PDFs do módulo.
- `../exam-quotes-02-homologation/pdf-png/`: raster dos PDFs homologados.
