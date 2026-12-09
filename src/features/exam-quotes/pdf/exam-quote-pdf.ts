import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

import logoInline from '../../../../assets/logo/full/logo-full-transparent.png?inline'

import { calculateTotals, itemNetCents, itemSubtotalCents } from '@/features/exam-quotes/lib/calculations'
import { formatCents } from '@/features/exam-quotes/lib/money'
import { formatDate, formatTaxId } from '@/features/exam-quotes/lib/format'
import { quoteFileName } from '@/features/exam-quotes/lib/numbering'
import type { ExamQuote, ExamQuoteSettings } from '@/features/exam-quotes/types'

// ---------------------------------------------------------------------------
// A4 proposal PDF.
//
// The document is intentionally content-driven: pages are added whenever the
// next block does not fit, so the proposal is never squeezed into a fixed
// number of pages. All text is real PDF text (selectable) except the logo and
// optional institutional photographs.
// ---------------------------------------------------------------------------

const GREEN: [number, number, number] = [11, 107, 58]
const LIGHT_GREEN: [number, number, number] = [166, 206, 57]
const SLATE_900: [number, number, number] = [15, 23, 42]
const SLATE_600: [number, number, number] = [71, 85, 105]
const SLATE_400: [number, number, number] = [148, 163, 184]
const SLATE_100: [number, number, number] = [241, 245, 249]
const WHITE: [number, number, number] = [255, 255, 255]

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 14
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const HEADER_HEIGHT = 34
const FOOTER_HEIGHT = 16

type JsPdfWithTable = jsPDF & { lastAutoTable?: { finalY?: number } }

export function examQuotePdfFileName(quote: Pick<ExamQuote, 'number' | 'client'>): string {
  return quoteFileName(quote.number, quote.client.legalName)
}

function companyHeaderLines(settings: ExamQuoteSettings): string[] {
  return [
    settings.companyName,
    settings.address,
    [settings.phone ? `Telefone: ${settings.phone}` : '', settings.email ? `E-mail: ${settings.email}` : '']
      .filter(Boolean)
      .join('   '),
    settings.taxId ? `CNPJ: ${formatTaxId(settings.taxId)}` : '',
  ].filter(Boolean)
}

function drawHeader(doc: jsPDF, settings: ExamQuoteSettings, logoDataUrl: string | null): void {
  doc.setFillColor(...GREEN)
  doc.rect(0, 0, PAGE_WIDTH, 5, 'F')
  doc.setFillColor(...LIGHT_GREEN)
  doc.rect(0, 5, PAGE_WIDTH, 1.2, 'F')

  if (logoDataUrl) {
    try {
      const properties = doc.getImageProperties(logoDataUrl)
      const ratio = properties.width / properties.height
      let height = 13
      let width = height * ratio
      if (width > 44) {
        width = 44
        height = width / ratio
      }
      doc.addImage(logoDataUrl, 'PNG', MARGIN, 11, width, height, undefined, 'FAST')
    } catch {
      // A missing/decoded logo must never prevent the proposal from being generated.
    }
  }

  const textX = MARGIN + 46
  doc.setTextColor(...GREEN)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(settings.companyName, textX, 15)

  doc.setTextColor(...SLATE_600)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.6)
  const lines = companyHeaderLines(settings).slice(1)
  lines.forEach((line, index) => doc.text(line, textX, 19.5 + index * 3.6))

  doc.setDrawColor(...SLATE_100)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, HEADER_HEIGHT - 4, PAGE_WIDTH - MARGIN, HEADER_HEIGHT - 4)
}

function drawFooters(doc: jsPDF, settings: ExamQuoteSettings): void {
  const total = doc.getNumberOfPages()
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page)
    doc.setDrawColor(...SLATE_100)
    doc.setLineWidth(0.3)
    doc.line(MARGIN, PAGE_HEIGHT - 14, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 14)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...SLATE_600)
    doc.text(
      `${settings.companyName}${settings.phone ? ` - ${settings.phone}` : ''}${settings.email ? ` - ${settings.email}` : ''}`,
      MARGIN,
      PAGE_HEIGHT - 9,
    )
    doc.setTextColor(...SLATE_400)
    doc.text(`Página ${page} de ${total}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 9, { align: 'right' })
  }
}

function sectionTitle(doc: jsPDF, text: string, y: number): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...GREEN)
  doc.text(text.toUpperCase(), MARGIN, y)
  doc.setDrawColor(...LIGHT_GREEN)
  doc.setLineWidth(0.6)
  doc.line(MARGIN, y + 1.4, MARGIN + 34, y + 1.4)
  return y + 7
}

function paragraph(doc: jsPDF, text: string, y: number, options?: { bold?: boolean; color?: [number, number, number]; size?: number }): number {
  if (!text.trim()) return y
  doc.setFont('helvetica', options?.bold ? 'bold' : 'normal')
  doc.setFontSize(options?.size ?? 9)
  doc.setTextColor(...(options?.color ?? SLATE_600))
  const lines = doc.splitTextToSize(text, CONTENT_WIDTH) as string[]
  doc.text(lines, MARGIN, y)
  return y + lines.length * (options?.size ?? 9) * 0.42 + 2
}

function drawClientBlock(doc: jsPDF, quote: ExamQuote, y: number): number {
  doc.setFillColor(248, 250, 249)
  doc.setDrawColor(...SLATE_100)
  doc.roundedRect(MARGIN, y - 5, CONTENT_WIDTH, 30, 1.5, 1.5, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...SLATE_400)
  doc.text('CLIENTE', MARGIN + 4, y)
  doc.text('CPF/CNPJ', MARGIN + 112, y)
  doc.text('DATA DO ORÇAMENTO', MARGIN + 150, y)

  doc.setTextColor(...SLATE_900)
  doc.setFontSize(9.5)
  doc.text(quote.client.legalName || 'Cliente não informado', MARGIN + 4, y + 5.2)
  doc.setFontSize(9)
  doc.text(quote.client.taxId ? formatTaxId(quote.client.taxId) : 'Não informado', MARGIN + 112, y + 5.2)
  doc.text(formatDate(quote.issueDate), MARGIN + 150, y + 5.2)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_600)
  const contact = [
    quote.client.email ? `E-mail: ${quote.client.email}` : '',
    quote.client.phone ? `Telefone: ${quote.client.phone}` : '',
    quote.client.address ? `Endereço: ${quote.client.address}` : '',
  ]
    .filter(Boolean)
    .join('   ')
  const lines = doc.splitTextToSize(contact || 'Dados de contato não informados.', CONTENT_WIDTH - 8) as string[]
  doc.text(lines.slice(0, 2), MARGIN + 4, y + 11)

  doc.setFontSize(8)
  doc.setTextColor(...SLATE_600)
  doc.text(`Validade: ${quote.validityDays} dias (até ${formatDate(quote.dueDate)})`, MARGIN + 4, y + 20)
  doc.text(`Responsável: ${quote.commercialOwner}`, MARGIN + 112, y + 20)
  doc.text(`Versão: ${quote.version}`, MARGIN + 170, y + 20)

  return y + 31
}

function drawTotals(doc: jsPDF, quote: ExamQuote, y: number): number {
  const totals = calculateTotals(quote)
  const boxWidth = 92
  const x = PAGE_WIDTH - MARGIN - boxWidth
  const rows: Array<[string, string, boolean?]> = []

  rows.push(['Subtotal dos exames', formatCents(totals.grossCents)])
  if (totals.itemDiscountCents > 0) rows.push(['Descontos nos itens', `- ${formatCents(totals.itemDiscountCents)}`])
  if (totals.quoteDiscountCents > 0) rows.push(['Desconto comercial', `- ${formatCents(totals.quoteDiscountCents)}`])
  if (totals.additionCents > 0) rows.push(['Acréscimos', formatCents(totals.additionCents)])
  const programsTotal = quote.programs.reduce((sum, program) => sum + (program.priceCents ?? 0), 0)
  if (programsTotal > 0) rows.push(['Programas e serviços', formatCents(programsTotal)])
  rows.push(['VALOR TOTAL', formatCents(totals.netCents), true])

  const boxHeight = rows.length * 6 + 5
  doc.setDrawColor(...SLATE_100)
  doc.setFillColor(255, 255, 255)
  doc.roundedRect(x, y, boxWidth, boxHeight, 1.5, 1.5, 'FD')

  let cursor = y + 5
  for (const [label, value, emphasis] of rows) {
    doc.setFont('helvetica', emphasis ? 'bold' : 'normal')
    doc.setFontSize(emphasis ? 10 : 8.5)
    doc.setTextColor(...(emphasis ? GREEN : SLATE_600))
    doc.text(label, x + 4, cursor)
    doc.text(value, x + boxWidth - 4, cursor, { align: 'right' })
    if (emphasis) {
      doc.setDrawColor(...LIGHT_GREEN)
      doc.setLineWidth(0.5)
      doc.line(x + 4, cursor - 3.6, x + boxWidth - 4, cursor - 3.6)
    }
    cursor += emphasis ? 7 : 6
  }
  return y + boxHeight + 4
}

function drawPrograms(
  doc: jsPDF,
  quote: ExamQuote,
  settings: ExamQuoteSettings,
  logoDataUrl: string | null,
  y: number,
  newPage: () => number,
): number {
  if (quote.programs.length === 0) return y
  if (y > PAGE_HEIGHT - 70) y = newPage()
  y = sectionTitle(doc, 'Programas e serviços complementares', y)

  autoTable(doc, {
    startY: y,
    head: [['Programa / serviço', quote.pricingMode === 'quantitative' ? 'Valor' : 'Valor de referência']],
    body: quote.programs.map((program) => [
      program.description,
      program.priceCents === null ? 'Sob consulta' : formatCents(program.priceCents),
    ]),
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.4, textColor: SLATE_900 },
    headStyles: { fillColor: [236, 245, 238], textColor: GREEN, fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: [250, 251, 250] },
    columnStyles: { 0: { cellWidth: CONTENT_WIDTH - 40 }, 1: { cellWidth: 40, halign: 'right' } },
    margin: { left: MARGIN, right: MARGIN, top: HEADER_HEIGHT, bottom: FOOTER_HEIGHT },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) drawHeader(doc, settings, logoDataUrl)
    },
  })
  const finalY = (doc as JsPdfWithTable).lastAutoTable?.finalY ?? y
  return finalY + 8
}

function drawInstitutionalPage(
  doc: jsPDF,
  quote: ExamQuote,
  settings: ExamQuoteSettings,
  newPage: () => number,
): void {
  if (!quote.includeInstitutionalPage || settings.clinicImages.length === 0) return
  newPage()
  let y = HEADER_HEIGHT + 4
  y = sectionTitle(doc, 'Sobre a Efetiva', y)
  y = paragraph(doc, settings.institutionalText || settings.companyName, y, { size: 9.5, color: SLATE_600 })
  y += 4

  const columnWidth = (CONTENT_WIDTH - 8) / 2
  let column = 0
  for (const image of settings.clinicImages) {
    try {
      const properties = doc.getImageProperties(image.dataUrl)
      const ratio = properties.width / properties.height
      const width = columnWidth
      const height = Math.min(62, width / ratio)
      if (y + height + 12 > PAGE_HEIGHT - FOOTER_HEIGHT - 6) {
        newPage()
        y = HEADER_HEIGHT + 4
      }
      const x = MARGIN + column * (columnWidth + 8)
      const format = image.dataUrl.startsWith('data:image/jpeg') || image.dataUrl.startsWith('data:image/jpg') ? 'JPEG' : 'PNG'
      doc.addImage(image.dataUrl, format, x, y, width, height, undefined, 'FAST')
      if (image.caption) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(7.5)
        doc.setTextColor(...SLATE_600)
        doc.text(doc.splitTextToSize(image.caption, width) as string[], x, y + height + 4)
      }
      if (column === 1) {
        y += height + 12
        column = 0
      } else {
        column = 1
      }
    } catch {
      // Ignore invalid images instead of breaking the whole proposal.
    }
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_400)
  doc.text(
    'Imagens institucionais fornecidas pela Efetiva. Página habilitada somente após o cadastro de imagens oficiais.',
    MARGIN,
    PAGE_HEIGHT - FOOTER_HEIGHT - 2,
  )
}

export function generateExamQuotePdf(quote: ExamQuote, settings: ExamQuoteSettings): jsPDF {
  const logoDataUrl = settings.logoDataUrl || logoInline

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  doc.setProperties({
    title: `Orçamento de exames ${quote.number}`,
    subject: quote.title,
    author: settings.companyName,
    creator: 'Efetiva OS',
    keywords: 'orçamento, exames ocupacionais, SST, Efetiva',
  })

  const drawHeaderFor = () => drawHeader(doc, settings, logoDataUrl)
  drawHeaderFor()

  const newPage = (): number => {
    doc.addPage()
    drawHeaderFor()
    return HEADER_HEIGHT + 6
  }

  let y = HEADER_HEIGHT + 6
  doc.setTextColor(...GREEN)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text('ORÇAMENTO DE EXAMES OCUPACIONAIS', MARGIN, y + 3)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_600)
  doc.text(`${quote.number}  -  versão ${quote.version}`, MARGIN, y + 9)
  y += 16

  y = drawClientBlock(doc, quote, y)

  if (quote.title.trim()) {
    y = paragraph(doc, quote.title, y, { bold: true, color: SLATE_900, size: 10.5 })
  }
  if (quote.introText.trim()) {
    y = paragraph(doc, quote.introText, y, { size: 9 })
  }
  y += 1

  if (y > PAGE_HEIGHT - 80) y = newPage()
  y = sectionTitle(
    doc,
    quote.pricingMode === 'quantitative'
      ? 'Exames ocupacionais solicitados'
      : 'Tabela de preços unitários - exames ocupacionais',
    y,
  )

  const head =
    quote.pricingMode === 'quantitative'
      ? [['Descrição do exame', 'Qtd', 'Valor unitário', 'Subtotal']]
      : [['Descrição do exame', 'Prazo de entrega', 'Valor unitário']]

  const body = quote.items.map((item) => {
    if (quote.pricingMode === 'quantitative') {
      const subtotal = itemNetCents(item)
      return [
        item.description,
        String(item.quantity),
        formatCents(item.unitPriceCents),
        item.discountCents > 0
          ? `${formatCents(subtotal)} (desc. ${formatCents(item.discountCents)})`
          : formatCents(itemSubtotalCents(item)),
      ]
    }
    return [item.description, `${item.deliveryDays} dia(s)`, formatCents(item.unitPriceCents)]
  })

  autoTable(doc, {
    startY: y,
    head,
    body,
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.4, textColor: SLATE_900, lineColor: [230, 236, 232], lineWidth: 0.15 },
    headStyles: { fillColor: GREEN, textColor: WHITE, fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: [249, 251, 249] },
    columnStyles:
      quote.pricingMode === 'quantitative'
        ? {
            0: { cellWidth: CONTENT_WIDTH - 84 },
            1: { cellWidth: 16, halign: 'center' },
            2: { cellWidth: 34, halign: 'right' },
            3: { cellWidth: 34, halign: 'right' },
          }
        : {
            0: { cellWidth: CONTENT_WIDTH - 80 },
            1: { cellWidth: 34, halign: 'center' },
            2: { cellWidth: 46, halign: 'right' },
          },
    margin: { left: MARGIN, right: MARGIN, top: HEADER_HEIGHT, bottom: FOOTER_HEIGHT },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) drawHeader(doc, settings, logoDataUrl)
    },
  })

  y = ((doc as JsPdfWithTable).lastAutoTable?.finalY ?? y) + 6

  if (quote.pricingMode === 'quantitative') {
    if (y > PAGE_HEIGHT - 70) y = newPage()
    y = drawTotals(doc, quote, y)
  } else {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_600)
    const note = doc.splitTextToSize(
      'Esta modalidade apresenta valores unitários de referência, sem quantitativo de colaboradores e sem total global.',
      CONTENT_WIDTH,
    ) as string[]
    if (y > PAGE_HEIGHT - 40) y = newPage()
    doc.text(note, MARGIN, y)
    y += note.length * 3.5 + 4
  }

  if (quote.discountReason.trim() && quote.pricingMode === 'quantitative') {
    y = paragraph(doc, `Justificativa do desconto: ${quote.discountReason}`, y, { size: 8 })
  }

  y = drawPrograms(doc, quote, settings, logoDataUrl, y, newPage)

  if (quote.billingTerms.trim() || quote.paymentMethods.length > 0) {
    if (y > PAGE_HEIGHT - 55) y = newPage()
    y = sectionTitle(doc, 'Condições comerciais', y)
    const paymentLabel = quote.paymentMethods
      .map((method) => ({ cash: 'À vista', pix: 'Pix', invoice: 'Faturamento' })[method])
      .join(' / ')
    if (paymentLabel) y = paragraph(doc, `Formas de pagamento: ${paymentLabel}`, y, { size: 8.5 })
    if (quote.billingTerms.trim()) y = paragraph(doc, quote.billingTerms, y, { size: 8.5 })
    if (quote.specialConditions.trim()) y = paragraph(doc, quote.specialConditions, y, { size: 8.5 })
    y += 1
  }

  if (quote.notes.trim() || quote.additionalNotes.trim()) {
    if (y > PAGE_HEIGHT - 55) y = newPage()
    y = sectionTitle(doc, 'Observações', y)
    if (quote.notes.trim()) y = paragraph(doc, quote.notes, y, { size: 8.5 })
    if (quote.additionalNotes.trim()) y = paragraph(doc, quote.additionalNotes, y, { size: 8.5 })
    y += 1
  }

  if (quote.serviceHours.trim() || quote.schedulingPhone.trim() || quote.schedulingEmail.trim()) {
    if (y > PAGE_HEIGHT - 50) y = newPage()
    y = sectionTitle(doc, 'Agendamento', y)
    const contact = [
      quote.schedulingPhone ? `Telefone: ${quote.schedulingPhone}` : '',
      quote.schedulingEmail ? `E-mail: ${quote.schedulingEmail}` : '',
    ]
      .filter(Boolean)
      .join('   ·   ')
    const lines = [
      quote.serviceHours ? `Horário de atendimento: ${quote.serviceHours}` : '',
      contact,
    ].filter(Boolean)
    for (const line of lines) y = paragraph(doc, line, y, { size: 8.5 })
    y += 1
  }

  if (y > PAGE_HEIGHT - 38) y = newPage()
  y += 4
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_600)
  doc.text(`Santarém/PA, ${formatDate(quote.issueDate)}.`, MARGIN, y)
  y += 12
  doc.setDrawColor(...SLATE_400)
  doc.setLineWidth(0.3)
  const lineWidth = 70
  doc.line(MARGIN, y, MARGIN + lineWidth, y)
  doc.line(PAGE_WIDTH - MARGIN - lineWidth, y, PAGE_WIDTH - MARGIN, y)
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_600)
  doc.text(settings.companyName, MARGIN, y + 4)
  doc.text('Cliente / responsável', PAGE_WIDTH - MARGIN - lineWidth, y + 4)

  drawInstitutionalPage(doc, quote, settings, newPage)
  drawFooters(doc, settings)

  return doc
}

export function downloadExamQuotePdf(quote: ExamQuote, settings: ExamQuoteSettings): string {
  const doc = generateExamQuotePdf(quote, settings)
  const fileName = examQuotePdfFileName(quote)
  doc.save(fileName)
  return fileName
}
