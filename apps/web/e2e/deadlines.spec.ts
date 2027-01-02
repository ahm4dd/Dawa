import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  pick,
  sampleName,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'
import { DOOR_PORT } from './ports'

import type { Language } from '@dawa/i18n'
import type { APIRequestContext, Browser, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const PHONE = { viewport: { width: 360, height: 740 } }
/** The clock of the server comes round every 10 seconds. */
const ROUND = { timeout: 15_000 }

async function passTime(request: APIRequestContext, minutes: number): Promise<void> {
  const response = await request.post(`http://127.0.0.1:${DOOR_PORT}`, { data: { minutes } })
  expect(response.ok(), await response.text()).toBe(true)
}

async function check(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png`, fullPage: true })
}

/** The patient has reserved at pharmacy 1, which sees it. */
async function reserved(browser: Browser, language: Language) {
  const text = textsIn(language)
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', language, PHONE),
    open(browser, '/pharmacy/1', language, PHONE),
  ])
  await patient.clock.install()
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  await one.getByRole('button', { name: text('staff.available'), exact: true }).click()
  await patient.getByRole('button', { name: `${text('patient.reserve')}: ` }).click()
  await tab(one, text('staff.reservations')).click()
  const setAside = one.getByRole('button', { name: text('staff.setAside'), exact: true })
  await expect(setAside).toBeVisible()
  return { text, patient, one, setAside, pharmacy: sampleName(language, 1) }
}

for (const language of languages) {
  test(`FR-RES-010 nobody sets it aside in time: ${language}`, async ({ browser, request }) => {
    const { text, patient, one, pharmacy } = await reserved(browser, language)
    const left = text('time.left', { minutes: 10 })
    await expect(patient.locator('main').getByText(left)).toBeVisible()
    await expect(patient.locator('[role=status] .left')).toHaveCount(0)
    await expect(one.locator('main').getByText(left)).toBeVisible()
    await check(patient, `${language}-deadline-1-waits`)
    await check(one, `${language}-deadline-2-to-set-aside`)

    await passTime(request, 10)
    await expect(patient.getByRole('main').locator('.notice')).toContainText(
      text('patient.lapsed', { pharmacy }),
      ROUND,
    )
    // It may still have the medicine.
    await expect(patient.locator('.offer')).toHaveCount(1)
    await expect(one.locator('main').getByText(text('staff.lapsed'), { exact: true })).toBeVisible()
    await check(patient, `${language}-deadline-3-lapsed`)
    await check(one, `${language}-deadline-4-lapsed`)
  })

  test(`FR-RES-014 FR-RES-015 nobody collects it: ${language}`, async ({ browser, request }) => {
    const { text, patient, one, setAside, pharmacy } = await reserved(browser, language)
    await setAside.click()
    await expect(patient.locator('.ticket')).toBeVisible()
    await expect(patient.getByText(text('time.left', { minutes: 120 }))).toBeVisible()
    // A screen reader would read the whole ticket again every minute.
    await expect(patient.locator('[role=status] .left')).toHaveCount(0)
    await check(patient, `${language}-deadline-5-ticket`)
    await check(one, `${language}-deadline-6-keep`)

    // On another page, 20 minutes before the end.
    await tab(patient, text('patient.find')).click()
    const until = /\d\d:\d\d/u.exec((await patient.locator('.running').textContent()) ?? '')?.[0]
    const reminder = text('patient.reminder', { pharmacy, time: until ?? 'none' })
    await patient.clock.runFor(60_000)
    await expect(patient.getByText(reminder)).toHaveCount(0)
    await patient.clock.fastForward(100 * 60_000)
    await expect(patient.getByText(reminder)).toBeVisible()
    await atRest(patient)
    await patient.screenshot({ path: `${SCREENSHOTS}/${language}-deadline-7-reminder.png` })

    await passTime(request, 120)
    await expect(one.locator('main').getByText(text('staff.expired'), { exact: true })).toBeVisible(
      ROUND,
    )
    await expect(patient.getByText(text('patient.expired', { pharmacy }))).toBeVisible()
    await tab(patient, text('patient.activity')).click()
    await patient.locator('main a').first().click()
    await expect(patient.getByTestId('pickup-code')).toHaveCount(0)
    await expect(patient.getByRole('main').locator('.notice')).toContainText(
      text('patient.expired', { pharmacy }),
    )
    await check(patient, `${language}-deadline-8-expired`)
    await check(one, `${language}-deadline-9-expired`)
  })
}
