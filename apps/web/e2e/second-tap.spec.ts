import { mkdir } from 'node:fs/promises'

import { expect } from '@playwright/test'

import { atRest, menuAtRest, open, pick, SCREENSHOTS, tab, test, textsIn } from './helpers'

import type { Browser, Locator, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const text = textsIn('en')
const PHONE = { viewport: { width: 360, height: 740 } }

async function asks(browser: Browser, medicine: string): Promise<Page> {
  const patient = await open(browser, '/patient/find', 'en')
  await pick(patient, medicine)
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  return patient
}

const button = (within: Page | Locator, name: string): Locator =>
  within.getByRole('button', { name, exact: true })

/** Taps, and once more in the same place as soon as what was there has gone. */
async function tapTwice(page: Page, thing: Locator): Promise<void> {
  const box = await thing.boundingBox()
  if (!box) throw new Error('nothing to tap')
  const place = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.click(place.x, place.y)
  await page.waitForFunction(
    ({ x, y }) => !document.elementFromPoint(x, y)?.closest('[role=menu]'),
    place,
  )
  await page.mouse.click(place.x, place.y)
}

test('NFR-USE-06 a fast second tap on a reason does not answer the question', async ({
  browser,
}) => {
  const one = await open(browser, '/pharmacy/1', 'en', PHONE)
  const patient = await asks(browser, 'Salbutamol')
  await button(one, text('staff.available')).click()
  await patient.getByRole('button', { name: `${text('patient.reserve')}: ` }).click()
  await tab(one, text('staff.reservations')).click()
  await button(one, text('staff.setAside')).click()
  await button(one, text('staff.cannotKeep')).click()
  await menuAtRest(one)
  await tapTwice(one, one.getByRole('menuitem').last())
  const question = one.getByRole('dialog')
  await expect(question).toBeVisible()
  await atRest(one)
  await expect(question).toBeVisible()
  // The tap that was not taken has not taken the keyboard out of the question either.
  await expect(question.locator(':focus')).toHaveCount(1)
  // A moment later the same place works again.
  await button(question, text('patient.keep')).click()
  await expect(question).toBeHidden()
  // A tap between the choices is none, and the menu stays.
  await button(one, text('staff.cannotKeep')).click()
  await menuAtRest(one)
  const menu = await one.getByRole('menu').boundingBox()
  await one.mouse.click((menu?.x ?? 0) + (menu?.width ?? 0) / 2, (menu?.y ?? 0) + 2)
  expect(await one.locator('.shield').count()).toBe(0)
  await one.keyboard.press('Escape')
  await expect(one.getByRole('menu')).toBeHidden()
  // The keyboard has no second tap.
  await button(one, text('staff.cannotKeep')).press('Enter')
  await menuAtRest(one)
  await one.keyboard.press('ArrowDown')
  await one.keyboard.press('Enter')
  // At once, because it leaves by itself.
  expect(await one.locator('.shield').count()).toBe(0)
  await expect(question).toBeVisible()
})

test('FR-NOT-010 the other notices do not cover the card that one has opened', async ({
  browser,
}) => {
  const one = await open(browser, '/pharmacy/1/requests', 'en', PHONE)
  for (const medicine of ['Salbutamol', 'Ibuprofen', 'Metformin', 'Amoxicillin', 'Warfarin']) {
    await asks(browser, medicine)
    await expect(one.locator('main article').filter({ hasText: medicine })).toHaveCount(1)
  }
  await one.getByRole('button', { name: text('news.all') }).click()
  await atRest(one)
  await one.locator('.alerts').getByRole('link', { name: 'Metformin' }).click()
  const card = one.locator('main article').filter({ hasText: 'Metformin' })
  await expect(card).toBeVisible()
  await atRest(one)
  await one.screenshot({ path: `${SCREENSHOTS}/en-below-notices.png` })
  const front = one.locator('.alert[data-behind=false][data-leaving=false]')
  await expect(front).toHaveCount(1)
  const [notice, place] = [await front.boundingBox(), await card.boundingBox()]
  // The edges of two more notices look out below the first one.
  expect(place?.y).toBeGreaterThan((notice?.y ?? 0) + (notice?.height ?? 999) + 18)
  await expect(button(card, text('staff.available'))).toBeInViewport({ ratio: 1 })
})

test('NFR-ACC-02 in a low window, the camera leaves room for the button below it', async ({
  browser,
}) => {
  const one = await open(browser, '/pharmacy/1', 'en', { viewport: { width: 1000, height: 480 } })
  const patient = await asks(browser, 'Salbutamol')
  await button(one, text('staff.available')).click()
  await patient.getByRole('button', { name: `${text('patient.reserve')}: ` }).click()
  const side = one.locator('.side')
  await expect(side.locator('article')).toHaveCount(1)
  await one.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.getContext('2d')
    navigator.mediaDevices.getUserMedia = async () => canvas.captureStream()
  })
  await button(side, text('staff.scan')).click()
  await atRest(one)
  await one.screenshot({ path: `${SCREENSHOTS}/en-low-window.png` })
  // Nobody can hold a code in front of a camera and scroll at the same time.
  const fits = await side.evaluate((column) => {
    const edge = column.getBoundingClientRect()
    return [...column.querySelectorAll('.scan, .scan ~ *')].map((each) => {
      const { top, bottom } = each.getBoundingClientRect()
      return top >= edge.top && bottom <= edge.bottom
    })
  })
  expect(fits).toEqual([true, true, true])
  // What has to be set aside is below it, and can be reached.
  const aside = button(side, text('staff.setAside'))
  await aside.scrollIntoViewIfNeeded()
  await expect(aside).toBeInViewport({ ratio: 1 })
})
