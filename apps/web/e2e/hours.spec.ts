import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open, SCREENSHOTS, test, textsIn } from './helpers'

import type { Locator, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const HOURS = '/pharmacy/1/settings/hours'

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png`, fullPage: true })
}

/** The sheet cuts off what is too wide, so the page as a whole does not notice it. */
async function expectInside(sheet: Locator): Promise<void> {
  await atRest(sheet.page())
  const outside = await sheet.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect()
    return [...element.querySelectorAll('input, button')]
      .map((control) => control.getBoundingClientRect())
      .filter((control) => control.left < left || control.right > right).length
  })
  expect(outside).toBe(0)
}

/** In Baghdad, so many days from today. */
const dateIn = (days: number): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format(
    Date.now() + days * 24 * 60 * 60_000,
  )

for (const [index, language] of languages.entries()) {
  const colorScheme = index === 1 ? 'dark' : 'light'
  const viewport = index === 2 ? { width: 320, height: 568 } : { width: 360, height: 740 }

  test(`FR-PHA-015 FR-PHA-016 the owner sets the week and a holiday: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/pharmacy/1/settings', language, { colorScheme, viewport })
    await page.getByRole('link', { name: text('schedule.hint') }).click()
    const sheet = page.getByRole('dialog')
    const save = sheet.getByRole('button', { name: text('details.save') })
    // In Kurdish, most names of weekdays end with the one for Saturday.
    const rowOf = (weekday: 'day.5' | 'day.6' | 'day.7') =>
      page.getByRole('button', { name: new RegExp(`^${text(weekday)}`, 'u') })
    const friday = rowOf('day.5')
    await expect(friday).toContainText(text('schedule.wholeDay'))

    await friday.click()
    await expect(save).toBeDisabled()
    await sheet.getByRole('button', { name: text('schedule.times') }).click()
    await expect(save).toBeDisabled()
    await sheet.getByLabel(text('schedule.from')).fill('16:00')
    await sheet.getByLabel(text('schedule.until')).fill('02:00')
    await expect(sheet.getByText(text('schedule.nextDay'))).toBeVisible()
    await sheet.getByRole('button', { name: text('schedule.more') }).click()
    await sheet.getByLabel(text('schedule.from')).last().fill('01:00')
    await sheet.getByLabel(text('schedule.until')).last().fill('17:00')
    await expect(sheet.getByText(text('schedule.overlap'))).toBeVisible()
    await expect(save).toBeDisabled()
    await sheet.getByLabel(text('schedule.from')).last().fill('09:00')
    await sheet.getByLabel(text('schedule.until')).last().fill('12:00')
    await sheet.getByRole('button', { name: text('day.6'), exact: true }).click()
    await expectInside(sheet)
    await save.scrollIntoViewIfNeeded()
    await shot(page, `hours-weekday-${language}`)
    await save.click()
    await expect(sheet).toBeHidden()
    for (const weekday of ['day.5', 'day.6'] as const) {
      const row = rowOf(weekday)
      await expect(row).toContainText('09:00 – 12:00')
      await expect(row).toContainText('16:00 – 02:00')
    }
    await expect(rowOf('day.7')).toContainText(text('schedule.wholeDay'))

    await page.getByRole('button', { name: text('schedule.addDate') }).click()
    await sheet.getByLabel(text('schedule.date')).fill(dateIn(10))
    await expect(save).toBeDisabled()
    await sheet.getByRole('button', { name: text('schedule.closed') }).click()
    await sheet.getByRole('button', { name: text('schedule.addDuty') }).click()
    await sheet.getByLabel(text('schedule.from')).fill('22:00')
    await sheet.getByLabel(text('schedule.until')).fill('08:00')
    await expectInside(sheet)
    await save.scrollIntoViewIfNeeded()
    await shot(page, `hours-date-${language}`)
    await save.click()
    await expect(sheet).toBeHidden()
    const holiday = page.getByRole('button').filter({ hasText: '22:00 – 08:00' })
    await expect(holiday).toContainText(text('schedule.closed'))
    await expect(holiday).toContainText(text('schedule.duty'))
    await shot(page, `hours-${language}`)

    await holiday.click()
    await sheet.getByRole('button', { name: text('schedule.usual') }).click()
    await sheet.getByRole('button', { name: text('schedule.remove') }).click()
    await save.click()
    await expect(sheet).toBeHidden()
    await expect(page.getByText('22:00 – 08:00')).toHaveCount(0)
  })
}

test('FR-PHA-017 closing counts at once', async ({ browser }) => {
  const text = textsIn('en')
  const page = await open(browser, HOURS, 'en')
  await expect(page.getByText(text('pharmacy.openAlways'))).toBeVisible()
  const sheet = page.getByRole('dialog')
  await page.getByRole('button', { name: text('day.1') }).click()
  await sheet.getByRole('button', { name: text('schedule.closed') }).click()
  for (const weekday of ['day.2', 'day.3', 'day.4', 'day.5', 'day.6', 'day.7'] as const) {
    await sheet.getByRole('button', { name: text(weekday) }).click()
  }
  await sheet.getByRole('button', { name: text('details.save') }).click()
  await expect(page.getByText(text('pharmacy.closedNow'))).toBeVisible()
  // Its requests say why none arrive, and who can change that.
  await page.getByRole('link', { name: text('staff.requests') }).click()
  await expect(page.getByText(text('staff.noHours'))).toBeVisible()
})

test('midnight can be typed, and what was taken back deletes nothing', async ({ browser }) => {
  const text = textsIn('en')
  const page = await open(browser, HOURS, 'en')
  const sheet = page.getByRole('dialog')
  const save = sheet.getByRole('button', { name: text('details.save') })
  const [first, second] = [dateIn(5), dateIn(6)]
  const addDate = page.getByRole('button', { name: text('schedule.addDate') })
  const duty = sheet.getByRole('group', { name: `${text('schedule.duty')} 1` })
  await addDate.click()
  await sheet.getByLabel(text('schedule.date')).fill(first)
  await sheet.getByRole('button', { name: text('schedule.addDuty') }).click()
  await duty.getByLabel(text('schedule.from')).fill('22:00')
  await duty.getByLabel(text('schedule.until')).fill('08:00')
  await save.click()
  await expect(sheet).toBeHidden()

  await addDate.click()
  await sheet.getByRole('button', { name: text('schedule.addDuty') }).click()
  await duty.getByRole('button', { name: text('schedule.remove') }).click()
  await sheet.getByLabel(text('schedule.date')).fill(first)
  await expect(duty.getByLabel(text('schedule.from'))).toHaveValue('22:00')
  await sheet.getByLabel(text('schedule.date')).fill(second)
  await expect(duty).toBeHidden()

  await sheet.getByRole('button', { name: text('schedule.times') }).click()
  const hours = sheet.getByRole('group', { name: `${text('pharmacy.hours')} 1` })
  await hours.getByLabel(text('schedule.from')).fill('00:00')
  await hours.getByLabel(text('schedule.until')).fill('00:00')
  await hours.getByLabel(text('schedule.until')).fill('00:05')
  await save.click()
  await expect(page.getByText('00:00 – 00:05')).toBeVisible()

  // The same with times that were there already.
  await page.getByRole('button', { name: '00:00 – 00:05' }).click()
  await hours.getByLabel(text('schedule.until')).fill('00:00')
  await hours.getByLabel(text('schedule.until')).fill('00:10')
  await save.click()
  await expect(page.getByText('00:00 – 00:10')).toBeVisible()
})

test('a duty removed on one date stays on another', async ({ browser }) => {
  const text = textsIn('en')
  const page = await open(browser, HOURS, 'en')
  const sheet = page.getByRole('dialog')
  const save = sheet.getByRole('button', { name: text('details.save') })
  const addDate = page.getByRole('button', { name: text('schedule.addDate') })
  const date = sheet.getByLabel(text('schedule.date'))
  const duty = sheet.getByRole('group', { name: `${text('schedule.duty')} 1` })
  for (const [day, from] of [
    [dateIn(7), '21:00'],
    [dateIn(8), '23:00'],
  ] as const) {
    await addDate.click()
    await date.fill(day)
    await sheet.getByRole('button', { name: text('schedule.addDuty') }).click()
    await duty.getByLabel(text('schedule.from')).fill(from)
    await duty.getByLabel(text('schedule.until')).fill('07:00')
    await save.click()
    await expect(sheet).toBeHidden()
  }
  await addDate.click()
  await date.fill(dateIn(7))
  await duty.getByRole('button', { name: text('schedule.remove') }).click()
  await date.fill(dateIn(8))
  await expect(duty.getByLabel(text('schedule.from'))).toHaveValue('23:00')
  await expect(save).toBeDisabled()
})

test('a form that was left open brings no old hours back', async ({ browser }) => {
  const text = textsIn('en')
  const [old, fresh] = await Promise.all([open(browser, HOURS, 'en'), open(browser, HOURS, 'en')])
  const save = (page: Page) => page.getByRole('button', { name: text('details.save') })
  const choice = (page: Page, name: 'schedule.closed' | 'schedule.wholeDay') =>
    page.getByRole('dialog').getByRole('button', { name: text(name) })
  await old.getByRole('button', { name: text('day.1') }).click()
  await fresh.getByRole('button', { name: text('day.1') }).click()
  await choice(fresh, 'schedule.closed').click()
  await save(fresh).click()
  await expect(choice(old, 'schedule.closed')).toHaveAttribute('aria-pressed', 'true')
  await expect(save(old)).toBeDisabled()
})
