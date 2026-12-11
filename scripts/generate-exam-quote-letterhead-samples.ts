import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { buildInitialStore } from '@/features/exam-quotes/repository/local-repository'
import { generateExamQuotePdf, examQuotePdfFileName } from '@/features/exam-quotes/pdf/exam-quote-pdf'
import type { ExamQuote } from '@/features/exam-quotes/types'

const output = new URL('../artifacts/exam-quotes-letterhead/pdf/', import.meta.url)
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

const base = requireQuote('quote-demo-003')
const longQuote: ExamQuote = {
  ...base,
  id: 'quote-letterhead-long',
  number: `ORC-LONGO-${new Date().getFullYear()}-0001`,
  items: Array.from({ length: 58 }, (_, index) => {
    const template = base.items[index % base.items.length]
    return {
      ...template,
      id: `letterhead-long-item-${index + 1}`,
      code: `EXA-${String(index + 1).padStart(3, '0')}`,
      description: `${template.description} — variação ${index + 1}`,
      quantity: (index % 4) + 1,
      sortOrder: index,
    }
  }),
}

const samples: Array<{ file: string; quote: ExamQuote; note: string }> = [
  { file: '01-modo-a-tabela-unitaria.pdf', quote: requireQuote('quote-demo-002'), note: 'Modo A — tabela unitária' },
  { file: '02-modo-b-orcamento-quantitativo.pdf', quote: requireQuote('quote-demo-003'), note: 'Modo B — orçamento quantitativo' },
  { file: '03-programas-sst-opcionais.pdf', quote: requireQuote('quote-demo-001'), note: 'Programas SST opcionais' },
  { file: '04-proposta-extensa-multipaginas.pdf', quote: longQuote, note: 'Proposta extensa com múltiplas páginas' },
]

const manifest = []
for (const sample of samples) {
  const doc = generateExamQuotePdf(sample.quote, settings, 'official_letterhead')
  await writeFile(`${directory}/${sample.file}`, Buffer.from(doc.output('arraybuffer')))
  manifest.push({
    file: sample.file,
    pages: doc.getNumberOfPages(),
    note: sample.note,
    quoteNumber: sample.quote.number,
    suggestedDownloadName: examQuotePdfFileName(sample.quote),
  })
}

await writeFile(
  `${directory}/manifest.json`,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      sourceAsset: 'assets/exam-quotes/letterhead/efetiva-timbre-a4-original.jpg',
      model: 'official_letterhead',
      samples: manifest,
    },
    null,
    2,
  ),
)
console.log(JSON.stringify({ directory, samples: manifest }, null, 2))
