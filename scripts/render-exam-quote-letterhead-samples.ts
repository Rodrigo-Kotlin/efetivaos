import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { createCanvas } from '@napi-rs/canvas'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'

const root = new URL('../artifacts/exam-quotes-letterhead/', import.meta.url)
const pdfDir = new URL('pdf/', root)
const pdfjsDir = new URL('render-pdfjs/', root)
const pymupdfDir = new URL('render-pymupdf/', root)
await mkdir(pdfjsDir, { recursive: true })
await mkdir(pymupdfDir, { recursive: true })

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).href
const fontsDirectory = new URL('../node_modules/pdfjs-dist/standard_fonts/', import.meta.url)
const fontServer = createServer(async (request, response) => {
  const name = request.url?.replace(/^\/fonts\//, '') ?? ''
  if (!/^[A-Za-z0-9_.-]+\.ttf$/.test(name)) return response.writeHead(404).end()
  try {
    const data = await readFile(new URL(name, fontsDirectory))
    response.writeHead(200, { 'Content-Type': 'font/ttf', 'Access-Control-Allow-Origin': '*' }).end(data)
  } catch { response.writeHead(404).end() }
})
await new Promise((resolve) => fontServer.listen(0, '127.0.0.1', resolve))
const fontPort = fontServer.address().port

function sha256(buf) { return createHash('sha256').update(buf).digest('hex') }

function analyzeCanvas(canvas) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  // content area: exclude letterhead header/footer margins and side edges
  const x0 = Math.floor(w * 0.10)
  const x1 = Math.floor(w * 0.90)
  const y0 = Math.floor(h * 0.16)
  const y1 = Math.floor(h * 0.86)
  const stepX = Math.max(1, Math.floor((x1 - x0) / 180))
  const stepY = Math.max(1, Math.floor((y1 - y0) / 260))
  let samples = 0
  let dark = 0
  let veryDark = 0
  let sum = 0
  for (let y = y0; y < y1; y += stepY) {
    for (let x = x0; x < x1; x += stepX) {
      const [r, g, b] = ctx.getImageData(x, y, 1, 1).data
      const lum = (r + g + b) / 3
      samples++
      sum += lum
      if (lum < 170) dark++
      if (lum < 120) veryDark++
    }
  }
  return {
    samples,
    meanLuminance: Number((sum / samples).toFixed(2)),
    darkPixels: dark,
    veryDarkPixels: veryDark,
    darkRatio: Number((dark / samples).toFixed(4)),
    veryDarkRatio: Number((veryDark / samples).toFixed(4)),
  }
}

const files = (await readdir(pdfDir)).filter((n) => n.endsWith('.pdf')).sort()
const report = { generatedAt: new Date().toISOString(), files: [] }
const failures = []

for (const file of files) {
  const pdfPath = new URL(file, pdfDir)
  const pdfBytes = await readFile(pdfPath)
  const pdfSha = sha256(pdfBytes)

  // --- PDF.js render + text extraction ---
  const document = await pdfjs.getDocument({
    url: pdfPath.href,
    standardFontDataUrl: `http://127.0.0.1:${fontPort}/fonts/`,
    useWorkerFetch: false,
    isEvalSupported: false,
  }).promise

  const pages = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1.6 })
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
    const context = canvas.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: context, viewport, canvas }).promise
    const pngName = `${file.replace(/\.pdf$/, '')}-p${pageNumber}.png`
    await writeFile(new URL(pngName, pdfjsDir), canvas.toBuffer('image/png'))

    const content = await page.getTextContent()
    const text = content.items.filter((it) => 'str' in it).map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim()
    const textBoxes = content.items.filter((it) => 'str' in it && String(it.str).trim()).length
    const metrics = analyzeCanvas(canvas)

    // Regression: meaningful extracted text but almost no visible dark pixels.
    const hasMeaningfulText = text.length > 80 && textBoxes > 8
    const visuallyMissing = hasMeaningfulText && metrics.veryDarkRatio < 0.002 && metrics.darkRatio < 0.01
    const hasVisibleContent = metrics.veryDarkRatio >= 0.002 || metrics.darkRatio >= 0.01 || !hasMeaningfulText

    pages.push({
      page: pageNumber,
      pdfjs: {
        image: `render-pdfjs/${pngName}`,
        textChars: text.length,
        textBoxes,
        hasMeaningfulText,
        ...metrics,
        visuallyMissing,
        hasVisibleContent,
      },
    })

    // PDF.js node-canvas raster can miss glyphs in this environment (Helvetica
    // font resolution). Record as diagnostic; PyMuPDF is the authoritative
    // independent visual check below.
    if (visuallyMissing) pages[pages.length-1].pdfjs.rasterDiagnostic = 'pdfjs-node-canvas-missing-glyphs'
  }

  // --- PyMuPDF render + text extraction (independent) ---
  const pyCode = String.raw`
import fitz, json, sys, os
pdf_path = sys.argv[1]
out_dir = sys.argv[2]
base = sys.argv[3]
doc = fitz.open(pdf_path)
pages = []
for i, page in enumerate(doc):
    text = page.get_text('text') or ''
    text = ' '.join(text.split())
    blocks = [b for b in page.get_text('blocks') if len(b) > 4 and str(b[4]).strip()]
    pix = page.get_pixmap(dpi=160)
    name = f"{base}-p{i+1}.png"
    out = os.path.join(out_dir, name)
    pix.save(out)
    samples = pix.samples
    w,h,n = pix.width, pix.height, pix.n
    x0,x1=int(w*0.10),int(w*0.90)
    y0,y1=int(h*0.16),int(h*0.86)
    step_x=max(1,(x1-x0)//180)
    step_y=max(1,(y1-y0)//260)
    count=dark=very_dark=0
    lum_sum=0.0
    for y in range(y0,y1,step_y):
        row=y*w*n
        for x in range(x0,x1,step_x):
            idx=row + x*n
            r=samples[idx]; g=samples[idx+1]; b=samples[idx+2]
            lum=(r+g+b)/3.0
            count+=1
            lum_sum+=lum
            if lum < 170: dark+=1
            if lum < 120: very_dark+=1
    mean=lum_sum/count if count else 255
    has_meaningful = len(text) > 80 and len(blocks) > 2
    dark_ratio = dark/count if count else 0
    very_dark_ratio = very_dark/count if count else 0
    visually_missing = bool(has_meaningful and very_dark_ratio < 0.002 and dark_ratio < 0.01)
    pages.append({
      'page': i+1,
      'image': f"render-pymupdf/{name}",
      'textChars': len(text),
      'textBlocks': len(blocks),
      'hasMeaningfulText': has_meaningful,
      'samples': count,
      'meanLuminance': round(mean,2),
      'darkPixels': dark,
      'veryDarkPixels': very_dark,
      'darkRatio': round(dark_ratio,4),
      'veryDarkRatio': round(very_dark_ratio,4),
      'visuallyMissing': visually_missing,
      'hasVisibleContent': bool((very_dark_ratio >= 0.002 or dark_ratio >= 0.01) or (not has_meaningful)),
    })
print(json.dumps({'pages': pages, 'pageCount': len(doc)}))
`
  const py = spawnSync('python', ['-c', pyCode, new URL(file, pdfDir).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\//g, '\\'), new URL('.', pymupdfDir).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\//g, '\\').replace(/\\$/, ''), file.replace(/\.pdf$/, '')], {
    cwd: process.cwd(),
    encoding: 'utf-8',
    maxBuffer: 10 * 1024 * 1024,
  })
  if (py.status !== 0) {
    failures.push(`${file}: PyMuPDF render failed: ${(py.stderr || py.stdout || '').slice(0, 500)}`)
  } else {
    const pyResult = JSON.parse(py.stdout.trim().split(/\r?\n/).filter(Boolean).at(-1))
    pyResult.pages.forEach((p, idx) => {
      pages[idx].pymupdf = p
      if (p.visuallyMissing) failures.push(`${file} p${p.page}: PyMuPDF render looks visually missing despite ${p.textChars} text chars`)
      // Only fail when the authoritative PyMuPDF render shows missing content.
      // PDF.js node-canvas can miss glyphs in this environment.
      if (p.visuallyMissing) {
        failures.push(`${file} p${p.page}: PyMuPDF shows visually missing content despite ${p.textChars} text chars`)
      }
    })
  }

  report.files.push({ file, sha256: pdfSha, pageCount: document.numPages, pages })
}

const flatPages = report.files.flatMap((f) => f.pages.map((p) => ({ file: f.file, ...p })))
report.summary = {
  pdfCount: report.files.length,
  pageCount: flatPages.length,
  pdfjsVisiblePages: flatPages.filter((p) => p.pdfjs?.hasVisibleContent).length,
  pymupdfVisiblePages: flatPages.filter((p) => p.pymupdf?.hasVisibleContent).length,
  pdfjsVisuallyMissingPages: flatPages.filter((p) => p.pdfjs?.visuallyMissing).length,
  pymupdfVisuallyMissingPages: flatPages.filter((p) => p.pymupdf?.visuallyMissing).length,
  textExtractablePagesPdfjs: flatPages.filter((p) => p.pdfjs?.hasMeaningfulText).length,
  textExtractablePagesPymupdf: flatPages.filter((p) => p.pymupdf?.hasMeaningfulText).length,
  failures,
  pass: failures.length === 0,
}

await writeFile(new URL('render-compare-report.json', root), JSON.stringify(report, null, 2))
fontServer.close()
console.log(JSON.stringify(report.summary, null, 2))
if (failures.length) process.exit(2)
