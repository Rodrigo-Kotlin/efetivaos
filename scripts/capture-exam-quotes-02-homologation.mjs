import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const output = new URL('../artifacts/exam-quotes-02-homologation/screens/', import.meta.url)
await mkdir(output, { recursive: true })
const directory = fileURLToPath(output)

const baseUrl = process.env.EXAM_QUOTES_BASE_URL ?? 'http://127.0.0.1:5199'
const userId = '11111111-1111-1111-1111-111111111111'
const now = new Date()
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
    email_confirmed_at: now.toISOString(),
    phone: '',
    confirmed_at: now.toISOString(),
    last_sign_in_at: now.toISOString(),
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { full_name: 'Comercial Demonstração' },
    identities: [],
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  },
}

const profile = {
  id: userId,
  full_name: 'Comercial Demonstração',
  role: 'admin',
  active: true,
  created_at: now.toISOString(),
  created_by: null,
  updated_at: now.toISOString(),
  updated_by: null,
}

const browser = await chromium.launch({ headless: true })
const results = { screenshots: [], downloads: [], checks: [] }

async function newPage(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, acceptDownloads: true })
  await context.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    ['efetiva-os-auth', JSON.stringify(session)],
  )
  const page = await context.newPage()
  await page.route('https://demo.supabase.co/**', async (route) => {
    const url = route.request().url()
    if (url.includes('/rest/v1/profiles')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) })
    }
    if (url.includes('/auth/v1/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: session.user }) })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) })
  })
  return { context, page }
}

async function shot(page, name, fullPage = false) {
  await page.waitForTimeout(250)
  const file = `${directory}/${name}.png`
  await page.screenshot({ path: file, fullPage })
  results.screenshots.push(name)
}

async function open(page, path) {
  await page.goto(`${baseUrl}${path}`, { waitUntil: 'networkidle' })
}

// ---------------------------------------------------------------------------
// Desktop: full commercial flow
// ---------------------------------------------------------------------------
const { context: desktopContext, page } = await newPage({ width: 1440, height: 960 })
page.on('pageerror', (error) => results.checks.push(`desktop pageerror: ${error.message}`))

await open(page, '/comercial/orcamentos-exames')
await page.getByRole('heading', { name: 'Orçamentos de Exames' }).waitFor()
await page.getByRole('status').filter({ hasText: 'Modo demonstração local' }).waitFor()
results.checks.push('desktop: demo-mode notice visible on list')
await shot(page, '01-lista-desktop')

await open(page, '/comercial/orcamentos-exames/catalogo')
await page.getByRole('heading', { name: 'Catálogo de exames' }).waitFor()
await shot(page, '02-catalogo-desktop')

await open(page, '/comercial/orcamentos-exames/configuracoes')
await page.getByRole('heading', { name: 'Configurações dos orçamentos' }).waitFor()
await shot(page, '03-configuracoes-desktop')

await open(page, '/comercial/orcamentos-exames/novo')
await page.getByRole('heading', { name: 'Novo orçamento de exames' }).waitFor()
await page.getByRole('status').filter({ hasText: 'Modo demonstração local' }).waitFor()
results.checks.push('desktop: demo-mode notice visible on editor')
await shot(page, '04-novo-orcamento-desktop')

// CRM client selection
await page.locator('#client-picker').selectOption({ label: 'Indústria Exemplo Alfa Ltda (exemplo)' })
await page.locator('#validity-days').fill('30')
await page.locator('#commercial-owner').fill('Comercial Demonstração')

// Add three catalog exams
const catalogSelect = page.getByLabel('Selecionar exame do catálogo')
const addButton = page.getByRole('button', { name: 'Adicionar exame' })
for (let index = 0; index < 3; index += 1) {
  const options = await catalogSelect.locator('option').evaluateAll((nodes) =>
    nodes.map((node) => ({ value: node.value, label: node.textContent ?? '' })).filter((option) => option.value),
  )
  await catalogSelect.selectOption(options[index].value)
  await addButton.click()
}

// Quantities, price edit, item and global discount
const qtyInputs = page.locator('input[id^="item-qty-"]')
await qtyInputs.nth(0).fill('12')
await qtyInputs.nth(1).fill('12')
const priceInputs = page.locator('input[id^="item-price-"]')
await priceInputs.nth(2).click()
await priceInputs.nth(2).press('Control+A')
await priceInputs.nth(2).fill('75,00')
await priceInputs.nth(2).press('Tab')
await page.locator('#quote-discount').click()
await page.locator('#quote-discount').press('Control+A')
await page.locator('#quote-discount').fill('150,00')
await page.locator('#quote-discount').press('Tab')
await page.locator('#discount-reason').fill('Negociação comercial homologada')

// SST program
await page.getByLabel('Modelo de programa').selectOption({ index: 1 })
await page.getByRole('button', { name: 'Adicionar modelo' }).click()

// Commercial conditions
await page.locator('#billing-terms').fill('50% na aprovação e 50% na entrega dos laudos.')
await page.locator('#special-conditions').fill('Agendamento sujeito à disponibilidade da clínica.')
await page.locator('#notes').fill('Valores válidos para o escopo acima.')
await page.locator('#additional-notes').fill('Proposta de homologação com dados sintéticos.')

await shot(page, '05-formulario-preenchido-desktop', true)

// Inline preview
await page.getByRole('button', { name: 'Prévia', exact: true }).click()
await page.getByText('EXAMES OCUPACIONAIS SOLICITADOS').first().waitFor()
await shot(page, '06-previa-inline-desktop')

// Save draft
await page.getByRole('button', { name: 'Salvar rascunho' }).click()
await page.getByText('Rascunho salvo.').waitFor()
await page.waitForURL(/\/comercial\/orcamentos-exames\/quote-[0-9a-f-]{36}$/)
const quoteUrl = page.url()
results.checks.push(`desktop: draft saved at ${quoteUrl.replace(baseUrl, '')}`)
const quoteId = quoteUrl.split('/').pop()

// Preview page
await open(page, `/comercial/orcamentos-exames/${quoteId}/previa`)
await page.getByRole('heading', { name: /Prévia ORC-EX-/ }).waitFor()
await shot(page, '07-previa-pagina-desktop')

// Download PDF
const downloadPromise = page.waitForEvent('download')
await page.getByRole('button', { name: 'Baixar PDF' }).click()
const download = await downloadPromise
const pdfPath = `${directory}/fluxo-comercial-baixado-${download.suggestedFilename()}`
await download.saveAs(pdfPath)
results.downloads.push(download.suggestedFilename())

// History of the new draft (no revisions yet) and of a seeded issued quote
await open(page, `/comercial/orcamentos-exames/${quoteId}/historico`)
await page.getByRole('heading', { name: /Histórico de ORC-/ }).waitFor()
await shot(page, '08-historico-rascunho-desktop')

await open(page, '/comercial/orcamentos-exames/quote-demo-003/historico')
await page.getByRole('heading', { name: /Histórico de ORC-/ }).waitFor()
await shot(page, '09-historico-emitido-desktop')

// Duplicate from editor
await open(page, `/comercial/orcamentos-exames/${quoteId}`)
await page.getByRole('button', { name: 'Duplicar' }).click()
await page.getByText(/Orçamento duplicado como ORC-/).waitFor()
await page.waitForTimeout(600)
results.checks.push(`desktop: duplicated quote number ${await page.locator('h1').first().textContent()}`)

await desktopContext.close()

// ---------------------------------------------------------------------------
// Tablet
// ---------------------------------------------------------------------------
const { context: tabletContext, page: tablet } = await newPage({ width: 834, height: 1112 })
await open(tablet, '/comercial/orcamentos-exames')
await tablet.getByRole('heading', { name: 'Orçamentos de Exames' }).waitFor()
await shot(tablet, '10-lista-tablet')
await open(tablet, '/comercial/orcamentos-exames/quote-demo-003')
await tablet.getByRole('heading', { name: /Orçamento ORC-EX-/ }).waitFor()
await shot(tablet, '11-formulario-tablet', true)
await open(tablet, '/comercial/orcamentos-exames/quote-demo-003/previa')
await tablet.getByRole('heading', { name: /Prévia ORC-EX-/ }).waitFor()
await shot(tablet, '12-previa-tablet')
await tabletContext.close()

// ---------------------------------------------------------------------------
// Smartphone
// ---------------------------------------------------------------------------
const { context: mobileContext, page: mobile } = await newPage({ width: 390, height: 844 })
await open(mobile, '/comercial/orcamentos-exames')
await mobile.getByRole('heading', { name: 'Orçamentos de Exames' }).waitFor()
await shot(mobile, '13-lista-mobile')
await open(mobile, '/comercial/orcamentos-exames/novo')
await mobile.getByRole('heading', { name: 'Novo orçamento de exames' }).waitFor()
await shot(mobile, '14-formulario-mobile', true)
await open(mobile, '/comercial/orcamentos-exames/quote-demo-003/previa')
await mobile.getByRole('heading', { name: /Prévia ORC-EX-/ }).waitFor()
await shot(mobile, '15-previa-mobile')
await mobileContext.close()

await browser.close()
console.log(JSON.stringify({ directory, ...results }, null, 2))
