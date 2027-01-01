import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'

import { foundMedicines, KEY_HEADER, pharmacyProfile } from '@dawa/contracts'
import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  pick,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'

import type { APIRequestContext, Page } from '@playwright/test'

const SETTINGS = '/pharmacy/1/settings'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png`, fullPage: true })
}

/** Somebody asks, and nobody answers. */
async function askOnly(request: APIRequestContext): Promise<void> {
  const headers = { 'x-demo-as': `patient:${randomUUID()}`, [KEY_HEADER]: randomUUID() }
  const found = await request.get('/v1/medicines', { params: { text: 'metformin' }, headers })
  const [medicine] = foundMedicines.parse(await found.json()).medicines
  const data = { lines: [{ medicineId: medicine?.id, packs: 1 }] }
  expect((await request.post('/v1/requests', { data, headers })).ok()).toBe(true)
}

for (const [index, language] of languages.entries()) {
  // Each language in one of the themes, and the last one on the smallest phone.
  const colorScheme = index === 1 ? 'dark' : 'light'
  const viewport = index === 2 ? { width: 320, height: 568 } : { width: 360, height: 740 }
  test(`UC-35 a pharmacy sees how it is doing: ${language}`, async ({ browser, request }) => {
    const text = textsIn(language)
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', language),
      open(browser, SETTINGS, language, { colorScheme, viewport }),
    ])
    await one.getByRole('link', { name: text('numbers.title') }).click()
    await expect(one.getByText(text('numbers.noRequests'))).toBeVisible()
    await expect(one.getByText(text('numbers.noReservations'))).toBeVisible()
    await shot(one, `${language}-numbers-1-nothing`)

    await tab(one, text('staff.requests')).click()
    await pick(patient, 'Salbutamol')
    await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
    await one.getByRole('button', { name: text('staff.available'), exact: true }).click()
    await patient.getByRole('button', { name: text('patient.reserve') }).click()
    await tab(one, text('staff.reservations')).click()
    await one.getByRole('button', { name: text('staff.setAside'), exact: true }).click()
    await expect(patient.getByText(text('patient.code')).first()).toBeVisible()
    await askOnly(request)

    await one.goto(`${SETTINGS}/numbers`)
    const requests = one.getByRole('region', { name: text('numbers.requests') })
    const reservations = one.getByRole('region', { name: text('numbers.reservations') })
    const oneOfOne = text('numbers.ofAll', { part: 1, all: 1 })
    await expect(requests).toContainText(`${oneOfOne} ${text('numbers.answered')}`)
    await expect(requests).toContainText(text('numbers.stillWait', { count: 1 }))
    await expect(requests).toContainText(text('numbers.underMinute'))
    await expect(reservations).toContainText(`${oneOfOne} ${text('numbers.setAside')}`)
    await expect(reservations.locator('.row', { hasText: text('numbers.held') })).toContainText('1')
    await shot(one, `${language}-numbers-2-week`)
    await one.setViewportSize({ width: 1280, height: 800 })
    await shot(one, `${language}-numbers-3-laptop`)
    await one.getByText(text('numbers.days', { days: 30 })).click()
    await expect(requests).toContainText(oneOfOne)
    await one.getByRole('link', { name: text('app.back'), exact: true }).click()
    await expect(one).toHaveURL(new RegExp(`${SETTINGS}$`, 'u'))
  })
}

test('BR-02 what a patient cancels at once is not "0 of 1"', async ({ browser }) => {
  const text = textsIn('en')
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1/requests', 'en'),
  ])
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  await one.getByRole('button', { name: text('staff.available'), exact: true }).click()
  await patient.getByRole('button', { name: text('patient.reserve') }).click()
  await patient.getByRole('button', { name: text('patient.cancel'), exact: true }).click()
  await patient.getByRole('button', { name: text('patient.cancelYes'), exact: true }).click()
  await expect(
    patient
      .getByText(text('patient.cancelled', { pharmacy: text('pharmacy.name', { number: 1 }) }))
      .first(),
  ).toBeVisible()

  await one.goto(`${SETTINGS}/numbers`)
  const reservations = one.getByRole('region', { name: text('numbers.reservations') })
  await expect(reservations.locator('.row', { hasText: text('numbers.otherwise') })).toContainText(
    '1',
  )
  await expect(reservations).not.toContainText(text('numbers.ofAll', { part: 0, all: 1 }))
  await expect(reservations).not.toContainText(text('numbers.ofAll', { part: 0, all: 0 }))
})

test('one half stays when the other cannot be loaded', async ({ browser }) => {
  const text = textsIn('en')
  const one = await open(browser, SETTINGS, 'en')
  await one.route('**/reservations/numbers', async (route) => route.abort())
  await one.getByRole('link', { name: text('numbers.title') }).click()
  await expect(one.getByText(text('numbers.noRequests'))).toBeVisible()
  await expect(one.getByRole('alert')).toBeVisible({ timeout: 15_000 })
  await expect(one.getByText(text('numbers.noRequests'))).toBeVisible()
})

test('CR-39 the page does not exist while the study runs', async ({ browser }) => {
  const text = textsIn('en')
  const one = await open(browser, '/pharmacy/1/requests', 'en')
  await one.route('**/profile', async (route) => {
    const profile = pharmacyProfile.parse(await (await route.fetch()).json())
    await route.fulfill({ json: { ...profile, showsNumbers: false } })
  })
  await one.goto(`${SETTINGS}/numbers`)
  await expect(one).toHaveURL(new RegExp(`${SETTINGS}$`, 'u'))
  await expect(one.getByRole('link', { name: text('push.title') })).toBeVisible()
  expect(await one.getByRole('link', { name: text('numbers.title') }).count()).toBe(0)
})
