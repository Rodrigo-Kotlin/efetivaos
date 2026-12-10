// Inspects the official Transglobal reference PDF supplied by the owner.
// The file is copied into artifacts/exam-quotes-03-reference/ and is used only
// for structural/visual comparison. No real client data is extracted into
// seeds or tests.
import { mkdir, writeFile } from 'node:fs/promises'
import { createCanvas } from '@napi-rs/canvas'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

const source = new URL('../artifacts/exam-quotes-03-reference/reference-transglobal-087-26.pdf', import.meta.url)
const outFile = new URL('../artifacts/exam-quotes-03-reference/reference-text-report.json', import.meta.url)
const pngDir = new URL('../artifacts/exam-quotes-03-reference/pdf-png/', import.meta.url)
await mkdir(pngDir, { recursive: true })

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).href

const document = await pdfjs.getDocument({ url: source.href, useWorkerFetch: false, isEvalSupported: false }).promise
const pages = []
for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
  const page = await document.getPage(pageNumber)
  const content = await page.getTextContent()
  const text = content.items.filter((item) => 'str' in item).map((item) => item.str).join(' ')
  const viewport = page.getViewport({ scale: 1 })
  const renderViewport = page.getViewport({ scale: 1.6 })
  const canvas = createCanvas(Math.ceil(renderViewport.width), Math.ceil(renderViewport.height))
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: renderViewport, canvas }).promise
  await writeFile(new URL(`reference-p${pageNumber}.png`, pngDir), canvas.toBuffer('image/png'))
  pages.push({
    page: pageNumber,
    width: Number(viewport.width.toFixed(0)),
    height: Number(viewport.height.toFixed(0)),
    text,
  })
}

const meta = await document.getMetadata()
const report = {
  file: 'reference-transglobal-087-26.pdf',
  pages: document.numPages,
  metadata: {
    title: meta.info?.Title ?? null,
    author: meta.info?.Author ?? null,
    creator: meta.info?.Creator ?? null,
    producer: meta.info?.Producer ?? null,
  },
  pageSizes: pages.map(({ page, width, height }) => ({ page, width, height })),
  pages: pages.map(({ page, text }) => ({ page, text })),
}

await writeFile(outFile, JSON.stringify(report, null, 2))
for (const { page, text } of pages) {
  console.log(`\n===== PAGE ${page} =====\n${text}`)
}
console.log(`\nPages: ${document.numPages}`)
console.log(JSON.stringify(report.pageSizes))
