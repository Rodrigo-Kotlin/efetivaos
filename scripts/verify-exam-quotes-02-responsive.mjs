import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const outFile = new URL('../artifacts/exam-quotes-02-homologation/responsive-report.json', import.meta.url)
await mkdir(new URL('../artifacts/exam-quotes-02-homologation/', import.meta.url), { recursive: true })

const baseUrl = process.env.EXAM_QUOTES_BASE_URL ?? 'http://127.0.0.1:5199'
const userId = '11111111-1111-1111-1111-111111111111'
const future = Math.floor(Date.now() / 1000) + 60 * 60 * 8
const session = {
  access_token: 'demo-access-token',
  token_type: 'bearer',
  expires_in: 60 * 60 * 8,
  expires_at: future,
  refresh_token: 'demo-refresh-token',
  user: {
    id: userId,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'comercial@efetiva.test',
    phone: '',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { full_name: 'Comercial Demonstração' },
    identities: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
}
const profile = {
  id: userId,
  full_name: 'Comercial Demonstração',
  role: 'admin',
  active: true,
  created_at: new Date().toISOString(),
  created_by: null,
  updated_at: new Date().toISOString(),
  updated_by: null,
}

const browser = await chromium.launch({ headless: true })
const report = []
const scenarios = [
  { name: 'desktop', width: 1440, height: 960 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
]
const routes = [
  { name: 'lista', path: '/comercial/orcamentos-exames', heading: /Orçamentos de Exames/ },
  { name: 'novo', path: '/comercial/orcamentos-exames/novo', heading: /Novo orçamento de exames/ },
  { name: 'previa', path: '/comercial/orcamentos-exames/quote-demo-003/previa', heading: /Prévia ORC-EX-/ },
]

for (const scenario of scenarios) {
  const context = await browser.newContext({ viewport: { width: scenario.width, height: scenario.height } })
  await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), ['efetiva-os-auth', JSON.stringify(session)])
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('https://demo.supabase.co/**', (route) => {
    const url = route.request().url()
    if (url.includes('/rest/v1/profiles')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) })
    if (url.includes('/auth/v1/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: session.user }) })
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  })

  for (const route of routes) {
    await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { name: route.heading }).first().waitFor()
    await page.waitForTimeout(300)
    const metrics = await page.evaluate(() => {
      const root = document.documentElement
      const notice = Array.from(document.querySelectorAll('[role="status"]')).find((node) => node.textContent?.includes('Modo demonstração local'))
      const table = document.querySelector('table')
      return {
        innerWidth: window.innerWidth,
        scrollWidth: root.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        horizontalOverflow: root.scrollWidth > window.innerWidth + 1,
        demoNoticeVisible: Boolean(notice && notice.getBoundingClientRect().height > 0),
        tableVisible: Boolean(table && table.getBoundingClientRect().width > 0),
        pageHeight: root.scrollHeight,
      }
    })
    report.push({ viewport: scenario.name, route: route.name, ...metrics, errors })
  }
  await context.close()
}

await browser.close()
await writeFile(outFile, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
