import { expect, test } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open } from './helpers'

import type { Locator, Page } from '@playwright/test'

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

test('several notices form a deck that unfolds, and each can be closed', async ({ browser }) => {
  const [first, second, one] = await Promise.all([
    open(browser, '/patient', 'en'),
    open(browser, '/patient', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  // What a page finds when it opens is not news.
  await expect(one.getByText('No requests yet')).toBeVisible()
  const tab = (name: string): Locator => one.locator('.tabs').getByRole('link', { name })
  await tab('Pharmacy').click()
  await ask(first, 'Metformin')
  await expect(one.locator('.alert')).toHaveCount(1)
  await ask(second, 'Warfarin')
  const notices = one.locator('.alert')
  await expect(notices).toHaveCount(2)
  await atRest(one)
  // The newest lies in front, and the other shows only its edge.
  await expect(notices.nth(0)).toContainText('Warfarin')
  await expect(notices.nth(1)).toHaveAttribute('inert')
  const height = async (): Promise<number> =>
    one.evaluate(() => {
      const [top, low] = [...document.querySelectorAll('.alert')].map((each) =>
        each.getBoundingClientRect(),
      )
      return (low?.bottom ?? 0) - (top?.bottom ?? 0)
    })
  expect(await height()).toBeLessThan(12)

  await one.getByRole('button', { name: 'All notices' }).click()
  await atRest(one)
  expect(await height()).toBeGreaterThan(60)
  await expectContrast(one)
  await expectToFit(one)
  await one.getByRole('button', { name: 'Close' }).first().click()
  await expect(notices).toHaveCount(1)
  await expect(notices).toContainText('Metformin')
  await expect(one.getByRole('button', { name: 'All notices' })).toHaveCount(0)

  // Whoever cancels takes the notice of the reservation away with it.
  await tab('Requests').click()
  await one.getByRole('button', { name: 'Available', exact: true }).first().click()
  await one.getByRole('button', { name: 'Available', exact: true }).first().click()
  await tab('Pharmacy').click()
  for (const patient of [first, second]) {
    await patient.getByRole('button', { name: 'Reserve: Demo Pharmacy 1' }).click()
  }
  const reserved = notices.filter({ hasText: 'Reserved. Please set it aside.' })
  await expect(reserved).toHaveCount(2)
  await first.getByRole('button', { name: 'Cancel reservation' }).click()
  await first.getByRole('button', { name: 'Yes, cancel' }).click()
  await expect(reserved).toHaveCount(1)
  await expect(reserved).toContainText('Warfarin')
})

test('the tabs grow into the pack counter and back, as one piece of glass', async ({ browser }) => {
  const page = await open(browser, '/patient', 'en')
  const chosen = page.getByRole('radio', { name: 'Metformin' })
  const sizes = async (selector: string): Promise<{ start: number[]; seen: number[] }> => {
    const bar = await page.locator('.tabs__pill').boundingBox()
    const seen = await page.evaluate(async (target) => {
      const heights: number[] = []
      document.querySelector<HTMLElement>(target)?.click()
      for (let count = 0; count < 200; count += 1) {
        await new Promise(requestAnimationFrame)
        const dock = document.querySelector('.dock')
        const isMoving = dock?.getAnimations().some(({ playState }) => playState === 'running')
        if (dock) heights.push(dock.getBoundingClientRect().height)
        if (heights.length > 0 && !isMoving) break
      }
      return heights
    }, selector)
    return { start: [bar?.height ?? 0], seen }
  }
  await chosen.scrollIntoViewIfNeeded()
  await atRest(page)
  const id = await chosen.getAttribute('id')
  await page.evaluate(() => {
    const counted = globalThis as unknown as { moved: string[] }
    counted.moved = []
    const { animate } = Element.prototype
    Element.prototype.animate = function count(...how) {
      counted.moved.push(this.className)
      return animate.apply(this, how)
    }
  })
  const { start, seen } = await sizes(`#${id}`)
  // Only the glass changes. The list stays where it is.
  expect(await page.evaluate(() => (globalThis as unknown as { moved: string[] }).moved)).toEqual([
    'glass dock',
  ])
  const [bar = 0] = start
  expect(seen.length).toBeGreaterThan(5)
  expect(seen[0]).toBeLessThan(bar * 1.6)
  expect(seen.at(-1)).toBeGreaterThan(bar * 2.4)
  await atRest(page)
  await expect(page.locator('.tabs__tab').first()).toBeHidden()
  // What was chosen is not covered by what has grown.
  const [row, dock] = await Promise.all([chosen.boundingBox(), page.locator('.dock').boundingBox()])
  expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(dock?.y ?? 0)

  const back = await sizes('.dock .round--plain')
  expect(back.seen).toEqual(back.seen.toSorted((a, b) => b - a))
  expect(back.seen.at(-1)).toBeLessThan(bar * 1.2)
  await expect(page.locator('.dock')).toHaveCount(0)
  await expect(page.locator('.tabs__tab').first()).toBeVisible()
  await expect(chosen).toBeFocused()
})
