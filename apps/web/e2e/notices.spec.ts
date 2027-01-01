import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  pick,
  SCREENSHOTS,
  test,
  textsIn,
} from './helpers'

import type { Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` })
}

for (const language of languages) {
  test(`FR-REQ-016 DR-03 DR-12 what everybody reads before asking: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const patient = await open(browser, '/patient', language, {
      viewport: { width: 360, height: 640 },
    })
    const button = (label: string) => patient.getByRole('button', { name: label, exact: true })
    const notices = patient.locator('.before > li')
    const both = [text('ask.emergency'), text('ask.prescription')]

    // On the first page
    const emergency = patient.getByText(text('ask.emergency'))
    await expect(emergency).toBeVisible()
    const [notice, tabs] = await Promise.all([
      emergency.boundingBox(),
      patient.locator('.tabs').boundingBox(),
    ])
    // Not behind the bar at the bottom.
    expect((notice?.y ?? 0) + (notice?.height ?? 0)).toBeLessThan(tabs?.y ?? 0)
    await shot(patient, `${language}-notices-1-home`)

    await patient.getByRole('link', { name: text('patient.title'), exact: true }).click()

    // One medicine: the button is still there without scrolling, on a small phone too
    await pick(patient, 'Salbutamol')
    await expect(notices).toHaveText(both)
    await expect(button(text('patient.ask'))).toBeInViewport({ ratio: 1 })
    // It has grown over the list, but not over what was chosen, not even the last one.
    const last = patient.getByRole('radio').last()
    await last.click()
    await atRest(patient)
    const [row, dock] = await Promise.all([
      last.boundingBox(),
      patient.locator('.dock').boundingBox(),
    ])
    expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(dock?.y ?? 0)
    await shot(patient, `${language}-notices-2-one`)

    // Several medicines
    await button(text('list.another')).click()
    await pick(patient, 'Metformin')
    await button(text('list.add')).click()
    await expect(patient.getByRole('heading', { name: text('list.title') })).toBeVisible()
    await expect(notices).toHaveText(both)
    await shot(patient, `${language}-notices-3-list`)

    // A typed name
    await patient.goto('/patient/find/typed')
    await expect(notices).toHaveText(both)
    await shot(patient, `${language}-notices-4-typed`)
  })
}

test('on the smallest phone an error does not push the counter off the screen', async ({
  browser,
}) => {
  const patient = await open(browser, '/patient/find', 'en', {
    viewport: { width: 320, height: 568 },
  })
  const ask = patient.getByRole('button', { name: 'Ask pharmacies', exact: true })
  await pick(patient, 'Salbutamol')
  await ask.click()
  await expect(patient).toHaveURL(/activity/u)
  await patient.goto('/patient/find')
  await pick(patient, 'Salbutamol')
  await ask.click()
  await expect(patient.getByRole('alert')).toBeVisible()
  await shot(patient, 'en-notices-5-error')
  // It scrolls: the button at one end, and which medicine it is at the other.
  for (const part of [ask, patient.locator('.dock__name')]) {
    await part.scrollIntoViewIfNeeded()
    await expect(part).toBeInViewport({ ratio: 1 })
  }
})

for (const language of languages) {
  test(`on a phone held sideways the chosen medicine stays in sight: ${language}`, async ({
    browser,
  }) => {
    const patient = await open(browser, '/patient/find', language, {
      viewport: { width: 740, height: 360 },
    })
    const row = await pick(patient, 'Salbutamol')
    await shot(patient, `${language}-notices-6-sideways`)
    await expectToFit(patient)
    const medicine = await row.boundingBox()
    const counter = await patient.locator('.dock__content').boundingBox()
    expect(medicine?.y).toBeGreaterThanOrEqual(0)
    expect((medicine?.y ?? 0) + (medicine?.height ?? 0)).toBeLessThanOrEqual(counter?.y ?? 0)
  })
}

test('NFR-ACC-01 in a low and narrow window, as with four times the size, all of it can be used', async ({
  browser,
}) => {
  const patient = await open(browser, '/patient/find', 'en', {
    viewport: { width: 320, height: 256 },
  })
  await pick(patient, 'Salbutamol')
  for (const name of ['Close', 'More packs', 'Ask pharmacies', 'Add another medicine']) {
    const control = patient.locator('.dock').getByRole('button', { name, exact: true })
    await control.scrollIntoViewIfNeeded()
    await expect(control).toBeInViewport({ ratio: 1 })
  }
  // It may scroll down, and never sideways.
  const isTooWide = await patient
    .locator('.dock__content')
    .evaluate(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth)
  expect(isTooWide).toBe(false)
  await shot(patient, 'en-notices-7-narrow')
})
