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

import type { Language } from '@dawa/i18n'
import type { Browser, Page } from '@playwright/test'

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

/** A patient who has asked for two packs and closed the request. */
async function closed(browser: Browser, language: Language) {
  const text = textsIn(language)
  const patient = await open(browser, '/patient/find', language)
  const button = (label: string) => patient.getByRole('button', { name: label, exact: true })
  await pick(patient, 'Salbutamol')
  await button(text('patient.more')).click()
  await button(text('patient.ask')).click()
  await button(text('patient.close')).click()
  await button(text('patient.closeYes')).click()
  const again = button(text('patient.sameAgain'))
  await expect(again).toBeVisible()
  return { text, patient, button, again }
}

for (const language of languages) {
  test(`FR-REQ-015 the same medicines again: ${language}`, async ({ browser }) => {
    const { text, patient, button, again } = await closed(browser, language)
    await shot(patient, `${language}-again-1-closed`)
    const first = patient.url()
    await again.click()
    // A new list, which can still be changed.
    const row = patient.locator('main .row--tall')
    await expect(row).toHaveCount(1)
    await expect(row.getByText('Salbutamol')).toBeVisible()
    await expect(row.getByRole('status')).toContainText(text('packs.count', { packs: 2 }))
    await expect(patient.locator('main .notice')).toHaveCount(0)
    await shot(patient, `${language}-again-2-list`)
    // Exactly the same is refused for half an hour, with the way to the earlier request.
    await button(text('patient.ask')).click()
    const refused = patient.getByRole('alert')
    await expect(refused).toContainText(text('error.askedAlready'))
    await expect(refused).toContainText(/\d\d:\d\d/u)
    await shot(patient, `${language}-again-3-refused`)
    const earlier = patient.getByRole('link', { name: text('patient.openEarlier') })
    await expect(earlier).toHaveAttribute('href', new URL(first).pathname)

    // With another medicine it is a new question.
    await patient.getByRole('link', { name: text('list.another') }).click()
    await pick(patient, 'Metformin')
    await button(text('list.add')).click()
    await expect(row).toHaveCount(2)
    await button(text('patient.ask')).click()
    await expect(patient.locator('.answers')).toBeVisible()
    expect(patient.url()).not.toBe(first)
  })
}

test('FR-REQ-015 a medicine that nobody can ask for any more', async ({ browser }) => {
  const { text, patient, again } = await closed(browser, 'en')
  await patient.route('**/v1/medicines/*-*', async (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        type: 'about:blank',
        title: 'not-found',
        status: 404,
        code: 'not-found',
        instance: 'urn:uuid:0',
      }),
    }),
  )
  await again.click()
  await expect(patient.getByText(text('patient.sameGone'))).toBeVisible()
  await expect(again).toHaveCount(0)
  await expect(patient.getByRole('link', { name: text('patient.again') })).toBeVisible()
})

test('FR-REQ-015 without an answer from the server it can be tried again', async ({ browser }) => {
  const { patient, again } = await closed(browser, 'en')
  await patient.route('**/v1/medicines/*-*', async (route) => route.abort())
  await again.click()
  await expect(patient.getByRole('alert')).toBeVisible()
  await patient.unroute('**/v1/medicines/*-*')
  await again.click()
  await expect(patient.locator('main .row--tall')).toHaveCount(1)
})

test('FR-REQ-015 says how many medicines are not in the new list', async ({ browser }) => {
  const { text, patient, again } = await closed(browser, 'en')
  // As if a second medicine had been typed, and its name deleted since then (P-69).
  await patient.route('**/v1/requests', async (route) => {
    const response = await route.fetch()
    const [request] = (await response.json()) as { lines: object[] }[]
    const deleted = { id: crypto.randomUUID(), medicine: null, typed: null, packs: 1 }
    await route.fulfill({
      response,
      json: [{ ...request, lines: [...(request?.lines ?? []), deleted] }],
    })
  })
  await patient.reload()
  await expect(patient.getByText(text('typed.deleted'))).toBeVisible()
  await again.click()
  await expect(patient.getByText(text('list.leftOut', { count: 1 }))).toBeVisible()
  await expect(patient.locator('main .row--tall')).toHaveCount(1)
  await shot(patient, 'en-again-4-left-out')
})

test('FR-REQ-015 keeps the number of packs while the limits are on their way', async ({
  browser,
}) => {
  const { text, patient, button, again } = await closed(browser, 'en')
  const { promise, resolve } = Promise.withResolvers<undefined>()
  await patient.route('**/v1/medicines?*', async (route) => {
    await promise
    await route.continue()
  })
  await patient.reload()
  await again.click()
  const packs = patient.locator('main .row--tall').getByRole('status')
  await expect(packs).toContainText(text('packs.count', { packs: 2 }))
  await expect(button(text('patient.ask'))).toBeDisabled()
  resolve(undefined)
  await expect(button(text('patient.ask'))).toBeEnabled()
  await expect(packs).toContainText(text('packs.count', { packs: 2 }))
})
