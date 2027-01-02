import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  pick,
  sampleName,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'

import type { Language } from '@dawa/i18n'
import type { Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const ownPharmacies = (page: Page, language: Language) =>
  page.getByRole('region', { name: textsIn(language)('pharmacies.title') })

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png`, fullPage: true })
}

/** As long as a name can be: 80 letters, and one word of it that is longer than usual. */
const LONGEST = {
  en: `${'Example Neighbourhood '.repeat(3)}Pharmacy 12345`,
  ckb: `دەرمانخانەی ${'نموونەییەکانمان '.repeat(4)}1234`,
  ar: `صيدلية ${'المستشفيات التجريبية '.repeat(3)}1234567890`,
} as const satisfies Record<Language, string>

/** Every answer of the server calls pharmacy 1 by that name. */
async function callItLong(page: Page, language: Language): Promise<void> {
  await page.route(/\/v1\/(requests|reservations|pharmacies)/u, async (route) => {
    const answer = await route.fetch()
    const body = (await answer.text()).replaceAll(sampleName(language, 1), LONGEST[language])
    await route.fulfill({ response: answer, body })
  })
}

/** Asks, and reserves at pharmacy 1. */
async function reserve(patient: Page, one: Page, language: Language): Promise<void> {
  const text = textsIn(language)
  await pick(patient, 'Salbutamol')
  await button(patient, text('patient.ask')).click()
  await button(one, text('staff.available')).click()
  await patient.getByRole('button', { name: text('patient.reserve') }).click()
  await tab(one, text('staff.reservations')).click()
  await button(one, text('staff.setAside')).click()
  await expect(patient.getByText(text('patient.code')).first()).toBeVisible()
}

for (const [index, language] of languages.entries()) {
  // Each language in one of the themes, and the last one on the smallest phone.
  const colorScheme = index === 1 ? 'dark' : 'light'
  const viewport = index === 2 ? { width: 320, height: 568 } : { width: 360, height: 740 }
  test(`FR-ACC-020 the way back to a pharmacy: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const name = sampleName(language, 1)
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', language, { colorScheme, viewport }),
      open(browser, '/pharmacy/1', language),
    ])
    await tab(patient, text('patient.activity')).click()
    await expect(patient.getByText(text('patient.empty'))).toBeVisible()
    await expect(ownPharmacies(patient, language)).toHaveCount(0)
    await tab(patient, text('patient.find')).click()
    await reserve(patient, one, language)

    await tab(patient, text('patient.activity')).click()
    await expect(ownPharmacies(patient, language).getByRole('link')).toHaveCount(1)
    await shot(patient, `${language}-pharmacies-1-list`)
    await ownPharmacies(patient, language).getByRole('link', { name }).click()
    await expect(patient.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(patient.getByText(text('pharmacy.phone'), { exact: true })).toBeVisible()
    await expect(patient.getByText(text('pharmacy.hours'), { exact: true })).toBeVisible()
    await shot(patient, `${language}-pharmacies-2-page`)

    // Its own request leads back to the pharmacy, and from there back to the list.
    await patient.locator('.entry').click()
    await expect(patient).toHaveURL(/\/patient\/activity\/[0-9a-f-]{36}$/u)
    await patient.getByRole('link', { name: text('app.back') }).click()
    await expect(patient.getByRole('heading', { level: 1, name })).toBeVisible()
    await patient.getByRole('link', { name: text('app.back') }).click()
    await expect(patient).toHaveURL(/\/patient\/activity$/u)
  })

  test(`FR-PHA-001 the longest name fits everywhere: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const name = LONGEST[language]
    expect(name.length).toBe(80)
    const small = { colorScheme, viewport: { width: 320, height: 568 } } as const
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', language, small),
      open(browser, '/pharmacy/1', language, small),
    ])
    await Promise.all([callItLong(patient, language), callItLong(one, language)])
    await one.reload()
    await expect(one.getByText(name)).toBeVisible()
    await shot(one, `${language}-long-1-staff`)
    await pick(patient, 'Salbutamol')
    await button(patient, text('patient.ask')).click()
    await button(one, text('staff.available')).click()
    await expect(patient.getByText(name).first()).toBeVisible()
    await shot(patient, `${language}-long-2-offer`)
    await patient.getByRole('button', { name: text('patient.reserve') }).click()
    await tab(one, text('staff.reservations')).click()
    await button(one, text('staff.setAside')).click()
    await expect(patient.getByText(text('patient.code')).first()).toBeVisible()
    await shot(patient, `${language}-long-3-code`)
    await tab(patient, text('home.title')).click()
    await expect(patient.getByText(name).first()).toBeVisible()
    await shot(patient, `${language}-long-4-home`)
    await tab(patient, text('patient.activity')).click()
    await shot(patient, `${language}-long-5-list`)
    await ownPharmacies(patient, language).getByRole('link', { name }).click()
    await expect(patient.getByRole('heading', { level: 1, name })).toBeVisible()
    await shot(patient, `${language}-long-6-page`)
  })

  test(`INV-21 one that does not take part never looks open: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const name = sampleName(language, 1)
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', language, { colorScheme, viewport }),
      open(browser, '/pharmacy/1', language),
    ])
    // As the server answers then. That it does is a test of the API.
    await patient.route('**/v1/reservations/pharmacies', async (route) => {
      const answer = await route.fetch()
      const pharmacies = (await answer.json()) as Record<string, unknown>[]
      await route.fulfill({ json: pharmacies.map((each) => ({ ...each, current: null })) })
    })
    await reserve(patient, one, language)
    await tab(patient, text('patient.activity')).click()
    const row = ownPharmacies(patient, language).getByRole('link', { name })
    await expect(row).toContainText(text('pharmacies.away'))
    await expect(row.locator('.opening')).toHaveCount(0)
    await row.click()
    await expect(patient.getByText(text('pharmacies.notThere'))).toBeVisible()
    await expect(patient.getByText(text('pharmacy.address'), { exact: true })).toBeVisible()
    await expect(patient.getByText(text('pharmacy.phone'), { exact: true })).toHaveCount(0)
    await expect(patient.locator('.opening, .week')).toHaveCount(0)
    await shot(patient, `${language}-pharmacies-3-away`)
  })
}

test('an address of a pharmacy where nothing was reserved shows nothing', async ({ browser }) => {
  const patient = await open(browser, '/patient/find', 'en')
  await patient.goto('/patient/activity/pharmacies/00000000-0000-4000-8000-000000000001')
  await expect(patient).toHaveURL(/\/patient\/activity$/u)
})

test('a page that cannot be loaded says so, and can be asked for again', async ({ browser }) => {
  const text = textsIn('en')
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  await reserve(patient, one, 'en')
  await tab(patient, text('patient.activity')).click()
  await ownPharmacies(patient, 'en').getByRole('link').click()
  await expect(patient.getByText(text('pharmacy.phone'), { exact: true })).toBeVisible()
  await patient.route('**/v1/reservations/pharmacies', async (route) => route.abort())
  await patient.reload()
  await expect(patient.getByRole('alert')).toBeVisible()
  await patient.unroute('**/v1/reservations/pharmacies')
  await button(patient, text('history.again')).click()
  await expect(patient.getByText(text('pharmacy.phone'), { exact: true })).toBeVisible()
})

test('the activity says when only the pharmacies are missing', async ({ browser }) => {
  const text = textsIn('en')
  const patient = await open(browser, '/patient/find', 'en')
  await patient.route('**/v1/reservations/pharmacies', async (route) => route.abort())
  await pick(patient, 'Salbutamol')
  await button(patient, text('patient.ask')).click()
  await tab(patient, text('patient.activity')).click()
  await expect(patient.locator('.entry')).toBeVisible()
  await expect(patient.getByRole('alert')).toBeVisible({ timeout: 15_000 })
})
