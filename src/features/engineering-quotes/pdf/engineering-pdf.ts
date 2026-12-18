import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

import { formatCents } from '@/features/engineering-quotes/lib/format'
import { pricingModeLabel } from '@/features/engineering-quotes/pricing/calculator'
import letterheadInline from './assets/engineering-letterhead-2025.webp?inline'
import type { EngineeringPdfDocument } from './types'

const GREEN: [number, number, number] = [11, 107, 58]
const LIGHT_GREEN: [number, number, number] = [166, 206, 57]
const SLATE_900: [number, number, number] = [15, 23, 42]
const SLATE_600: [number, number, number] = [71, 85, 105]
const SLATE_400: [number, number, number] = [148, 163, 184]
const SLATE_100: [number, number, number] = [226, 232, 240]
const WHITE: [number, number, number] = [255, 255, 255]

export const ENGINEERING_A4 = {
  width: 210,
  height: 297,
  marginTop: 43,
  marginLeft: 23,
  marginRight: 19,
  marginBottom: 29,
  contentTop: 43,
  contentBottom: 268,
}

export const ENGINEERING_LETTERHEAD_ASSET = letterheadInline

type JsPdfWithTable = jsPDF & { lastAutoTable?: { finalY?: number } }
export type EngineeringPdfRenderOptions = { background?: 'official' | 'neutral' }
const backgroundPages = new WeakMap<object, Set<number>>()

function drawNeutralFrame(doc: jsPDF, title: string): void {
  doc.setFillColor(...GREEN)
  doc.rect(0, 0, ENGINEERING_A4.width, 4, 'F')
  doc.setFillColor(...LIGHT_GREEN)
  doc.rect(0, 4, ENGINEERING_A4.width, 1.2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...GREEN)
  doc.text('ENGENHARIA SST', ENGINEERING_A4.marginLeft, 15)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...SLATE_600)
  doc.text('PRÉVIA DEMONSTRATIVA · SEM VALIDADE COMERCIAL', ENGINEERING_A4.width - ENGINEERING_A4.marginRight, 15, { align: 'right' })
  doc.setDrawColor(...SLATE_100)
  doc.setLineWidth(0.3)
  doc.line(ENGINEERING_A4.marginLeft, 21, ENGINEERING_A4.width - ENGINEERING_A4.marginRight, 21)
  doc.setFontSize(7)
  doc.setTextColor(...SLATE_400)
  doc.text(title.slice(0, 100), ENGINEERING_A4.marginLeft, 26)
}

function drawPageBackground(doc: jsPDF, title: string, options: EngineeringPdfRenderOptions): void {
  const page = currentPageNumber(doc)
  if (options.background === 'neutral') {
    drawNeutralFrame(doc, title)
  } else {
    doc.addImage(ENGINEERING_LETTERHEAD_ASSET, 'WEBP', 0, 0, ENGINEERING_A4.width, ENGINEERING_A4.height)
  }
  const pages = backgroundPages.get(doc) ?? new Set<number>()
  pages.add(page)
  backgroundPages.set(doc, pages)
}

function ensurePageBackground(doc: jsPDF, title: string, options: EngineeringPdfRenderOptions): void {
  const page = currentPageNumber(doc)
  if (!backgroundPages.get(doc)?.has(page)) drawPageBackground(doc, title, options)
}

function currentPageNumber(doc: jsPDF): number {
  const internal = doc.internal as jsPDF['internal'] & { getCurrentPageInfo?: () => { pageNumber: number } }
  return internal.getCurrentPageInfo?.().pageNumber ?? doc.getNumberOfPages()
}

function drawFooter(doc: jsPDF, institutionName: string, contact: string, options: EngineeringPdfRenderOptions): void {
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    if (options.background === 'neutral') {
      doc.setDrawColor(...SLATE_100)
      doc.setLineWidth(0.3)
      doc.line(ENGINEERING_A4.marginLeft, 274, ENGINEERING_A4.width - ENGINEERING_A4.marginRight, 274)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...SLATE_600)
      doc.text([institutionName, contact].filter(Boolean).join(' · '), ENGINEERING_A4.marginLeft, 282)
    }
    doc.setTextColor(...SLATE_400)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(`Página ${page} de ${pages}`, ENGINEERING_A4.width - ENGINEERING_A4.marginRight, 287, { align: 'right' })
  }
}

function lineHeight(size: number): number {
  return size * 0.45
}

function drawParagraph(doc: jsPDF, text: string, y: number, newPage: () => number, size = 9, color: [number, number, number] = SLATE_600): number {
  if (!text.trim()) return y
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(size)
  doc.setTextColor(...color)
  const lines = doc.splitTextToSize(text, ENGINEERING_A4.width - ENGINEERING_A4.marginLeft - ENGINEERING_A4.marginRight) as string[]
  const height = lineHeight(size)
  while (lines.length > 0) {
    if (y > ENGINEERING_A4.contentBottom - height) y = newPage()
    const availableLines = Math.max(1, Math.floor((ENGINEERING_A4.contentBottom - y - 2) / height))
    const chunk = lines.splice(0, availableLines)
    doc.text(chunk, ENGINEERING_A4.marginLeft, y)
    y += chunk.length * height + (lines.length > 0 ? 1 : 3)
    if (lines.length > 0) y = newPage()
  }
  return y
}

function drawSectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...GREEN)
  doc.text(title, ENGINEERING_A4.marginLeft, y)
  doc.setDrawColor(...LIGHT_GREEN)
  doc.setLineWidth(0.6)
  doc.line(ENGINEERING_A4.marginLeft, y + 1.5, ENGINEERING_A4.marginLeft + Math.min(42, Math.max(18, title.length * 1.5)), y + 1.5)
  return y + 7
}

function drawSection(doc: jsPDF, title: string, content: string, y: number, newPage: () => number): number {
  if (!content.trim()) return y
  const firstLineHeight = lineHeight(9)
  const firstLineSpace = 7 + firstLineHeight + 3
  if (y + firstLineSpace > ENGINEERING_A4.contentBottom) y = newPage()
  y = drawSectionTitle(doc, title, y)
  return drawParagraph(doc, content, y, newPage)
}

function drawKeyValues(doc: jsPDF, values: Array<[string, string]>, y: number, newPage: () => number, renderOptions: EngineeringPdfRenderOptions, compact = false): number {
  const rows = values.filter(([, value]) => value.trim())
  if (rows.length === 0) return y
  if (y > ENGINEERING_A4.contentBottom - 12) y = newPage()
  autoTable(doc, {
    startY: y,
    body: rows,
    theme: 'grid',
    tableWidth: 148,
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: compact ? 1.6 : 2.5, textColor: SLATE_600, lineColor: SLATE_100, lineWidth: 0.15 },
    columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold', textColor: SLATE_900 }, 1: { cellWidth: 100 } },
    margin: { left: ENGINEERING_A4.marginLeft, right: ENGINEERING_A4.marginRight, top: ENGINEERING_A4.contentTop, bottom: ENGINEERING_A4.marginBottom },
    willDrawPage: () => ensurePageBackground(doc, 'Dados estruturados', renderOptions),
  })
  return ((doc as JsPdfWithTable).lastAutoTable?.finalY ?? y) + 7
}

function drawServicesTable(doc: jsPDF, document: EngineeringPdfDocument, y: number, newPage: () => number, renderOptions: EngineeringPdfRenderOptions): number {
  if (document.services.length === 0) return y
  if (y > ENGINEERING_A4.contentBottom - 16) y = newPage()
  autoTable(doc, {
    startY: y,
    head: [['Serviço', 'Unidade', 'Modo', 'Valor líquido']],
    body: document.services.map((service) => [
      service.description,
      service.unit,
      pricingModeLabel(service.mode as Parameters<typeof pricingModeLabel>[0]),
      formatCents(service.netCents),
    ]),
    tableWidth: 148,
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.3, textColor: SLATE_900, lineColor: SLATE_100, lineWidth: 0.15 },
    headStyles: { fillColor: GREEN, textColor: WHITE, fontStyle: 'bold', fontSize: 7.8 },
    alternateRowStyles: { fillColor: [249, 251, 249] },
    columnStyles: { 0: { cellWidth: 53 }, 1: { cellWidth: 22 }, 2: { cellWidth: 43 }, 3: { cellWidth: 30, halign: 'right' } },
    margin: { left: ENGINEERING_A4.marginLeft, right: ENGINEERING_A4.marginRight, top: ENGINEERING_A4.contentTop, bottom: ENGINEERING_A4.marginBottom },
    rowPageBreak: 'avoid',
    willDrawPage: () => ensurePageBackground(doc, document.title, renderOptions),
  })
  return ((doc as JsPdfWithTable).lastAutoTable?.finalY ?? y) + 7
}

function drawInvestment(doc: jsPDF, document: EngineeringPdfDocument, y: number, newPage: () => number, renderOptions: EngineeringPdfRenderOptions): number {
  if (y > ENGINEERING_A4.contentBottom - 20) y = newPage()
  const rows: Array<[string, string]> = [
    ['Subtotal', formatCents(document.commercial.grossCents)],
    ['Descontos por item', formatCents(document.commercial.itemDiscountCents)],
    ['Desconto geral', formatCents(document.commercial.generalDiscountCents)],
    ['Despesas adicionais', formatCents(document.commercial.additionalExpensesCents)],
    ['Tributos informados', formatCents(document.commercial.taxCents)],
    ['TOTAL NEGOCIADO', formatCents(document.commercial.totalCents)],
  ]
  autoTable(doc, {
    startY: y,
    body: rows,
    theme: 'grid',
    tableWidth: 102,
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_600, lineColor: SLATE_100, lineWidth: 0.15 },
    columnStyles: { 0: { cellWidth: 68 }, 1: { cellWidth: 34, halign: 'right' } },
    didParseCell: (data) => {
      if (data.row.index === rows.length - 1) {
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.textColor = GREEN
        data.cell.styles.fillColor = [236, 245, 238]
      }
    },
    margin: { left: ENGINEERING_A4.width - ENGINEERING_A4.marginRight - 122, right: ENGINEERING_A4.marginRight, top: ENGINEERING_A4.contentTop, bottom: ENGINEERING_A4.marginBottom },
    willDrawPage: () => ensurePageBackground(doc, document.title, renderOptions),
  })
  y = ((doc as JsPdfWithTable).lastAutoTable?.finalY ?? y) + 6
  if (document.commercial.initialCents > 0 || document.commercial.monthlyCents > 0) {
    y = drawKeyValues(doc, [
      ['Valor inicial', formatCents(document.commercial.initialCents)],
      ['Valor mensal', formatCents(document.commercial.monthlyCents)],
      ['Valor projetado', formatCents(document.commercial.projectedCents)],
      ['Parcelamento', document.commercial.installmentValuesCents.length
        ? `${document.commercial.installmentValuesCents.length} parcela(s) de ${document.commercial.installmentValuesCents.map(formatCents).join(' · ')}`
        : ''],
    ], y, newPage, renderOptions, true)
  }
  return y
}

export function generateEngineeringPdf(document: EngineeringPdfDocument, options: EngineeringPdfRenderOptions = {}): jsPDF {
  const renderOptions: Required<EngineeringPdfRenderOptions> = {
    background: options.background ?? 'official',
  }
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const statusLabel = document.demonstrative ? 'PRÉVIA DEMONSTRATIVA — SEM VALIDADE COMERCIAL' : `EMITIDA${document.proposalNumber ? ` · ${document.proposalNumber}` : ''}`
  doc.setProperties({
    title: `${document.title}${document.demonstrative ? ' · Prévia demonstrativa' : ''}`,
    subject: 'Proposta técnica e comercial de Engenharia SST',
    author: document.institution.name,
    creator: 'Efetiva OS · Engenharia SST',
    keywords: document.demonstrative ? 'Engenharia SST, prévia demonstrativa' : 'Engenharia SST, proposta emitida',
  })
  drawPageBackground(doc, document.title, renderOptions)
  const newPage = (): number => {
    doc.addPage()
    drawPageBackground(doc, document.title, renderOptions)
    return ENGINEERING_A4.contentTop
  }
  let y = ENGINEERING_A4.contentTop
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.setTextColor(...SLATE_900)
  doc.text(document.title, ENGINEERING_A4.marginLeft, y)
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE_600)
  if (document.client || document.clientUnit) doc.text([document.client && `Cliente: ${document.client}`, document.clientUnit && `Unidade: ${document.clientUnit}`].filter(Boolean).join(' · '), ENGINEERING_A4.marginLeft, y)
  y += 8
  y = drawKeyValues(doc, [
    ...(document.proposalNumber ? [['Proposta', document.proposalNumber] as [string, string]] : []),
    ['Status', statusLabel],
    ...(document.revisionNumber ? [['Revisão', String(document.revisionNumber)] as [string, string]] : []),
  ], y, newPage, renderOptions)
  if (document.structuredFields.length > 0) y = drawKeyValues(doc, document.structuredFields.map((field) => [field.label, field.value]), y, newPage, renderOptions)

  let servicesRendered = false
  for (const section of document.sections) {
    if (!servicesRendered && ['services', 'investment', 'monthly-fee'].includes(section.key)) {
      y = drawSectionTitle(doc, 'Serviços contratados', y > ENGINEERING_A4.contentBottom - 16 ? newPage() : y)
      y = drawServicesTable(doc, document, y, newPage, renderOptions)
      servicesRendered = true
    }
    y = drawSection(doc, section.title, section.content, y, newPage)
    if (['investment', 'monthly-fee'].includes(section.key)) y = drawInvestment(doc, document, y, newPage, renderOptions)
  }
  if (!servicesRendered && document.services.length) {
    y = drawSectionTitle(doc, 'Serviços contratados', y > ENGINEERING_A4.contentBottom - 16 ? newPage() : y)
    y = drawServicesTable(doc, document, y, newPage, renderOptions)
  }

  const conditions = [
    ['Validade', document.conditions.validity],
    ['Pagamento', document.conditions.payment],
    ['Inclusões', document.conditions.inclusions],
    ['Logística e despesas', document.conditions.logistics],
  ] as Array<[string, string]>
  if (conditions.some(([, value]) => value.trim())) {
    if (!document.sections.some((section) => /condições comerciais/i.test(section.title))) {
      y = drawSectionTitle(doc, 'Condições comerciais', y > ENGINEERING_A4.contentBottom - 12 ? newPage() : y)
    }
    y = drawKeyValues(doc, conditions, y, newPage, renderOptions)
  }
  if (document.premises.trim()) y = drawSection(doc, 'Premissas e exclusões', document.premises, y, newPage)
  if (document.schedule.trim()) y = drawSection(doc, 'Cronograma', document.schedule, y, newPage)
  if (document.responsibilities.length > 0) {
    y = drawSectionTitle(doc, 'Responsáveis configurados', y > ENGINEERING_A4.contentBottom - 12 ? newPage() : y)
  }
  if (document.responsibilities.length > 0) {
    y = drawKeyValues(doc, document.responsibilities.map((person) => [person.role, [person.name, person.registration].filter(Boolean).join(' · ')]), y, newPage, renderOptions)
    if (y > ENGINEERING_A4.contentBottom - 32) y = newPage()
    y += 8
    for (const person of document.responsibilities) {
      doc.setDrawColor(...SLATE_400)
      doc.line(ENGINEERING_A4.marginLeft, y, ENGINEERING_A4.marginLeft + 66, y)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...SLATE_600)
      doc.text(person.name, ENGINEERING_A4.marginLeft, y + 4)
      y += 15
    }
  }
  drawFooter(doc, document.institution.name, document.institution.contact, renderOptions)
  return doc
}

export function engineeringPdfFileName(document: Pick<EngineeringPdfDocument, 'title'> & Partial<Pick<EngineeringPdfDocument, 'demonstrative'>>): string {
  const slug = document.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase() || 'PROPOSTA'
  return `ENGENHARIA-${'demonstrative' in document && document.demonstrative === false ? 'EMITIDA' : 'PREVIA'}-${slug}.pdf`
}

export function downloadEngineeringPdf(document: EngineeringPdfDocument): string {
  const fileName = engineeringPdfFileName(document)
  generateEngineeringPdf(document).save(fileName)
  return fileName
}
