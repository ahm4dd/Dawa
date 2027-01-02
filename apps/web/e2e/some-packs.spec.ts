import { mkdir } from 'node:fs/promises'

import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'
import { IntlMessageFormat } from 'intl-messageformat'

import { atRest, expectContrast, expectToFit, open, pick, SCREENSHOTS, tab, test } from './helpers'

import type { MessageKey } from '@dawa/i18n'
import type { Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const PHONE = { viewport: { width: 360, height: 740 } }
/** The number, whatever stands around it in this language. */
const holds = (packs: number, all: number): RegExp => new RegExp(`${packs}\\D+${all}`, 'u')

for (const language of languages) {
  test(`FR-RSP-002 two of three packs, for one medicine: ${language}`, async ({ browser }) => {
    const texts = messagesIn(language)
    const button = (page: Page, key: MessageKey) =>
      page.getByRole('button', { name: texts[key], exact: true })
    const shot = async (page: Page, name: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-some-${name}.png`, fullPage: true })
    }
    const [patient, one] = await Promise.all([
      open(browser, '/patient/find', language, PHONE),
      open(browser, '/pharmacy/1', language, PHONE),
    ])
    await pick(patient, 'Salbutamol')
    await button(patient, 'patient.more').click()
    await button(patient, 'patient.more').click()
    await button(patient, 'patient.ask').click()

    // 1. The pharmacist says how many
    // While it arrives, what is below glides to its new place.
    await expect(button(one, 'staff.some')).toBeVisible()
    await shot(one, '1-request')
    await button(one, 'staff.some').click()
    const sheet = one.getByRole('dialog')
    await expect(sheet.getByRole('status')).toHaveText(holds(2, 3))
    // Three would be "available".
    await expect(sheet.getByRole('button', { name: texts['patient.more'] })).toBeDisabled()
    await shot(one, '2-sheet')
    await expectContrast(one)
    await sheet.locator('.pickup__done').click()
    await expect(one.locator('.chosen')).toHaveText(holds(2, 3))
    await shot(one, '3-answered')

    // 2. The patient reads it before anything is reserved
    const offer = patient.locator('.offer')
    await expect(offer).toContainText(holds(2, 3))
    await shot(patient, '4-offer')
    await offer.getByRole('button', { name: texts['offer.see'] }).click()
    await expect(patient.getByText(texts['offer.fewer'])).toBeVisible()
    await shot(patient, '5-details')

    // 3. Meanwhile it is only one, and the open page says so
    await button(one, 'staff.changePacks').click()
    await one.getByRole('dialog').getByRole('button', { name: texts['patient.fewer'] }).click()
    await one.getByRole('dialog').locator('.pickup__done').click()
    await expect(patient.getByRole('dialog')).toContainText(holds(1, 3))
    // The button does not take one pack from somebody who has read "two" (FR-RES-003).
    await expect(button(patient, 'offer.haveRead')).toBeVisible()
    await shot(patient, '6-changed')
    await button(patient, 'offer.haveRead').click()
    await patient.getByRole('dialog').locator('.pickup__done').click()

    // 4. Both see what is really set aside
    await tab(one, texts['staff.reservations']).click()
    const onePack = new IntlMessageFormat(texts['packs.count'], language).format({ packs: 1 })
    await expect(one.getByText(String(onePack), { exact: true }).first()).toBeAttached()
    await shot(one, '7-reserved')
    await button(one, 'staff.setAside').click()
    await expect(patient.getByTestId('pickup-code')).toBeVisible()
    await expect(patient.locator('.ticket')).toContainText(String(onePack))
    // Nobody took it back: the pharmacy has changed its answer.
    const [, gone] = texts['event.withdrawn'].split('{pharmacy}')
    await expect(patient.locator('.timeline')).not.toContainText(
      (gone || texts['event.withdrawn'].split('{pharmacy}')[0] || '').trim(),
    )
    await shot(patient, '8-reserved')
  })
}

test('FR-RSP-002 one of two medicines in part', async ({ browser }) => {
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en', PHONE),
    open(browser, '/pharmacy/1', 'en', PHONE),
  ])
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: 'More packs', exact: true }).click()
  await patient.getByRole('button', { name: messagesIn('en')['list.another'], exact: true }).click()
  await pick(patient, 'Metformin')
  await patient.getByRole('button', { name: messagesIn('en')['list.add'], exact: true }).click()
  await patient.getByRole('button', { name: 'Ask pharmacies', exact: true }).click()

  const [first, second] = [one.locator('.item__answer').nth(0), one.locator('.item__answer').nth(1)]
  await expect(second).toBeVisible()
  // One pack is there or not, with nothing in between.
  await expect(second.getByRole('button')).toHaveCount(2)
  await first.getByRole('button', { name: 'Only some packs' }).click()
  await one.getByRole('dialog').locator('.pickup__done').click()
  await expect(one.locator('.chosen')).toHaveText('1 of 2 packs')
  await second.getByRole('button', { name: 'Available', exact: true }).click()
  await expectToFit(one)
  await one.screenshot({ path: `${SCREENSHOTS}/en-some-several-1.png`, fullPage: true })
  await one.getByRole('button', { name: 'Send answers (2 of 2)' }).click()

  await patient.getByRole('button', { name: 'See the offer: Demo Pharmacy 1' }).click()
  const sheet = patient.getByRole('dialog')
  await expect(sheet.getByText('1 of 2 packs')).toBeVisible()
  await expect(sheet.getByText('This pharmacy has fewer packs than you asked for')).toBeVisible()
  await atRest(patient)
  await patient.screenshot({ path: `${SCREENSHOTS}/en-some-several-2.png`, fullPage: true })
  await sheet.getByRole('button', { name: 'Reserve 2 medicines' }).click()
  await tab(one, 'Reserved').click()
  // The notice above the page names them too.
  const card = one.getByRole('article')
  await expect(card.getByText('Salbutamol')).toBeVisible()
  await expect(card.getByText(/metformin/iu)).toBeVisible()
})

test('FR-REQ-002 every medicine is counted for itself', async ({ browser }) => {
  const patient = await open(browser, '/patient/find', 'en', PHONE)
  await pick(patient, 'Salbutamol')
  const packs = patient.locator('.dock').getByRole('status')
  await patient.getByRole('button', { name: 'More packs', exact: true }).click()
  await expect(packs).toContainText('2 packs')
  // Another strength, while the counter is open.
  await patient.getByRole('radio').nth(1).press('Space')
  await expect(packs).toContainText('1 pack')
  await expect(packs).not.toContainText('packs')

  // The same for an error: only this one was asked for a moment ago.
  const ask = patient.getByRole('button', { name: 'Ask pharmacies', exact: true })
  await ask.click()
  await expect(patient).toHaveURL(/activity/u)
  await patient.goto('/patient/find')
  await pick(patient, 'Salbutamol')
  await patient.getByRole('radio').nth(1).press('Space')
  await ask.click()
  await expect(patient.getByRole('alert')).toBeVisible()
  await patient.getByRole('radio').nth(0).press('Space')
  await expect(patient.getByRole('alert')).toHaveCount(0)
})
