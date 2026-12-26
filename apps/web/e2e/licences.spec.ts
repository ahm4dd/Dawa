import { languages, messagesIn } from '@dawa/i18n'
import { expect, test } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open, pick, SCREENSHOTS, tab } from './helpers'
import { DOOR_PORT } from './ports'

import type { MessageKey } from '@dawa/i18n'
import type { APIRequestContext, Locator, Page } from '@playwright/test'

/** What an administrator does with `pnpm pharmacy`. */
async function decide(request: APIRequestContext, number: number, decision: object) {
  const response = await request.post(`http://127.0.0.1:${DOOR_PORT}`, {
    data: { number, ...decision },
  })
  expect(response.ok(), await response.text()).toBe(true)
}

const button = (page: Page, label: string): Locator =>
  page.getByRole('button', { name: label, exact: true })

/** A day so many days from now, as `2027-12-31`, in Baghdad. */
const inDays = (days: number): string =>
  new Date(Date.now() + (days * 24 + 3) * 3_600_000).toISOString().slice(0, 10)

test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
  await decide(request, 2, { to: 'renew', licence: { expiresOn: '2099-12-31' } })
  await decide(request, 2, { to: 'reinstate' })
})

for (const language of languages) {
  test(`FR-ADM-004 a pharmacy is suspended: ${language}`, async ({ browser, request }) => {
    const texts = messagesIn(language)
    const text = (key: MessageKey, values: Record<string, string | number> = {}): string =>
      texts[key].replaceAll(/\{(\w+)\}/gu, (_, name: string) => String(values[name]))
    const name = (number: number): string => text('pharmacy.name', { number })
    const viewport = { width: 320, height: 640 }
    const [patient, one, two] = await Promise.all([
      open(browser, '/patient', language, { viewport }),
      open(browser, '/pharmacy/1', language, { viewport }),
      open(browser, '/pharmacy/2', language, { viewport }),
    ])
    const check = async (page: Page, shot: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-${shot}.png` })
    }
    await pick(patient, 'Salbutamol')
    await button(patient, text('patient.ask')).click()
    for (const pharmacy of [one, two]) await button(pharmacy, text('staff.available')).click()
    await button(patient, `${text('patient.reserve')}: ${name(2)}`).click()
    await tab(two, text('staff.reservations')).click()
    await button(two, text('staff.setAside')).click()
    await expect(patient.getByTestId('pickup-code')).toBeVisible()

    await decide(request, 2, { to: 'suspend', reason: 'SAFETY' })

    // The patient holds a code for that pharmacy, so this must be impossible to miss.
    const notice = patient
      .locator('.notice')
      .getByText(text('patient.stopped', { pharmacy: name(2) }))
    await expect(notice).toBeVisible()
    await expect(notice).toContainText(text('patient.chooseOther'))
    await expect(patient.getByTestId('pickup-code')).toHaveCount(0)
    await expect(patient.locator('.offer')).toHaveCount(1)
    await check(patient, '60-stopped')
    // The pharmacy knows why, and cannot do anything more.
    await expect(two.getByText(text('standing.suspended'))).toBeVisible()
    await expect(two.getByText(text('staff.stopped'))).toBeVisible()
    await check(two, '61-suspended-reserved')
    await tab(two, text('staff.requests')).click()
    await expect(two.getByText(text('reason.safety'))).toBeVisible()
    await expect(two.locator('.answered button')).toBeDisabled()
    await check(two, '62-suspended')
    await tab(two, text('staff.pharmacy')).click()
    await expect(two.getByText(text('standing.suspended'))).toBeVisible()
    await expect(two.getByText(text('pause.running'))).toHaveCount(0)

    // Another pharmacy has it, and the story says what happened.
    await button(patient, `${text('patient.reserve')}: ${name(1)}`).click()
    await expect(patient.getByText(text('patient.pending'))).toBeVisible()
    await expect(patient.locator('.timeline [data-kind=stopped]')).toBeVisible()

    // Later its licence ends soon. Everything works again, with a warning.
    await decide(request, 2, { to: 'reinstate' })
    const last = inDays(20)
    await decide(request, 2, { to: 'renew', licence: { expiresOn: last } })
    const date = last.split('-').toReversed().join('/')
    await expect(two.getByText(text('standing.licenceEnds', { date }))).toBeVisible()
    await expect(two.getByText(text('pause.running'))).toBeVisible()
    await check(two, '63-licence-ends')
  })
}

test('FR-ADM-004 elsewhere in the app a notice says not to go there', async ({
  browser,
  request,
}) => {
  const [patient, two] = await Promise.all([
    open(browser, '/patient', 'en'),
    open(browser, '/pharmacy/2', 'en'),
  ])
  await pick(patient, 'Salbutamol')
  await button(patient, messagesIn('en')['patient.ask']).click()
  await button(two, messagesIn('en')['staff.available']).click()
  await button(patient, 'Reserve: Demo Pharmacy 2').click()
  await expect(patient.getByText(messagesIn('en')['patient.pending'])).toBeVisible()
  await tab(patient, 'Find').click()
  await decide(request, 2, { to: 'suspend', reason: 'OTHER' })
  await expect(patient.locator('.alerts')).toContainText("Don't go there")
})
