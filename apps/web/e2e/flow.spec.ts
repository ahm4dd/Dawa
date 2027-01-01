import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { atRest, expectToFit, open, SCREENSHOTS, tab, pick, test, textsIn } from './helpers'

import type { Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

for (const language of languages) {
  test(`one patient and two pharmacies finish without reloading: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const shot = async (page: Page, name: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-${name}.png`, fullPage: true })
    }

    const [patient, one, two] = await Promise.all([
      open(browser, '/patient', language),
      open(browser, '/pharmacy/1', language),
      open(browser, '/pharmacy/2', language),
    ])
    await expect(one.getByText(text('staff.noRequests'))).toBeVisible()
    expect(await patient.evaluate(() => document.documentElement.dir)).toBe(
      language === 'en' ? 'ltr' : 'rtl',
    )

    // 1. Ask
    await patient.getByRole('link', { name: text('patient.title'), exact: true }).click()
    await pick(patient, 'Salbutamol')
    await patient.getByRole('button', { name: text('patient.more') }).click()
    await shot(patient, '1-ask')
    await patient.getByRole('button', { name: text('patient.ask') }).click()
    await expect(
      patient.getByText(text('patient.progress', { asked: 3, answered: 0 })),
    ).toBeVisible()

    // 2 and 3. The request appears by itself, and so do the answers
    for (const page of [one, two]) {
      await expect(page.getByText('Salbutamol').first()).toBeVisible()
    }
    await shot(one, '2-request')
    await one.getByRole('button', { name: text('staff.available'), exact: true }).click()
    await two.getByRole('button', { name: text('staff.unavailable'), exact: true }).click()
    await expect(
      patient.getByText(text('patient.progress', { asked: 3, answered: 2 })),
    ).toBeVisible()
    await shot(patient, '3-answers')

    // 4. Reserve and set aside
    await patient.getByRole('button', { name: text('patient.reserve') }).click()
    await expect(patient.getByText(text('patient.pending'))).toBeVisible()
    await tab(one, text('staff.reservations')).click()
    await shot(one, '4-reserved')
    await one.getByRole('button', { name: text('staff.setAside'), exact: true }).click()

    // 5. Pickup code
    const code = patient.getByTestId('pickup-code')
    await expect(code).toHaveText(/^[A-HJKMNP-Z2-9]{6}$/u)
    await shot(patient, '5-code')
    await two.getByRole('button', { name: text('staff.pickup') }).click()
    await two.getByLabel(text('staff.code')).pressSequentially((await code.textContent()) ?? '')
    await expect(two.getByRole('alert')).toHaveText(text('error.code'))
    await shot(two, '6-wrong-code')
    await one.getByRole('button', { name: text('staff.pickup') }).click()
    await one.getByLabel(text('staff.code')).pressSequentially((await code.textContent()) ?? '')
    await expect(one.getByText(text('staff.handOver'))).toBeVisible()
    await shot(one, '7-hand-over')
    await one.getByRole('button', { name: text('staff.collected') }).click()

    // 6. Collected
    await expect(one.getByText(text('staff.done'))).toBeVisible()
    await expect(patient.locator('.answers').getByText(text('patient.collected'))).toBeVisible()
    await shot(patient, '8-collected')
    await patient.getByRole('link', { name: text('patient.again') }).click()
    // The next search begins empty, and the last medicine is one tap away.
    await expect(patient.getByLabel(text('find.search'))).toHaveValue('')
    await expect(patient.getByRole('link', { name: 'Salbutamol' })).toBeVisible()
  })
}

test('no pharmacy has the medicine', async ({ browser }) => {
  const patient = await open(browser, '/patient/find', 'en')
  await pick(patient, 'Warfarin')
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
  for (const number of [1, 2, 3]) {
    const pharmacy = await open(browser, `/pharmacy/${number}`, 'en')
    await pharmacy.getByRole('button', { name: 'Not available' }).click()
  }
  await expect(
    patient.getByRole('main').getByRole('status').getByText('No pharmacy has it right now.'),
  ).toBeVisible()
  await expect(patient.getByRole('button', { name: 'Reserve' })).toHaveCount(0)
})

test('the demo page shows every screen, a code for each, and resets all of them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.setItem('dawa.language', 'en'))
  await page.goto('/demo')
  const patient = page.frameLocator('iframe[title="Patient"]')
  const pharmacy = page.frameLocator('iframe[title="Demo Pharmacy 3"]')
  await patient.getByRole('link', { name: 'Find a medicine', exact: true }).click()
  await pick(patient, 'Metformin')
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
  await expect(pharmacy.getByText('Metformin').first()).toBeVisible()
  await page.screenshot({ path: `${SCREENSHOTS}/demo.png`, fullPage: true })

  await page.getByRole('button', { name: 'Reset demo' }).click()
  await expect(pharmacy.getByText('No requests yet')).toBeVisible()
  await expect(patient.locator('.finder input')).toBeVisible()
  await expect(patient.locator('.dock')).toHaveCount(0)
})

test('the page says when the connection is lost', async ({ browser }) => {
  const page = await open(browser, '/pharmacy/1', 'en')
  await expect(page.getByText('No requests yet')).toBeVisible()
  // Playwright cannot stop what a shared worker asks for, so this page connects by itself.
  await page.addInitScript(() => Reflect.deleteProperty(globalThis, 'SharedWorker'))
  await page.route('**/v1/demo/streams?*', async (route) => route.abort())
  await page.reload()
  await expect(page.getByText('Connection lost')).toBeVisible()
  await page.unroute('**/v1/demo/streams?*')
  await expect(page.getByText('Connection lost')).toBeHidden()
})
