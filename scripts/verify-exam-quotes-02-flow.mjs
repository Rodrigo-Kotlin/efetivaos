import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const outDir = new URL('../artifacts/exam-quotes-02-homologation/screens/', import.meta.url)
await mkdir(outDir, { recursive: true })
const outPath = (name) => fileURLToPath(new URL(name, outDir))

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
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } })
await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), ['efetiva-os-auth', JSON.stringify(session)])
const page = await context.newPage()
await page.route('https://demo.supabase.co/**', (route) => {
  const url = route.request().url()
  if (url.includes('/rest/v1/profiles')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) })
  if (url.includes('/auth/v1/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: session.user }) })
  return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
})

const checks = []
async function open(path) {
  await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle' })
}

// Issued proposal revision
await open('/comercial/orcamentos-exames/quote-demo-002')
await page.getByRole('heading', { name: /Orçamento ORC-EX-2026-0002/ }).waitFor()
await page.locator('#revision-reason').fill('Revisão homologada 02')
await page.locator('#title').fill('Proposta de exames ocupacionais — revisão homologada 02')
await page.getByRole('button', { name: 'Salvar revisão' }).click()
await page.getByText(/salva como issued/).waitFor()
checks.push('issued revision saved')
await page.waitForTimeout(500)
await open('/comercial/orcamentos-exames/quote-demo-002/historico')
await page.getByRole('heading', { name: /Histórico de ORC-EX-2026-0002/ }).waitFor()
const revisionText = await page.locator('body').innerText()
if (!revisionText.includes('Revisão homologada 02')) throw new Error('Revision reason missing from history')
checks.push('revision reason visible in history')
await page.screenshot({ path: outPath('16-revisao-emitida-desktop.png'), fullPage: true })

// Draft edit keeps version 1 and the same number
await open('/comercial/orcamentos-exames/quote-demo-001')
await page.getByRole('heading', { name: /Orçamento ORC-EX-2026-0001/ }).waitFor()
await page.locator('#title').fill('Rascunho editado na homologação 02')
await page.getByRole('button', { name: 'Salvar rascunho' }).click()
await page.getByText('Rascunho salvo.').waitFor()
await page.waitForTimeout(500)
const draftText = await page.locator('body').innerText()
if (!draftText.includes('versão 1')) throw new Error('Draft version changed unexpectedly')
checks.push('draft edit kept version 1 and number ORC-EX-2026-0001')
await page.screenshot({ path: outPath('17-rascunho-editado-desktop.png'), fullPage: true })

await browser.close()
console.log(JSON.stringify({ checks }, null, 2))
