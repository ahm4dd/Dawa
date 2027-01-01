import { languages, messagesIn } from '@dawa/i18n'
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
import { DOOR_PORT } from './ports'

import type { APIRequestContext, Locator, Page } from '@playwright/test'

/** What an administrator does with `pnpm pharmacy`: a decision, or `{ hours }`. */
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
    const text = textsIn(language)
    const name = (number: number): string => text('pharmacy.name', { number })
    const viewport = { width: 320, height: 640 }
    const [patient, one, two] = await Promise.all([
      open(browser, '/patient/find', language, { viewport }),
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

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7]

for (const language of languages) {
  test(`FR-RSP-025 a pharmacy closes: ${language}`, async ({ browser, request }) => {
    const texts = messagesIn(language)
    const name = (number: number): string =>
      texts['pharmacy.name'].replace('{number}', String(number))
    const viewport = { width: 320, height: 640 }
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', language, { viewport }),
      open(browser, '/pharmacy/1', language, { viewport }),
    ])
    const check = async (page: Page, shot: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-${shot}.png` })
    }
    const reserve = button(patient, `${texts['patient.reserve']}: ${name(1)}`)
    await pick(patient, 'Salbutamol')
    await button(patient, texts['patient.ask']).click()
    await button(one, texts['staff.available']).click()
    await expect(reserve).toBeVisible()
    await expect(patient.locator('.opening')).toHaveText(texts['pharmacy.openAlways'])

    // Closed today, open again tomorrow in two parts, and on duty the night after.
    await decide(request, 1, {
      hours: {
        weekdays: EVERY_DAY,
        hours: [
          { opensAt: '08:00', closesAt: '13:00' },
          { opensAt: '16:00', closesAt: '22:00' },
        ],
      },
    })
    for (const days of [-1, 0]) {
      await decide(request, 1, { hours: { day: inDays(days), hours: [], duty: [] } })
    }
    const duty = [{ opensAt: '22:00', closesAt: '08:00' }]
    await decide(request, 1, { hours: { day: inDays(2), duty } })

    // Nobody touches the page. The offer stays, but nobody can reserve it.
    await expect(reserve).toHaveCount(0)
    await expect(patient.locator('.offer')).toHaveCount(1)
    await expect(patient.getByText(texts['patient.allClosedLong'])).toBeVisible()
    await expect(patient.locator('.opening')).toContainText('08:00')
    await check(patient, '66-closed-offer')

    await patient.locator('.offer__about').click()
    await patient.locator('.week summary').click()
    const days = patient.locator('.week dl > div')
    await expect(days).toHaveCount(7)
    await expect(days.nth(0)).toContainText(texts['hours.closed'])
    await expect(days.nth(1)).toHaveText(/08:00 – 13:00.*16:00 – 22:00/su)
    // On duty until the next morning, and then open as usual.
    await expect(days.nth(3)).toContainText(texts['hours.until'].replace('{time}', '13:00'))
    await check(patient, '67-closed-week')
    await patient.keyboard.press('Escape')

    await expect(one.getByText(texts['staff.closedNow'])).toBeVisible()
    await check(one, '68-closed-staff')

    const always = [{ opensAt: '00:00', closesAt: '00:00' }]
    await decide(request, 1, { hours: { weekdays: EVERY_DAY, hours: always } })
    await decide(request, 1, { hours: { day: inDays(0), hours: null } })
    await reserve.click()
    await expect(patient.getByText(texts['patient.pending'])).toBeVisible()
    await expect(one.getByText(texts['staff.closedNow'])).toHaveCount(0)
  })
}

test('FR-ADM-004 wherever the patient is, the app says where not to go', async ({
  browser,
  request,
}) => {
  const texts = messagesIn('en')
  const [patient, one, two] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1', 'en'),
    open(browser, '/pharmacy/2', 'en'),
  ])
  await pick(patient, 'Salbutamol')
  await button(patient, texts['patient.ask']).click()
  await button(two, texts['staff.available']).click()
  await button(patient, 'Reserve: Demo Pharmacy 2').click()
  await expect(patient.getByText(texts['patient.pending'])).toBeVisible()
  await tab(two, 'Reserved').click()
  await button(two, texts['staff.setAside']).click()
  await tab(patient, 'Activity').click()
  await expect(patient.locator('.entry__code')).toBeVisible()
  await decide(request, 2, { to: 'suspend', reason: 'OTHER' })

  // The list, where the code has just disappeared.
  const warning = "Demo Pharmacy 2 is not taking part at the moment. Don't go there."
  await expect(patient.locator('.entry__status')).toHaveText(warning)
  await expect(patient.locator('.entry__code')).toHaveCount(0)
  await atRest(patient)
  await patient.screenshot({ path: `${SCREENSHOTS}/en-64-stopped-list.png` })
  // The notice stays, also when other news arrives, and long after others have left.
  const notice = patient.locator('.alert').filter({ hasText: "Don't go there" })
  await expect(notice).toBeVisible()
  await tab(patient, 'Settings').click()
  await button(one, texts['staff.available']).click()
  await expect(
    patient.locator('.alert').filter({ hasText: 'Demo Pharmacy 1 has it' }),
  ).toBeVisible()
  // The other news lies in front of the warning, so the bar has to say it.
  const bar = patient.locator('[data-shown=true] > .running')
  await expect(bar).toContainText(warning)
  await expect(patient.locator('.alert')).toHaveCount(1, { timeout: 15_000 })
  await expect(notice).toBeVisible()
  await expect(bar).toHaveCount(0)

  // Whoever closes the notice still has the bar.
  await notice.getByRole('button', { name: texts['app.close'] }).click()
  await expect(bar).toContainText(warning)
  await atRest(patient)
  await patient.screenshot({ path: `${SCREENSHOTS}/en-65-stopped-bar.png` })

  // Whoever opens the app only now is told as well.
  await patient.reload()
  await expect(bar).toContainText(warning)
  await expect(patient.locator('.alert')).toHaveCount(0)

  // Once the pharmacy is back and offers it again, nothing contradicts that.
  await tab(patient, 'Activity').click()
  await decide(request, 2, { to: 'reinstate' })
  await expect(patient.locator('.entry__status')).toHaveText('2 pharmacies have it')

  // The next notice leaves when it is not true any more, without anybody touching it.
  await patient.locator('.entry').click()
  await button(patient, 'Reserve: Demo Pharmacy 2').click()
  await tab(patient, 'Settings').click()
  await decide(request, 2, { to: 'suspend', reason: 'OTHER' })
  await expect(notice).toBeVisible()
  await decide(request, 2, { to: 'reinstate' })
  await expect(patient.locator('.alert')).toHaveCount(0)
})
