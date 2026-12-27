import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  menuAtRest,
  find,
  open,
  SCREENSHOTS,
  tab,
  pick,
  test,
} from './helpers'

import type { Language, MessageKey } from '@dawa/i18n'
import type { Locator, Page } from '@playwright/test'

test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const textsIn =
  (language: Language) =>
  (key: MessageKey, values: Record<string, string | number> = {}): string =>
    messagesIn(language)[key].replaceAll(/\{(\w+)\}/gu, (_, name: string) => String(values[name]))

const button = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true })

/** Asks for Salbutamol, and these pharmacies say that they have it. */
async function offer(patient: Page, pharmacies: readonly Page[], language: Language = 'en') {
  const text = textsIn(language)
  await pick(patient, 'Salbutamol')
  await button(patient, text('patient.ask')).click()
  for (const pharmacy of pharmacies) await button(pharmacy, text('staff.available')).click()
  await expect(patient.locator('.offer')).toHaveCount(pharmacies.length)
}

for (const language of languages) {
  test(`refused, cancelled and closed: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const name = (number: number): string => text('pharmacy.name', { number })
    const viewport = { width: 320, height: 640 }
    const [patient, one, two] = await Promise.all([
      open(browser, '/patient', language, { viewport }),
      open(browser, '/pharmacy/1', language, { viewport }),
      open(browser, '/pharmacy/2', language, { viewport }),
    ])
    const fits = async (page: Page, shot: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-${shot}.png` })
    }
    await offer(patient, [one, two], language)
    await fits(patient, '10-offers')
    await fits(one, '11-answered')

    // FR-RES-007 and FR-RES-009: the pharmacy cannot hold it, so it no longer offers it
    await button(patient, `${text('patient.reserve')}: ${name(1)}`).click()
    await tab(one, text('staff.reservations')).click()
    await button(one, text('staff.cannotHold')).click()
    await fits(one, '12-reasons')
    await menuAtRest(one)
    await one.getByRole('menuitem', { name: text('staff.outOfStock') }).click()
    await expect(one.getByText(text('staff.declined'))).toBeVisible()
    await fits(one, '13-ended')
    await expect(
      patient.locator('.notice').getByText(text('patient.declined', { pharmacy: name(1) })),
    ).toBeVisible()
    await expect(patient.locator('.offer')).toHaveCount(1)
    await fits(patient, '14-told')

    // FR-RES-017: the patient cancels a confirmed reservation, and the code stops working
    await button(patient, `${text('patient.reserve')}: ${name(2)}`).click()
    await tab(two, text('staff.reservations')).click()
    await button(two, text('staff.setAside')).click()
    const code = (await patient.getByTestId('pickup-code').textContent()) ?? ''
    await fits(patient, '15-code')
    await button(patient, text('patient.cancel')).click()
    await fits(patient, '16-cancel')
    await button(patient, text('patient.keep')).click()
    await expect(patient.getByRole('dialog')).toBeHidden()
    await expect(patient.getByTestId('pickup-code')).toHaveText(code)
    await button(patient, text('patient.cancel')).click()
    await button(patient, text('patient.cancelYes')).click()
    await expect(
      patient.locator('.notice').getByText(text('patient.cancelled', { pharmacy: name(2) })),
    ).toBeVisible()
    await expect(two.locator('.verdict').getByText(text('staff.cancelled'))).toBeVisible()
    await button(two, text('staff.pickup')).click()
    await two.getByLabel(text('staff.code')).pressSequentially(code)
    await expect(two.getByRole('alert')).toHaveText(text('error.code'))
    await two.keyboard.press('Escape')

    // FR-REQ-040 and FR-REQ-043: every pharmacy sees the same, also the one that did not answer
    await button(patient, text('patient.close')).click()
    await button(patient, text('patient.closeYes')).click()
    await expect(patient.locator('.empty').getByText(text('patient.closed'))).toBeVisible()
    await fits(patient, '17-closed')
    const three = await open(browser, '/pharmacy/3', language, { viewport })
    await tab(two, text('staff.requests')).click()
    for (const pharmacy of [two, three]) {
      await expect(pharmacy.getByText(text('staff.closed'))).toBeVisible()
      await expect(button(pharmacy, text('staff.available'))).toHaveCount(0)
    }
    await fits(two, '18-closed')
  })
}

test('FR-RSP-011 an answer can be corrected until it is reserved', async ({ browser }) => {
  const [patient, pharmacy] = await Promise.all([
    open(browser, '/patient', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  await offer(patient, [pharmacy])
  const change = async (from: string, to: string): Promise<void> => {
    await button(pharmacy, `Change answer, Salbutamol: ${from}`).click()
    await menuAtRest(pharmacy)
    await pharmacy.getByRole('menuitemradio', { name: to, exact: true }).click()
  }
  await change('Available', 'Not available')
  await expect(patient.locator('.offer')).toHaveCount(0)
  await change('Not available', 'Available')
  await button(patient, 'Reserve: Demo Pharmacy 1').click()
  await expect(patient.getByText('Waiting for the pharmacy')).toBeVisible()
  await change('Available', 'Not available')
  await expect(pharmacy.getByRole('alert')).toHaveText('This answer cannot be changed now.')
})

test('FR-PHA-020 a paused pharmacy gets no new requests until it resumes', async ({ browser }) => {
  const [patient, ...pharmacies] = await Promise.all([
    open(browser, '/patient', 'en'),
    ...[1, 2, 3].map(async (number) => open(browser, `/pharmacy/${number}/settings`, 'en')),
  ])
  for (const [index, length] of ['15 minutes', '60 minutes', 'Until I resume'].entries()) {
    const page = pharmacies[index]
    if (!page) throw new Error('no page')
    await button(page, 'Pause').click()
    await menuAtRest(page)
    await page.getByRole('menuitem', { name: length }).click()
    await expect(button(page, 'Resume')).toBeVisible()
  }
  const [one, two, three] = pharmacies
  await expect(one?.getByText(/Paused until \d\d:\d\d, 15 min left/u) as Locator).toBeVisible()
  await expect(two?.getByText(/, 60 min left/u) as Locator).toBeVisible()
  await expect(three?.getByText('Paused until you resume') as Locator).toBeVisible()

  await pick(patient, 'Warfarin')
  await button(patient, 'Ask pharmacies').click()
  await expect(patient.getByRole('alert')).toContainText('No pharmacy takes new requests')

  await tab(one as Page, 'Requests').click()
  await one?.getByRole('button', { name: 'Resume' }).click()
  await button(patient, 'Ask pharmacies').click()
  await expect(patient.getByText('1 pharmacies asked, 0 answered')).toBeVisible()
  await expect(one?.getByText('Warfarin').first() as Locator).toBeVisible()
})

test('FR-RSP-021 the details of a pharmacy, without a number to call', async ({ browser }) => {
  const [patient, pharmacy] = await Promise.all([
    open(browser, '/patient', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  await offer(patient, [pharmacy])
  await button(patient, 'Details: Demo Pharmacy 1').click()
  const sheet = patient.getByRole('dialog')
  await expect(sheet.getByText('1 Example Street, Demo Quarter')).toBeVisible()
  await expect(sheet.locator('.week summary')).toContainText('24 hours')
  await expect(patient.locator('a[href^="tel:"]')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Reserve' }).click()
  await expect(patient.getByText('Waiting for the pharmacy')).toBeVisible()
})

for (const { language, typed } of [
  { language: 'en', typed: 'salbutmol' },
  { language: 'ckb', typed: 'سالبوتامول' },
  { language: 'ar', typed: 'سالبوتامول' },
] as const) {
  test(`FR-CAT-010 finds a medicine by its ${language} name`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/patient', language)
    await page.getByLabel(text('find.search')).fill(typed)
    await expect(page.locator('.result strong').first()).toHaveText(/^salbutamol/iu)
    await page.getByRole('button', { name: text('find.form') }).click()
    await menuAtRest(page)
    await page.getByRole('menuitemradio', { name: text('form.suppository') }).click()
    await expect(page.getByText(text('find.none'))).toBeVisible()
    await page.getByRole('button', { name: text('find.clear') }).click()
    await expect(page.getByText(text('find.how'))).toBeVisible()
    // The filter goes with the search, or it would hide what is searched next.
    await page.getByLabel(text('find.search')).fill(typed)
    await expect(page.locator('.result strong').first()).toHaveText(/^salbutamol/iu)
    await atRest(page)
    await expectToFit(page)
  })
}

for (const language of languages) {
  test(`FR-CAT-010 a brand, a similar name and a controlled medicine: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/patient', language, {
      viewport: { width: 320, height: 640 },
    })
    const search = page.getByLabel(text('find.search'))
    const looksRight = async (shot: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-search-${shot}.png` })
    }
    await search.fill('panadol')
    const first = page.locator('.result').first()
    await expect(first.locator('strong')).toHaveText('Panadol')
    await expect(first).toContainText(`${text('find.contains')} Paracetamol`)
    await looksRight('brand')

    await search.fill('glucofage')
    await expect(page.getByText(text('find.similar'))).toBeVisible()
    await expect(page.getByRole('heading', { name: text('find.didYouMean') })).toBeVisible()
    await looksRight('similar')

    await search.fill('xanax')
    await expect(page.getByText(text('find.controlled'))).toBeVisible()
    await expect(page.locator('.result')).toHaveCount(0)
    await looksRight('controlled')
  })
}

for (const language of ['en', 'ckb', 'ar'] as const) {
  test(`FR-REQ-012 both sides see the time that is left, and the end: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const [patient, one] = await Promise.all([
      open(browser, '/patient', language),
      open(browser, '/pharmacy/1', language),
    ])
    await pick(patient, 'Salbutamol')
    await patient.getByRole('button', { name: text('patient.ask') }).click()
    await expect(patient.locator('.left')).toContainText('60')
    await expect(one.locator('.left')).toContainText('60')
    await atRest(one)
    await expectToFit(one)
    await expectToFit(patient)

    // Nobody waits an hour here: the server seems to say that the time is nearly over, then over.
    let change = { expiresAt: new Date(Date.now() + 30_000).toISOString(), ended: false }
    await patient.route('**/v1/requests', async (route) => {
      const response = await route.fetch()
      const all = (await response.json()) as object[]
      await route.fulfill({ response, json: all.map((each) => ({ ...each, ...change })) })
    })
    await patient.reload()
    await expect(patient.getByText(text('time.leftSoon'))).toBeVisible()
    await atRest(patient)
    await patient.screenshot({ path: `${SCREENSHOTS}/soon-${language}.png` })
    change = { expiresAt: new Date(Date.now() - 1000).toISOString(), ended: true }
    await patient.reload()
    await expect(patient.getByRole('status').getByText(text('patient.ended'))).toBeVisible()
    await expect(patient.getByRole('button', { name: text('patient.close') })).toBeHidden()
    await expect(patient.getByRole('link', { name: text('patient.again') })).toBeVisible()
    await atRest(patient)
    await expectToFit(patient)
  })
}

for (const language of ['en', 'ckb'] as const) {
  test(`a small phone reaches the last form in the menu: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/patient', language)
    await page.setViewportSize({ width: 320, height: 568 })
    await page.getByLabel(text('find.search')).fill('acid')
    await page.getByRole('button', { name: text('find.form') }).click()
    await menuAtRest(page)
    await expect(page.locator('.menu')).toBeInViewport({ ratio: 1 })
    const last = page.getByRole('menuitemradio').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport({ ratio: 1 })
    await last.click()
    await expect(page.getByRole('menu')).toBeHidden()
    await expect(page.getByRole('button', { name: text('find.form') })).toContainText(
      text('form.other'),
    )
  })
}

test('NFR-ACC-01 a long menu stays when the page scrolls to a choice', async ({ browser }) => {
  const page = await open(browser, '/patient', 'en')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.getByLabel('Search for a medicine').fill('acid')
  const form = page.getByRole('button', { name: 'Form' })
  await form.focus()
  await page.keyboard.press('Enter')
  await menuAtRest(page)
  const last = page.getByRole('menuitemradio').last()
  // As a screen reader does it. The second time, the button is no longer on the screen.
  for (let times = 0; times < 2; times += 1) {
    await last.evaluate((choice) => choice.scrollIntoView({ block: 'center' }))
    await atRest(page)
  }
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowUp')
  await expect(last).toBeFocused()
  await expect(last).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(form).toContainText('other form')
})

test('the search field stays in reach, and what was typed stays too', async ({ browser }) => {
  const page = await open(browser, '/patient', 'en')
  const field = page.getByLabel('Search for a medicine')
  await field.fill('acid')
  const result = page.locator('.result').nth(20)
  await result.scrollIntoViewIfNeeded()
  await expect(field).toBeInViewport({ ratio: 1 })
  await result.click()
  await page.getByRole('radio').first().click()
  await expect(button(page, 'Ask pharmacies')).toBeVisible()
  // The way back of the phone returns to the same place in the list.
  await page.goBack()
  await expect(button(page, 'Ask pharmacies')).toBeHidden()
  await expect(field).toHaveValue('acid')
  await expect(result).toBeInViewport()
})

for (const language of languages) {
  for (const { name, viewport } of [
    { name: 'small', viewport: { width: 320, height: 640 } },
    { name: 'computer', viewport: { width: 1280, height: 800 } },
  ]) {
    test(`FR-CAT-012 the page of a medicine: ${language}, ${name}`, async ({ browser }) => {
      const text = textsIn(language)
      const page = await open(browser, '/patient', language, { viewport })
      const looksRight = async (shot: string): Promise<void> => {
        await atRest(page)
        await expectToFit(page)
        await expectContrast(page)
        await page.screenshot({
          path: `${SCREENSHOTS}/${language}-${name}-${shot}.png`,
          fullPage: true,
        })
      }
      await expect(page.getByText(text('find.how'))).toBeVisible()
      await looksRight('find')
      await find(page, 'Panadol')
      await expect(page.getByText(text('medicine.brand', { brand: 'Panadol' }))).toBeVisible()
      await expect(page.getByText(text('medicine.prescription'))).toBeVisible()
      await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
      // The address may be written down somewhere, so it does not say what was searched.
      expect(page.url()).not.toContain('anadol')
      await looksRight('medicine')

      const syrup = page.getByRole('button', { name: text('form.syrup') })
      const all = await page.getByRole('radio').count()
      await syrup.click()
      await expect(syrup).toHaveAttribute('aria-pressed', 'true')
      expect(await page.getByRole('radio').count()).toBeLessThan(all)

      await page.getByRole('link', { name: text('app.back') }).click()
      await page.getByRole('button', { name: text('find.clear') }).click()
      await expect(page.getByRole('link', { name: 'Panadol' })).toBeVisible()
      await looksRight('opened')
      await page.getByRole('button', { name: text('find.forget') }).click()
      await expect(page.getByRole('link', { name: 'Panadol' })).toHaveCount(0)
    })
  }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`NFR-ACC-01 menus, questions and warnings are readable: ${colorScheme}`, async ({
    browser,
  }) => {
    const [patient, one, two] = await Promise.all([
      open(browser, '/patient', 'en', { colorScheme }),
      open(browser, '/pharmacy/1', 'en', { colorScheme }),
      open(browser, '/pharmacy/2', 'en', { colorScheme }),
    ])
    await patient.getByLabel('Search for a medicine').fill('acid')
    await patient.getByRole('button', { name: 'Form' }).click()
    await expect(patient.getByRole('menu')).toBeVisible()
    await expectContrast(patient)
    await patient.keyboard.press('Escape')
    await offer(patient, [one, two])
    await button(patient, 'Details: Demo Pharmacy 2').click()
    await expect(patient.getByRole('dialog')).toBeVisible()
    await expectContrast(patient)
    await patient.keyboard.press('Escape')
    await expect(patient.getByRole('dialog')).toBeHidden()
    await button(patient, 'Reserve: Demo Pharmacy 1').click()
    await tab(one, 'Reserved').click()
    await button(one, "Can't hold").click()
    await expect(one.getByRole('menu')).toBeVisible()
    await expectContrast(one)
    await menuAtRest(one)
    await one.getByRole('menuitem', { name: 'Other reason' }).click()
    await expect(patient.locator('.notice').getByText('could not hold it')).toBeVisible()
    await expectContrast(patient)
    await button(patient, 'Close request').click()
    await expect(patient.getByRole('dialog')).toBeVisible()
    await expectContrast(patient)
    await tab(one, 'Pharmacy').click()
    await button(one, 'Pause').click()
    await expect(one.getByRole('menu')).toBeVisible()
    await expectContrast(one)
    await menuAtRest(one)
    await one.getByRole('menuitem', { name: '30 minutes' }).click()
    await tab(one, 'Requests').click()
    await expect(one.getByText('30 min left')).toBeVisible()
    await expectContrast(one)
  })
}

test('NFR-REL-03 a lost answer asks nobody twice', async ({ browser }) => {
  const patient = await open(browser, '/patient', 'en')
  await pick(patient, 'Salbutamol')
  let arrived = 0
  // The server gets the question each time, but the phone hears nothing.
  await patient.route('**/v1/requests', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    arrived += 1
    await route.fetch()
    return route.abort()
  })
  await button(patient, 'Ask pharmacies').click()
  await expect(patient.getByRole('alert')).toBeVisible()
  expect(arrived).toBe(3)
  await patient.unroute('**/v1/requests')
  await button(patient, 'Ask pharmacies').click()
  await expect(patient.locator('.left')).toBeVisible()
  let own: unknown
  await patient.route('**/v1/requests', async (route) => {
    const response = await route.fetch()
    own = await response.json()
    return route.fulfill({ response })
  })
  await patient.reload()
  await expect.poll(() => own).toHaveLength(1)
})
