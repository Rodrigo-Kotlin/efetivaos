import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { createCanvas } from '@napi-rs/canvas'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

const pdfDir = new URL('../artifacts/exam-quotes-02-homologation/pdf/', import.meta.url)
const pngDir = new URL('../artifacts/exam-quotes-02-homologation/pdf-png/', import.meta.url)
await mkdir(pngDir, { recursive: true })

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).href

const files = (await readdir(pdfDir)).filter((name) => name.endsWith('.pdf')).sort()
const report = []

for (const file of files) {
  const document = await pdfjs.getDocument({ url: new URL(file, pdfDir).href, useWorkerFetch: false, isEvalSupported: false }).promise
  const pages = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1.6 })
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
    const context = canvas.getContext('2d')
    await page.render({ canvasContext: context, viewport, canvas }).promise
    const pngName = `${file.replace(/\.pdf$/, '')}-p${pageNumber}.png`
    await writeFile(new URL(pngName, pngDir), canvas.toBuffer('image/png'))

    const content = await page.getTextContent()
    const boxes = []
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue
      const tx = pdfjs.Util.transform(viewport.transform, item.transform)
      const height = Math.hypot(tx[2], tx[3]) || 10
      const width = item.width * viewport.scale
      boxes.push({ text: item.str, x: tx[4], y: tx[5] - height, width, height })
    }

    const overlaps = []
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i]
        const b = boxes[j]
        const area = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
          Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
        const minArea = Math.min(a.width * a.height, b.width * b.height)
        if (minArea > 0 && area / minArea > 0.35) {
          overlaps.push({ a: a.text, b: b.text, ratio: Number((area / minArea).toFixed(2)) })
        }
      }
    }

    const overflow = boxes
      .filter((box) => box.x + box.width > viewport.width - 8 || box.x < 8 || box.y < 8 || box.y + box.height > viewport.height - 8)
      .map((box) => box.text)

    pages.push({ page: pageNumber, png: pngName, textBoxes: boxes.length, overlaps: overlaps.slice(0, 20), overflow: overflow.slice(0, 20) })
  }
  report.push({ file, pages: document.numPages, checks: pages })
}

await writeFile(new URL('../artifacts/exam-quotes-02-homologation/pdf-render-report.json', import.meta.url), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
