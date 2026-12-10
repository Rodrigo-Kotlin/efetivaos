import { mkdir, readdir, writeFile } from 'node:fs/promises'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

const pdfDir = new URL('../artifacts/exam-quotes-02-homologation/pdf/', import.meta.url)
const outFile = new URL('../artifacts/exam-quotes-02-homologation/pdf-text-report.json', import.meta.url)
await mkdir(new URL('../artifacts/exam-quotes-02-homologation/', import.meta.url), { recursive: true })
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).href

const files = (await readdir(pdfDir)).filter((name) => name.endsWith('.pdf')).sort()
const report = []
const requiredFragments = [
  'EFETIVA',
  'ORÇAMENTO',
  'Santarém',
  'Página',
  'Validade',
  'Pagamento',
]

for (const file of files) {
  const document = await pdfjs.getDocument({ url: new URL(file, pdfDir).href, useWorkerFetch: false, isEvalSupported: false }).promise
  const pages = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const content = await page.getTextContent()
    const text = content.items.filter((item) => 'str' in item).map((item) => item.str).join(' ')
    pages.push({ page: pageNumber, chars: text.length, text })
  }
  const combined = pages.map((page) => page.text).join('\n')
  const missing = requiredFragments.filter((fragment) => !combined.toUpperCase().includes(fragment.toUpperCase()))
  const pageNumbering = pages.map((page) => {
    const match = page.text.match(/Página\s+(\d+)\s+de\s+(\d+)/i)
    return match ? { page: page.page, current: Number(match[1]), total: Number(match[2]) } : null
  })
  report.push({ file, pages: document.numPages, missing, pageNumbering, pageText: pages })
}

await writeFile(outFile, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report.map(({ file, pages, missing, pageNumbering }) => ({ file, pages, missing, pageNumbering })), null, 2))
