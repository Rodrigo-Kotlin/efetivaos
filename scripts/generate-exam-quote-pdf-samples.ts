import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { buildInitialStore } from '@/features/exam-quotes/repository/local-repository'
import { generateExamQuotePdf, examQuotePdfFileName } from '@/features/exam-quotes/pdf/exam-quote-pdf'
import type { ExamQuote } from '@/features/exam-quotes/types'

const output = new URL('../artifacts/exam-quotes-02-homologation/pdf/', import.meta.url)
await mkdir(output, { recursive: true })
const directory = fileURLToPath(output)

const store = buildInitialStore()
const settings = store.settings
const byId = new Map(store.quotes.map((quote) => [quote.id, quote]))

function requireQuote(id: string): ExamQuote {
  const quote = byId.get(id)
  if (!quote) throw new Error(`Seed quote ${id} not found`)
  return quote
}

// Long multi-page list derived from the quantitative seed.
const base = requireQuote('quote-demo-003')
const longQuote: ExamQuote = {
  ...base,
  id: 'quote-demo-long',
  number: `ORC-LONGO-${new Date().getFullYear()}-0001`,
  items: Array.from({ length: 58 }, (_, index) => {
    const template = base.items[index % base.items.length]
    return {
      ...template,
      id: `long-item-${index + 1}`,
      code: `EXA-${String(index + 1).padStart(3, '0')}`,
      description: `${template.description} — variação ${index + 1}`,
      quantity: (index % 4) + 1,
      sortOrder: index,
    }
  }),
}

const samples: Array<{ name: string; quote: ExamQuote; note: string }> = [
  { name: '01-poucos-exames-tabela-unitaria', quote: requireQuote('quote-demo-002'), note: 'MODO A, poucos exames' },
  { name: '02-orcamento-quantitativo-com-programas', quote: requireQuote('quote-demo-003'), note: 'MODO B, quantitativo + programas SST' },
  { name: '03-programas-sst', quote: requireQuote('quote-demo-001'), note: 'MODO B, programas SST' },
  { name: '04-tabela-completa', quote: requireQuote('quote-demo-005'), note: 'MODO A, tabela completa' },
  { name: '05-lista-longa-multipagina', quote: longQuote, note: '58 itens, várias páginas' },
]

const manifest: Array<{ file: string; pages: number; note: string; number: string }> = []

for (const sample of samples) {
  const doc = generateExamQuotePdf(sample.quote, settings)
  const bytes = doc.output('arraybuffer')
  const file = `${sample.name}.pdf`
  await writeFile(`${directory}/${file}`, Buffer.from(bytes))
  manifest.push({ file, pages: doc.getNumberOfPages(), note: sample.note, number: sample.quote.number })
}

const expectedName = examQuotePdfFileName(requireQuote('quote-demo-003'))
await writeFile(`${directory}/manifest.json`, JSON.stringify({ generatedAt: new Date().toISOString(), expectedName, manifest }, null, 2))
console.log(JSON.stringify({ directory, manifest }, null, 2))
