import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  SCREENSHOTS,
  sizesAfterClick,
  tab,
  find,
  pick,
  test,
  textsIn,
} from './helpers'

import type { Locator, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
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

async function heightOf(each: Locator): Promise<number | undefined> {
  await expect(each).toBeVisible()
  // While it springs into place, it is larger for a moment.
  await atRest(each.page())
  return (await each.boundingBox())?.height
}

async function ask(patient: Page, medicine: string): Promise<void> {
  await pick(patient, medicine)
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
}

test('FR-NOT-016 a reservation is announced, rings, and rings again until it is set aside', async ({
  browser,
}) => {
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en'),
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
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1', 'en'),
    open(browser, '/pharmacy/2', 'en'),
  ])
  await ask(patient, 'Metformin')
  await tab(patient, 'Settings').click()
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
  await tab(one, 'Reserved').click()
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
  await tab(patient, 'Activity').click()
  await expect(patient.locator('.entry')).toContainText('Ready at Demo Pharmacy 1')
  await expect(patient.locator('.entry')).toContainText(code)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`NFR-ACC-01 notices and the story are readable: ${colorScheme}`, async ({ browser }) => {
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', 'en', { colorScheme }),
      open(browser, '/pharmacy/1', 'en', { colorScheme }),
    ])
    await ask(patient, 'Metformin')
    await one.getByRole('button', { name: 'Available', exact: true }).click()
    await patient.getByRole('button', { name: 'Reserve' }).click()
    await expect(one.locator('.alert')).toBeVisible()
    await expectContrast(one)
    await tab(patient, 'Find').click()
    await tab(one, 'Reserved').click()
    await one.getByRole('button', { name: 'Set aside', exact: true }).click()
    await expect(patient.locator('.alert')).toBeVisible()
    await expectContrast(patient)
    await patient.locator('.alert a').click()
    await expect(patient.locator('.alert')).toHaveCount(0)
    // The page moves to the news first.
    await expect.poll(async () => patient.evaluate(() => scrollY)).toBe(0)
    await patient.locator('.timeline').scrollIntoViewIfNeeded()
    await expectContrast(patient)
    await tab(patient, 'Activity').click()
    await expect(patient.locator('.entry')).toBeVisible()
    await expectContrast(patient)
  })
}

test('every page loads, however many tabs are open', async ({ browser }) => {
  const first = await open(browser, '/demo', 'en', { viewport: { width: 1440, height: 900 } })
  await expect(
    first.frameLocator('iframe[title="Patient"]').getByRole('link', { name: 'Find a medicine' }),
  ).toBeVisible()
  const paths = [
    '/pharmacy/1',
    '/pharmacy/2',
    '/pharmacy/3',
    '/patient/find',
    '/pharmacy/1',
    '/demo',
  ]
  const tabs: Page[] = []
  for (const path of paths) {
    const other = await first.context().newPage()
    await other.goto(path)
    await expect(other.locator('h1')).toBeVisible()
    tabs.push(other)
  }
  // Closing a tab does not end the connection of the others.
  await tabs[0]?.close()
  await tabs[3]?.goto('/patient/find')
  await ask(tabs[3] as Page, 'Metformin')
  for (const other of [tabs[1], tabs[2], tabs[4]]) {
    await expect((other as Page).getByRole('button', { name: 'Not available' })).toBeVisible()
  }
})

test('a menu shrinks into its button until nothing is left', async ({ browser }) => {
  const page = await open(browser, '/patient/settings', 'en')
  await page.getByRole('button', { name: 'Language: English' }).click()
  await atRest(page)
  const widths = await sizesAfterClick(page, '.menu__button', '.menu', 'width')
  expect(widths).toHaveLength(7)
  expect(widths).toEqual(widths.toSorted((a, b) => b - a))
  expect(widths[0]).toBeGreaterThan(100)
  expect(widths.at(-1)).toBeLessThan(5)
  await expect(page.locator('.menu')).toHaveCount(0)
})

test('several notices form a deck that unfolds, and each can be closed', async ({ browser }) => {
  const [first, second, one] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  // What a page finds when it opens is not news.
  await expect(one.getByText('No requests yet')).toBeVisible()
  await tab(one, 'Pharmacy').click()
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
  await tab(one, 'Requests').click()
  await one.getByRole('button', { name: 'Available', exact: true }).first().click()
  await one.getByRole('button', { name: 'Available', exact: true }).first().click()
  await tab(one, 'Pharmacy').click()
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
  const page = await open(browser, '/patient/find', 'en')
  await find(page, 'Salbutamol')
  const chosen = page.getByRole('radio').nth(3)
  const bar = (await page.locator('.tabs__pill').boundingBox())?.height ?? 0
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
  const grown = await sizesAfterClick(page, `#${id}`, '.dock', 'height')
  // Only the glass changes. The list stays where it is.
  expect(await page.evaluate(() => (globalThis as unknown as { moved: string[] }).moved)).toEqual([
    'glass dock',
  ])
  expect(grown).toHaveLength(7)
  expect(grown[0]).toBeCloseTo(bar, 0)
  expect(grown.at(-1)).toBeGreaterThan(bar * 2.4)
  await atRest(page)
  await expect(page.locator('.tabs__tab').first()).toBeHidden()
  // What was chosen is not covered by what has grown.
  const [row, dock] = await Promise.all([chosen.boundingBox(), page.locator('.dock').boundingBox()])
  expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(dock?.y ?? 0)

  const back = await sizesAfterClick(page, '.dock .round--plain', '.dock', 'height')
  expect(back).toHaveLength(7)
  expect(back).toEqual(back.toSorted((a, b) => b - a))
  expect(back.at(-1)).toBeCloseTo(bar, 0)
  await expect(page.locator('.dock')).toHaveCount(0)
  await expect(page.locator('.tabs__tab').first()).toBeVisible()
  await expect(chosen).toBeFocused()
})

test('a very long medicine name does not make what floats large', async ({ browser }) => {
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  await find(patient, 'T-Lysyal')
  await patient.getByRole('radio').first().click()
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
  await one.getByRole('button', { name: 'Available', exact: true }).click()
  await patient.getByRole('button', { name: 'Reserve' }).click()
  // At most two lines for what happened, two for the name and one for the packs.
  expect(await heightOf(one.locator('.alert__about'))).toBeLessThan(115)
  // The bar comes when the notice has gone.
  await one.getByRole('button', { name: 'Close' }).click()
  expect(await heightOf(one.locator('.running'))).toBeLessThan(100)
  await tab(patient, 'Find').click()
  expect(await heightOf(patient.locator('.running'))).toBeLessThan(100)
})

for (const language of languages) {
  test(`FR-NOT-016 FR-NOT-020 a notice says how many packs, and no bar repeats it: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const PHONE = { viewport: { width: 360, height: 740 } }
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', language, PHONE),
      open(browser, '/pharmacy/1', language, PHONE),
    ])
    const name = text('pharmacy.name', { number: 1 })
    await expect(one.getByText(text('staff.noRequests'))).toBeVisible()
    await tab(one, text('staff.pharmacy')).click()
    await pick(patient, 'Metformin')
    for (const _ of [2, 3])
      await patient.getByRole('button', { name: text('patient.more') }).click()
    await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()

    const notice = one.locator('.alert')
    await expect(notice).toContainText(text('news.request'))
    await expect(notice).toContainText(text('packs.count', { packs: 3 }))

    // The pharmacy has only two. The patient is somewhere else, and reads that in the notice.
    await tab(patient, text('patient.find')).click()
    const bar = patient.locator('[data-shown=true] > .running')
    await expect(bar).toBeVisible()
    await tab(one, text('staff.requests')).click()
    await one.getByRole('button', { name: text('staff.some'), exact: true }).click()
    await one.getByRole('dialog').locator('.pickup__done').click()
    const offer = patient.locator('.alert')
    await expect(offer).toContainText(text('event.offer', { pharmacy: name }))
    await expect(offer).toContainText(text('packs.count', { packs: 2 }))
    await expect(bar).toHaveCount(0)
    await atRest(patient)
    await expectToFit(patient)
    await patient.screenshot({ path: `${SCREENSHOTS}/${language}-notice-patient.png` })
    await expectContrast(patient)
    await offer.getByRole('button', { name: text('app.close') }).click()
    await expect(bar).toBeVisible()

    // The pharmacy is somewhere else when the patient reserves.
    await tab(one, text('staff.pharmacy')).click()
    await bar.click()
    await patient.getByRole('button', { name: `${text('offer.see')}: ${name}` }).click()
    await patient.getByRole('dialog').locator('.pickup__done').click()
    const reserved = one.locator('.alert').filter({ hasText: text('news.reserved') })
    await expect(reserved).toContainText(text('packs.count', { packs: 2 }))
    const waiting = one.locator('[data-shown=true] > .running')
    await expect(waiting).toHaveCount(0)
    await atRest(one)
    await expectToFit(one)
    await one.screenshot({ path: `${SCREENSHOTS}/${language}-notice-pharmacy.png` })
    await reserved.getByRole('button', { name: text('app.close') }).click()
    await expect(waiting).toContainText(text('packs.count', { packs: 2 }))
  })
}
