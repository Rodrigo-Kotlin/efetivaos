import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createCanvas } from '@napi-rs/canvas'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

const pdfDir = new URL('../artifacts/exam-quotes-letterhead/pdf/', import.meta.url)
const pngDir = new URL('../artifacts/exam-quotes-letterhead/pages/', import.meta.url)
await mkdir(pngDir, { recursive: true })

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).href

const fontsDirectory = new URL('../node_modules/pdfjs-dist/standard_fonts/', import.meta.url)
const fontServer = createServer(async (request, response) => {
  const name = request.url?.replace(/^\/fonts\//, '') ?? ''
  if (!/^[A-Za-z0-9_.-]+\.ttf$/.test(name)) {
    response.writeHead(404).end()
    return
  }
  try {
    const data = await readFile(new URL(name, fontsDirectory))
    response.writeHead(200, { 'Content-Type': 'font/ttf', 'Access-Control-Allow-Origin': '*' }).end(data)
  } catch {
    response.writeHead(404).end()
  }
})
await new Promise<void>((resolve) => fontServer.listen(0, '127.0.0.1', resolve))
const fontPort = (fontServer.address() as { port: number }).port

const files = (await readdir(pdfDir)).filter((name) => name.endsWith('.pdf')).sort()
const report = []

for (const file of files) {
  const document = await pdfjs.getDocument({
    url: new URL(file, pdfDir).href,
    standardFontDataUrl: `http://127.0.0.1:${fontPort}/fonts/`,
    useWorkerFetch: false,
    isEvalSupported: false,
  }).promise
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
    const text = content.items
      .filter((item): item is typeof item & { str: string } => 'str' in item)
      .map((item) => item.str)
      .join(' ')
    const boxes = content.items.filter((item) => 'str' in item && item.str.trim()).length
    const topLeft = context.getImageData(2, 2, 1, 1).data
    const bottomRight = context.getImageData(canvas.width - 3, canvas.height - 3, 1, 1).data
    pages.push({
      page: pageNumber,
      image: `pages/${pngName}`,
      textBoxes: boxes,
      letterheadTextFound: text.includes('ORÇAMENTO DE EXAMES OCUPACIONAIS'),
      backgroundRendered: topLeft[1] > 120 && bottomRight[1] > 120,
      pageSize: { width: Math.round(page.view[2]), height: Math.round(page.view[3]) },
    })
  }
  report.push({ file, pages: document.numPages, checks: pages })
}

await writeFile(
  new URL('../artifacts/exam-quotes-letterhead/render-report.json', import.meta.url),
  JSON.stringify(report, null, 2),
)
fontServer.close()
console.log(JSON.stringify(report, null, 2))
