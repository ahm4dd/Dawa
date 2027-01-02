import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  sampleName,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'

import type { Page, Route } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  // The texts come back softly after they were hidden for the contrast.
  await atRest(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` })
}

const MEDICINES = ['Paracetamol', 'Amoxicillin', 'Salbutamol', 'Metformin'] as const
const TYPED = ['ئۆمێپرازۆل', null] as const
/** One for the whole run: another time in the next answer would be news. */
const NOW = Date.now()
const idOf = (day: number): string => `00000000-0000-4000-8000-${String(day).padStart(12, '0')}`

const medicineOf = (name: string) => ({
  id: idOf(2000),
  name,
  strength: '500 mg',
  form: 'tablet',
  officialForm: '',
  route: '',
})

/**
 * One request of each day, and every fourth was collected. Nobody can ask so often in a test
 * (FR-ABU-001), so the answers of the server are invented here. Its own tests are in `apps/api`.
 */
const requestOf = (day: number) => {
  const askedAt = new Date(NOW - day * 86_400_000).toISOString()
  const isTyped = day % 30 > 27
  const name = MEDICINES[day % 4] ?? ''
  return {
    id: idOf(day),
    reference: 'R-7KQ2M',
    lines: [
      {
        id: idOf(1000 + day),
        medicine: isTyped ? null : medicineOf(name),
        typed:
          isTyped && TYPED[day % 2] ? { name: TYPED[day % 2], strength: null, form: null } : null,
        packs: 1,
      },
    ],
    askedAt,
    progress: { asked: 3, answered: 3 },
    offers: [],
    earlierOffers: [],
    answersUntil: askedAt,
    expiresAt: askedAt,
    closed: false,
    ended: true,
  }
}

const reservationOf = (day: number) => {
  const { id, lines, askedAt } = requestOf(day)
  const address = { ckb: '', ar: '', en: '' }
  return {
    id: idOf(3000 + day),
    requestId: id,
    lineIds: lines.map((line) => line.id),
    // Of a typed name, a pharmacist says which medicine it is.
    medicines: lines.map(({ medicine }) => ({
      medicine: medicine ?? medicineOf('Omeprazole'),
      packs: 1,
      isKeptBack: false,
    })),
    pharmacy: {
      id: idOf(4000 + (day % 3)),
      number: 1 + (day % 3),
      name: {
        ckb: sampleName('ckb', 1 + (day % 3)),
        ar: sampleName('ar', 1 + (day % 3)),
        en: sampleName('en', 1 + (day % 3)),
      },
      address,
      phone: '',
      openings: [{ from: null, until: null }],
    },
    state: 'collected',
    pickupCode: null,
    reservedAt: askedAt,
    endsAt: null,
    remindAt: null,
    setAsideAt: askedAt,
    collectedAt: askedAt,
  }
}

const daysIn = (route: Route): number[] => {
  const before = new URL(route.request().url()).searchParams.get('before')
  const first = before === null ? 1 : Number(before.slice(-12)) + 1
  const count = before === null ? 20 : 50
  return Array.from({ length: count }, (_, index) => first + index).filter((day) => day < 90)
}

interface Asked {
  /** How often older requests were asked for. */
  older: number
  /** Whether that fails. */
  isBroken: boolean
  /** Whether the first list fails, which everything else begins with. */
  isLiveBroken: boolean
}

/** A patient who has asked on each of the last 89 days. The first list has 20 of them. */
async function withHistory(page: Page): Promise<Asked> {
  const asked: Asked = { older: 0, isBroken: false, isLiveBroken: false }
  await page.route(/\/v1\/requests(\?|$)/u, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    if (route.request().url().includes('before')) {
      asked.older += 1
      if (asked.isBroken) return route.abort()
    } else if (asked.isLiveBroken) return route.abort()
    return route.fulfill({ json: daysIn(route).map((day) => requestOf(day)) })
  })
  await page.route(/\/v1\/reservations(\?|$)/u, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    const days = daysIn(route).filter((day) => day % 4 === 0)
    return route.fulfill({ json: days.map((day) => reservationOf(day)) })
  })
  await page.route(/\/v1\/reservations\/ended(\?|$)/u, async (route) => route.fulfill({ json: [] }))
  return asked
}

for (const [index, language] of languages.entries()) {
  const colorScheme = index === 0 ? 'dark' : 'light'
  test(`FR-ACC-020 all earlier requests: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const patient = await open(browser, '/patient/find', language, { colorScheme })
    await withHistory(patient)
    await patient.reload()
    const rows = patient.locator('main .entry')
    await tab(patient, text('patient.activity')).click()
    await expect(rows).toHaveCount(5)
    await expect(patient.locator('.alert__about')).toHaveCount(0)
    await shot(patient, `${language}-history-1-activity`)
    await patient.getByRole('link', { name: text('history.title') }).click()
    const count = patient
      .getByRole('status')
      .filter({ hasText: text('history.count', { count: 89 }) })
    await expect(count).toBeVisible()
    await expect(rows).toHaveCount(50)
    await shot(patient, `${language}-history-2-all`)
    // All of them, and no button that leads nowhere.
    const more = patient.getByRole('button', { name: text('history.more') })
    await more.click()
    await expect(rows).toHaveCount(89)
    await expect(more).toHaveCount(0)
    // The way back from one of the last leads to it, and not to the first 50.
    await rows.nth(85).click()
    await patient.getByRole('link', { name: text('app.back'), exact: true }).click()
    await expect(rows).toHaveCount(89)
    await expect(rows.nth(85)).toBeInViewport()
    const search = patient.getByLabel(text('history.search'), { exact: true })
    expect(await patient.evaluate(() => scrollY)).toBeGreaterThan(1000)
    await search.fill('salbu')
    await expect(rows).toHaveCount(21)
    expect(await patient.evaluate(() => scrollY)).toBe(0)
    await search.fill(sampleName(language, 2))
    await expect(rows).toHaveCount(8)
    await shot(patient, `${language}-history-3-pharmacy`)
    // An old one opens, and the way back leads to the same search.
    const address = patient.url()
    await rows.last().click()
    await expect(patient.getByText(text('patient.collected'), { exact: true })).toBeVisible()
    await expect(patient.getByRole('button', { name: text('patient.sameAgain') })).toBeVisible()
    await patient.getByRole('link', { name: text('app.back'), exact: true }).click()
    await expect(search).toHaveValue(sampleName(language, 2))
    await expect(rows).toHaveCount(8)
    await patient.getByText(text('history.not'), { exact: true }).click()
    await expect(patient.getByText(text('history.none'))).toBeVisible()
    await shot(patient, `${language}-history-4-none`)
    // What somebody looks for stands nowhere.
    expect(patient.url()).toBe(address)
    const stored = await patient.evaluate(() =>
      JSON.stringify([history.state, { ...localStorage }, { ...sessionStorage }]),
    )
    expect(stored).not.toContain(sampleName(language, 2))
  })
}

test('FR-ACC-020 an old request opens by its address, also after a lost connection', async ({
  browser,
}) => {
  const text = textsIn('en')
  const patient = await open(browser, '/patient/find', 'en')
  const asked = await withHistory(patient)
  asked.isBroken = true
  await patient.goto(`/patient/activity/${idOf(80)}`)
  const again = patient.getByRole('button', { name: text('history.again') })
  // It says that it could not look, and does not send the person away.
  await expect(again).toBeVisible()
  expect(patient.url()).toContain(idOf(80))
  asked.isBroken = false
  await again.click()
  await expect(patient.getByText(text('patient.collected'), { exact: true })).toBeVisible()
  // One that is not theirs, or too old.
  await patient.goto(`/patient/activity/${idOf(95)}`)
  await expect(patient).toHaveURL(/\/patient\/find$/u)
})

test('"Try again" also helps when the first list could not be loaded', async ({ browser }) => {
  const text = textsIn('en')
  const patient = await open(browser, '/patient/find', 'en')
  const asked = await withHistory(patient)
  asked.isLiveBroken = true
  await patient.goto('/patient/activity/earlier')
  const again = patient.getByRole('button', { name: text('history.again') })
  const all = patient.getByText(text('history.count', { count: 89 }))
  await again.click()
  // It leaves while the list is asked for, and comes back when that fails once more.
  await expect(again).toBeHidden()
  await expect(again).toBeVisible()
  asked.isLiveBroken = false
  await again.click()
  await expect(all).toBeVisible()
  // Everything is loaded, and then the list with the newest one fails: that one may be new, so
  // nobody may say that it does not exist.
  asked.isLiveBroken = true
  const failed = patient.waitForEvent('requestfailed')
  await patient.evaluate((path) => history.pushState({}, '', path), `/patient/activity/${idOf(95)}`)
  await failed
  await expect(again).toBeVisible()
  expect(patient.url()).toContain(idOf(95))
  asked.isLiveBroken = false
  await again.click()
  await expect(patient).toHaveURL(/\/patient\/find$/u)
})

test('news about today does not load the earlier requests again', async ({ browser, request }) => {
  const text = textsIn('en')
  const patient = await open(browser, '/patient/find', 'en')
  const asked = await withHistory(patient)
  await patient.goto('/patient/activity/earlier')
  await expect(patient.getByText(text('history.count', { count: 89 }))).toBeVisible()
  expect(asked.older).toBe(2)
  // The same person asks on another device, so every list that is open is asked for again.
  const id = await patient.evaluate(() => sessionStorage.getItem('dawa.demo-patient'))
  const found = await request.get('/v1/medicines?text=salbutamol', {
    headers: { 'x-demo-as': 'admin' },
  })
  const { medicines } = (await found.json()) as { medicines: { id: string }[] }
  const live = patient.waitForResponse((response) => response.url().endsWith('/v1/requests'))
  const sent = await request.post('/v1/requests', {
    headers: { 'x-demo-as': `patient:${id}`, 'idempotency-key': randomUUID() },
    data: { lines: [{ medicineId: medicines[0]?.id, packs: 1 }] },
  })
  expect(sent.status()).toBe(201)
  await live
  await atRest(patient)
  await expect(patient.locator('main .entry')).toHaveCount(50)
  expect(asked.older).toBe(2)
})

test('NFR-ACC-01 the earlier requests fit on the smallest phone', async ({ browser }) => {
  for (const language of languages) {
    const patient = await open(browser, '/patient/find', language, {
      viewport: { width: 320, height: 568 },
    })
    await withHistory(patient)
    await patient.goto('/patient/activity/earlier')
    await expect(patient.locator('main .entry')).toHaveCount(50)
    await shot(patient, `${language}-history-5-small`)
  }
})
