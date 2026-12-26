import { expect, test } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open } from './helpers'

import type { Page } from '@playwright/test'

test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

/** Counts the notes that a page plays. Touches it first, as a browser demands before any sound. */
async function listenTo(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const counted = globalThis as unknown as { notes: number }
    counted.notes = 0
    const { start } = AudioScheduledSourceNode.prototype
    AudioScheduledSourceNode.prototype.start = function count(when) {
      counted.notes += 1
      start.call(this, when)
    }
  })
  await page.locator('h1').click()
  return async () => page.evaluate(() => (globalThis as unknown as { notes: number }).notes)
}

async function ask(patient: Page, medicine: string): Promise<void> {
  await patient.getByRole('radio', { name: medicine }).click()
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
}

test('FR-NOT-016 a reservation is announced, rings, and rings again until it is set aside', async ({
  browser,
}) => {
  const [patient, one] = await Promise.all([
    open(browser, '/patient', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  await expect(one.getByText('No requests yet')).toBeVisible()
  await expect(one.getByText('This page is silent')).toBeVisible()
  const notes = await listenTo(one)
  await expect(one.getByText('This page is silent')).toBeHidden()

  await ask(patient, 'Metformin')
  await expect(one).toHaveTitle('(1) Dawa')
  await expect.poll(notes).toBe(4)
  await one.getByRole('button', { name: 'Available', exact: true }).click()
  await expect(one).toHaveTitle('Dawa')

  await one.clock.install()
  await patient.getByRole('button', { name: 'Reserve: Demo Pharmacy 1' }).click()
  const notice = one.locator('.alert')
  await expect(notice).toContainText('Reserved. Please set it aside.')
  await expect(notice).toContainText('Metformin')
  await expect.poll(notes).toBe(16)
  await one.clock.runFor(1000)
  await expectToFit(one)

  // Nobody reacts. The notice goes, the bar stays, and after two minutes it rings again.
  await one.clock.runFor(9000)
  await expect(notice).toHaveCount(0)
  await expect(one.locator('.running')).toContainText('1 reservation to set aside')
  await one.clock.runFor(120_000)
  await expect.poll(notes).toBe(28)
  await one.locator('.running').click()
  await one.getByRole('button', { name: 'Set aside', exact: true }).click()
  await expect(one.getByText('Waiting for the patient')).toBeVisible()
  await one.clock.runFor(240_000)
  expect(await notes()).toBe(28)
})

test('FR-NOT-020 the patient hears of an answer on every page, and sound can be turned off', async ({
  browser,
}) => {
  const [patient, one, two] = await Promise.all([
    open(browser, '/patient', 'en'),
    open(browser, '/pharmacy/1', 'en'),
    open(browser, '/pharmacy/2', 'en'),
  ])
  await ask(patient, 'Metformin')
  await patient.getByRole('link', { name: 'Settings' }).click()
  const notes = await listenTo(patient)
  // A "no" is counted and not announced (FR-RSP-009).
  await two.getByRole('button', { name: 'Not available' }).click()
  await one.getByRole('button', { name: 'Available', exact: true }).click()
  const notice = patient.locator('.alert')
  await expect(notice).toContainText('Demo Pharmacy 1 has it')
  await expect.poll(notes).toBe(6)
  await expect(patient.getByText('Demo Pharmacy 2')).toHaveCount(0)

  await patient.getByRole('switch', { name: 'Sound' }).click()
  await notice.getByRole('link').click()
  await patient.getByRole('button', { name: 'Reserve' }).click()
  await one.getByRole('link', { name: 'Reserved' }).first().click()
  await one.getByRole('button', { name: 'Set aside', exact: true }).click()
  await expect(patient.getByTestId('pickup-code')).toBeVisible()
  expect(await notes()).toBe(6)

  // The story, with the pharmacy that said yes and without the one that said no.
  const story = patient.locator('.timeline li')
  await expect(story).toHaveCount(4)
  await expect(story.nth(0)).toContainText('You asked 3 pharmacies')
  await expect(story.nth(1)).toContainText('Demo Pharmacy 1 has it')
  await expect(story.nth(2)).toContainText('You reserved it at Demo Pharmacy 1')
  await expect(story.nth(3)).toContainText('Demo Pharmacy 1 set it aside for you')
  await expect(story.nth(3)).toContainText('just now')
  const code = (await patient.getByTestId('pickup-code').textContent()) ?? ''
  await patient.getByRole('link', { name: 'Activity' }).click()
  await expect(patient.locator('.entry')).toContainText('Ready at Demo Pharmacy 1')
  await expect(patient.locator('.entry')).toContainText(code)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`NFR-ACC-01 notices and the story are readable: ${colorScheme}`, async ({ browser }) => {
    const [patient, one] = await Promise.all([
      open(browser, '/patient', 'en', { colorScheme }),
      open(browser, '/pharmacy/1', 'en', { colorScheme }),
    ])
    await ask(patient, 'Metformin')
    await one.getByRole('button', { name: 'Available', exact: true }).click()
    await patient.getByRole('button', { name: 'Reserve' }).click()
    await expect(one.locator('.alert')).toBeVisible()
    await expectContrast(one)
    await patient.getByRole('link', { name: 'Find', exact: true }).click()
    await one.getByRole('link', { name: 'Reserved' }).first().click()
    await one.getByRole('button', { name: 'Set aside', exact: true }).click()
    await expect(patient.locator('.alert')).toBeVisible()
    await expectContrast(patient)
    await patient.locator('.alert a').click()
    await expect(patient.locator('.alert')).toHaveCount(0)
    // The page moves to the news first.
    await expect.poll(async () => patient.evaluate(() => scrollY)).toBe(0)
    await patient.locator('.timeline').scrollIntoViewIfNeeded()
    await expectContrast(patient)
    await patient.getByRole('link', { name: 'Activity' }).click()
    await expect(patient.locator('.entry')).toBeVisible()
    await expectContrast(patient)
  })
}

test('every page loads, however many tabs are open', async ({ browser }) => {
  const first = await open(browser, '/demo', 'en', { viewport: { width: 1440, height: 900 } })
  await expect(first.frameLocator('iframe[title="Patient"]').getByRole('radio')).toHaveCount(40)
  const paths = ['/pharmacy/1', '/pharmacy/2', '/pharmacy/3', '/patient', '/pharmacy/1', '/demo']
  const tabs: Page[] = []
  for (const path of paths) {
    const tab = await first.context().newPage()
    await tab.goto(path)
    await expect(tab.locator('h1')).toBeVisible()
    tabs.push(tab)
  }
  // Closing a tab does not end the connection of the others.
  await tabs[0]?.close()
  await ask(tabs[3] as Page, 'Metformin')
  for (const tab of [tabs[1], tabs[2], tabs[4]]) {
    await expect((tab as Page).getByRole('button', { name: 'Not available' })).toBeVisible()
  }
})

test('a menu shrinks into its button until nothing is left', async ({ browser }) => {
  const page = await open(browser, '/patient/settings', 'en')
  await page.getByRole('button', { name: 'Language: English' }).click()
  await atRest(page)
  const widths = await page.evaluate(async () => {
    const menu = document.querySelector('.menu')
    if (!menu) return []
    const seen: number[] = []
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    document.querySelector<HTMLElement>('.menu__button')?.click()
    while (menu.isConnected && seen.length < 200) {
      seen.push(menu.getBoundingClientRect().width)
      await new Promise(requestAnimationFrame)
    }
    return seen
  })
  expect(widths.length).toBeGreaterThan(5)
  expect(widths).toEqual(widths.toSorted((a, b) => b - a))
  expect(widths.at(-1)).toBeLessThan((widths[0] ?? 0) * 0.12)
})
