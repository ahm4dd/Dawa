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
  tab,
  test,
  textsIn,
} from './helpers'

import type { Language } from '@dawa/i18n'
import type { Browser, Locator, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const LAPTOP = { width: 1366, height: 768 }
const PHONE = { viewport: { width: 360, height: 740 } }

/** A patient asks, pharmacy 1 has it, and the patient reserves it. */
async function reserved(
  browser: Browser,
  one: Page,
  language: Language,
  medicine: string,
): Promise<Page> {
  const text = textsIn(language)
  const patient = await open(browser, '/patient/find', language)
  await pick(patient, medicine)
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  const card = one.locator('main article').filter({ hasText: medicine })
  await card.getByRole('button', { name: text('staff.available'), exact: true }).click()
  await patient
    .getByRole('button', { name: `${text('patient.reserve')}: ` })
    .first()
    .click()
  return patient
}

for (const language of languages) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`FR-NOT-010 a reservation stands beside the requests: ${language}, ${colorScheme}`, async ({
      browser,
    }) => {
      const text = textsIn(language)
      const one = await open(browser, '/pharmacy/1', language, { viewport: LAPTOP, colorScheme })
      const field = one.getByLabel(text('staff.code'))
      const before = await field.boundingBox()
      await reserved(browser, one, language, 'Salbutamol')

      const side = one.locator('.side')
      await expect(side.getByText(text('staff.asideCount', { count: 1 }))).toBeInViewport()
      await expect(one.locator('.running')).toBeHidden()
      // Somebody may be typing a code, so the field stays where it is.
      expect(await field.boundingBox()).toEqual(before)
      // The notice lies over the title for a moment, as on every page.
      const notices = one.locator('.alerts .alert')
      while ((await notices.count()) > 0) {
        await notices
          .first()
          .getByRole('button', { name: text('app.close') })
          .click()
        await atRest(one)
      }
      await expectToFit(one)
      await expectContrast(one)
      await one.screenshot({ path: `${SCREENSHOTS}/${language}-beside-${colorScheme}.png` })

      await side.getByRole('button', { name: text('staff.setAside'), exact: true }).click()
      await expect(side.locator('article')).toHaveCount(0)
      await tab(one, text('staff.reservations')).click()
      await expect(one.getByText(text('staff.ready'))).toBeVisible()
    })
  }
}

test('what ends first comes first, and "Reserved" does not show it twice', async ({ browser }) => {
  const text = textsIn('en')
  const one = await open(browser, '/pharmacy/1', 'en', { viewport: LAPTOP })
  await reserved(browser, one, 'en', 'Salbutamol')
  const side = one.locator('.side')
  await expect(side.locator('article')).toHaveCount(1)
  await reserved(browser, one, 'en', 'Metformin')
  await expect(side.locator('article')).toHaveCount(2)
  await expect(side.locator('article').first()).toContainText('Salbutamol')

  // Every one can be reached, although the pickup stays.
  await side.locator('article').last().getByRole('button').last().scrollIntoViewIfNeeded()
  await expect(side.locator('article').last().getByRole('button').last()).toBeInViewport()

  for (const medicine of ['Amoxicillin', 'Ibuprofen']) {
    const patient = await open(browser, '/patient/find', 'en')
    await pick(patient, medicine)
    await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
    await expect(one.locator('main article').filter({ hasText: medicine })).toBeVisible()
  }
  const unanswered = one
    .locator('main article')
    .filter({ has: one.getByRole('button', { name: text('staff.available'), exact: true }) })
  await expect(unanswered).toHaveCount(2)
  await expect(unanswered.first()).toContainText('Amoxicillin')

  // At the end of a long page, the pickup is still there.
  await one.evaluate(() => scrollTo(0, document.body.scrollHeight))
  expect(await one.evaluate(() => scrollY)).toBeGreaterThan(200)
  await side.evaluate((column) => column.scrollTo(0, 0))
  await expect(one.getByLabel(text('staff.code'))).toBeInViewport({ ratio: 1 })

  await tab(one, text('staff.reservations')).click()
  await expect(one.locator('main article')).toHaveCount(2)
  await expect(one.locator('main article').first()).toContainText('Salbutamol')
  await expect(side.locator('article')).toHaveCount(0)
})

test('NFR-USE-01 a new request below the edge is announced, and a tap leads to it', async ({
  browser,
}) => {
  const text = textsIn('en')
  const one = await open(browser, '/pharmacy/1', 'en', PHONE)
  const asks = async (medicine: string): Promise<void> => {
    const patient = await open(browser, '/patient/find', 'en')
    await pick(patient, medicine)
    await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
    await expect(one.locator('main article').filter({ hasText: medicine })).toHaveCount(1)
  }
  const notice = one.locator('.alerts .alert')
  // The first one can be seen, so a notice would only lie over it.
  await asks('Salbutamol')
  await expect(one.locator('main article')).toBeInViewport()
  await expect(notice).toHaveCount(0)

  await asks('Metformin')
  await asks('Amoxicillin')
  const last = one.locator('main article').last()
  await expect(last).toContainText('Amoxicillin')
  await expect(last).not.toBeInViewport()
  await expect(notice.first()).toContainText('Amoxicillin')
  await notice.first().getByRole('link').click()
  await expect(
    last.getByRole('button', { name: text('staff.available'), exact: true }),
  ).toBeInViewport()

  // Also from another page, which has to open first.
  await tab(one, text('staff.pharmacy')).click()
  const patient = await open(browser, '/patient/find', 'en')
  await pick(patient, 'Ibuprofen')
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  await notice.first().getByRole('link', { name: 'Ibuprofen' }).click()
  await expect(
    one
      .locator('main article')
      .last()
      .getByRole('button', { name: text('staff.available'), exact: true }),
  ).toBeInViewport()
  await expect(one.locator('main article').last()).toContainText('Ibuprofen')
})

test('FR-NOT-020 a notice brings the patient to the top of the request', async ({ browser }) => {
  const text = textsIn('en')
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en', PHONE),
    open(browser, '/pharmacy/1', 'en', PHONE),
  ])
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  await expect(patient).toHaveURL(/activity\/.+/u)
  await tab(patient, text('patient.find')).click()
  await patient.locator('.finder input').fill('am')
  await expect(patient.locator('.result').nth(8)).toBeVisible()
  const depth = async (): Promise<number> => patient.evaluate(() => scrollY)
  await patient.evaluate(() => scrollTo(0, 600))
  expect(await depth()).toBeGreaterThan(200)
  await one.getByRole('button', { name: text('staff.available'), exact: true }).click()
  await patient.locator('.alerts .alert').first().getByRole('link').click()
  await expect(patient).toHaveURL(/activity\/.+/u)
  await expect.poll(depth).toBe(0)
})

const SET_ASIDE = { name: textsIn('en')('staff.setAside'), exact: true }

const cancel = async (patient: Page): Promise<void> => {
  const text = textsIn('en')
  await patient.getByRole('button', { name: text('patient.cancel'), exact: true }).click()
  await patient.getByRole('button', { name: text('patient.cancelYes'), exact: true }).click()
}

test('NFR-ACC-01 the keyboard goes from one reservation to the next', async ({ browser }) => {
  const one = await open(browser, '/pharmacy/1', 'en', { viewport: LAPTOP })
  const patient = await reserved(browser, one, 'en', 'Salbutamol')
  await reserved(browser, one, 'en', 'Metformin')
  await reserved(browser, one, 'en', 'Amoxicillin')
  const cards = one.locator('.side article')
  await expect(cards).toHaveCount(3)

  // The patient cancels the first one while the keyboard is on the second one, and stays there.
  const button = (name: string): Locator =>
    cards.filter({ hasText: name }).getByRole('button', SET_ASIDE)
  await button('Metformin').focus()
  await cancel(patient)
  await expect(cards).toHaveCount(2)
  await expect(button('Metformin')).toBeEnabled()
  await expect(button('Metformin')).toBeFocused()

  // What a fast second tap would hit in the moment in which the next card has moved up.
  const isOffAtOnce = one.evaluate(
    async () =>
      new Promise((answer) => {
        const look = (): void => {
          const left = [...document.querySelectorAll('.side article')]
          if (left.length > 1) requestAnimationFrame(look)
          else answer(left[0]?.querySelector('button')?.ariaDisabled)
        }
        look()
      }),
  )
  await button('Amoxicillin').press('Enter')
  expect(await isOffAtOnce).toBe('true')
  await expect(cards).toHaveCount(1)
  await expect(cards).toBeFocused()

  // After the last one it is the title, and whoever has scrolled down stays there.
  await one.setViewportSize({ width: 1366, height: 500 })
  await one.evaluate(() => scrollTo(0, 150))
  const depth = async (): Promise<number> => one.evaluate(() => Math.round(scrollY))
  await expect(button('Metformin')).toBeEnabled()
  await one.keyboard.press('Tab')
  const before = await depth()
  expect(before).toBeGreaterThan(100)
  await one.keyboard.press('Enter')
  await expect(cards).toHaveCount(0)
  await expect(one.locator('h1')).toBeFocused()
  expect(await depth()).toBe(before)
})

test('NFR-ACC-01 on a phone, the next reservation takes the place of the last one', async ({
  browser,
}) => {
  const text = textsIn('en')
  const one = await open(browser, '/pharmacy/1', 'en', PHONE)
  for (const medicine of ['Salbutamol', 'Metformin', 'Amoxicillin']) {
    await reserved(browser, one, 'en', medicine)
  }
  await tab(one, text('staff.reservations')).click()
  const cards = one.locator('main article.card')
  await expect(cards).toHaveCount(3)
  await atRest(one)
  // The worst order: the list is the last of all answers that come after the command.
  await one.route('**/v1/pharmacies/*/reservations', async (route) => {
    await others
    await route.continue()
  })
  const others = Promise.all(
    ['broadcasts', 'reservations/ended', 'profile'].map(async (path) =>
      one.waitForResponse(`**/v1/pharmacies/*/${path}`),
    ),
  )
  await cards.first().getByRole('button', SET_ASIDE).click()
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toBeFocused()
  await atRest(one)
  await expect(cards.first()).toContainText('Metformin')
  await expect(cards.first().getByRole('button', SET_ASIDE)).toBeInViewport({ ratio: 1 })
  await expect(one.locator('h1')).toBeInViewport()
  await one.screenshot({ path: `${SCREENSHOTS}/en-next-card.png` })
})

test('FR-NOT-010 a cancelled reservation below the edge is announced', async ({ browser }) => {
  const text = textsIn('en')
  const one = await open(browser, '/pharmacy/1', 'en', PHONE)
  const patient = await reserved(browser, one, 'en', 'Salbutamol')
  await reserved(browser, one, 'en', 'Metformin')
  await tab(one, text('staff.reservations')).click()
  await expect(one.locator('main article')).toHaveCount(2)
  const row = one.locator('main article').filter({ hasText: text('staff.cancelled') })
  // The worst order: the new row is there while the old card still stands at the top.
  await one.route('**/v1/pharmacies/*/reservations', async (route) => {
    await row.waitFor()
    await route.continue()
  })
  await cancel(patient)
  const notice = one.locator('.alerts .alert').filter({ hasText: text('news.cancelled') })
  await expect(notice).toBeVisible()
  await expect(one.locator('main article')).toHaveCount(2)
  await expect(row).not.toBeInViewport({ ratio: 0.5 })
  await notice.getByRole('link').click()
  await expect(row).toBeInViewport({ ratio: 1 })
})
