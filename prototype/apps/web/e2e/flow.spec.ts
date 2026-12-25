import { mkdir } from 'node:fs/promises'

import { languages, messagesIn } from '@dawa/i18n'
import { expect, test } from '@playwright/test'

import type { Language, MessageKey } from '@dawa/i18n'
import type { Browser, Page } from '@playwright/test'

const SCREENSHOTS = 'test-results/screens'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

/** Opens a page as its own person, in one language. */
async function open(browser: Browser, path: string, language: Language): Promise<Page> {
  const context = await browser.newContext()
  await context.addInitScript((value) => localStorage.setItem('dawa.language', value), language)
  const page = await context.newPage()
  await page.goto(path)
  return page
}

async function expectToFit(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'the page must not scroll sideways at 360 px').toBe(0)
  const cutOff = await page
    .locator('.mantine-Button-label')
    .evaluateAll((labels) =>
      labels
        .filter((label) => label.scrollWidth > label.clientWidth)
        .map((label) => label.textContent),
    )
  expect(cutOff, 'no button text may be cut off').toEqual([])
}

for (const language of languages) {
  test(`one patient and two pharmacies finish without reloading: ${language}`, async ({
    browser,
  }) => {
    const texts = messagesIn(language)
    const text = (key: MessageKey, values: Record<string, number> = {}): string =>
      texts[key].replaceAll(/\{(\w+)\}/gu, (_, name: string) => String(values[name]))
    const shot = async (page: Page, name: string): Promise<void> => {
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
    await patient.getByRole('radio', { name: 'Salbutamol' }).click()
    await patient.getByRole('button', { name: text('patient.more') }).click()
    await shot(patient, '1-ask')
    await patient.getByRole('button', { name: text('patient.ask') }).click()
    await expect(
      patient.getByText(text('patient.progress', { asked: 3, answered: 0 })),
    ).toBeVisible()

    // 2 and 3. The request appears by itself, and so do the answers
    await expect(two.getByText('Salbutamol')).toBeVisible()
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
    await one.getByRole('button', { name: text('staff.setAside'), exact: true }).click()

    // 5. Pickup code
    const code = patient.getByTestId('pickup-code')
    await expect(code).toHaveText(/^[A-HJKMNP-Z2-9]{6}$/u)
    await shot(patient, '4-code')
    await two.getByLabel(text('staff.code')).fill(await code.innerText())
    await two.getByRole('button', { name: text('staff.check') }).click()
    await expect(two.getByRole('alert')).toHaveText(text('error.code'))
    await shot(two, '5-wrong-code')
    await one.getByLabel(text('staff.code')).fill(await code.innerText())
    await one.getByRole('button', { name: text('staff.check') }).click()
    await expect(one.getByText(text('staff.handOver'))).toBeVisible()
    await shot(one, '6-hand-over')
    await one.getByRole('button', { name: text('staff.collected') }).click()

    // 6. Collected
    await expect(one.getByText(text('staff.done'))).toBeVisible()
    await expect(patient.getByText(text('patient.collected'))).toBeVisible()
    await shot(patient, '7-collected')
    await patient.getByRole('button', { name: text('patient.again') }).click()
    await expect(patient.getByRole('radio')).toHaveCount(12)
  })
}

test('no pharmacy has the medicine', async ({ browser }) => {
  const patient = await open(browser, '/patient', 'en')
  await patient.getByRole('radio', { name: 'Warfarin' }).click()
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
  for (const number of [1, 2, 3]) {
    const pharmacy = await open(browser, `/pharmacy/${number}`, 'en')
    await pharmacy.getByRole('button', { name: 'Not available' }).click()
  }
  await expect(patient.getByText('No pharmacy has it right now.')).toBeVisible()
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
  await patient.getByRole('radio', { name: 'Metformin' }).click()
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
  await expect(pharmacy.getByText('Metformin')).toBeVisible()
  await page.screenshot({ path: `${SCREENSHOTS}/demo.png`, fullPage: true })

  await page.getByRole('button', { name: 'Reset demo' }).click()
  await expect(pharmacy.getByText('No requests yet')).toBeVisible()
  await expect(patient.getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(patient.getByRole('radio')).toHaveCount(12)
})

test('the page says when the connection is lost', async ({ browser }) => {
  const page = await open(browser, '/pharmacy/1', 'en')
  await expect(page.getByText('No requests yet')).toBeVisible()
  await page.route('**/v1/streams/**', async (route) => route.abort())
  await page.reload()
  await expect(page.getByText('Connection lost')).toBeVisible()
  await page.unroute('**/v1/streams/**')
  await expect(page.getByText('Connection lost')).toBeHidden()
})
