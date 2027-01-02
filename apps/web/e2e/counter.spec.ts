import { mkdir } from 'node:fs/promises'

import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open, pick, SCREENSHOTS, tab, test } from './helpers'

import type { Language, MessageKey } from '@dawa/i18n'
import type { Browser, Locator, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const PHONE = { viewport: { width: 360, height: 740 } }

const button = (page: Page, language: Language, key: MessageKey): Locator =>
  page.getByRole('button', { name: messagesIn(language)[key], exact: true })
const entry = (page: Page, language: Language, key: MessageKey): Locator =>
  page.getByRole('menuitem', { name: messagesIn(language)[key], exact: true })
/** The part of a text before and after the name of a pharmacy. */
const around = (language: Language, key: MessageKey): RegExp => {
  const parts = messagesIn(language)[key].split('{pharmacy}')
  const plain = parts.map((part) => part.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`))
  return new RegExp(plain.join('.+'), 'u')
}

const shot = async (page: Page, name: string): Promise<void> => {
  await atRest(page)
  await expectToFit(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png`, fullPage: true })
}

/** The button names the pharmacy too. */
const reserve = async (page: Page, language: Language): Promise<void> =>
  page
    .getByRole('button', { name: `${messagesIn(language)['patient.reserve']}: ` })
    .first()
    .click()

/** Pharmacy 1 has set it aside, and the patient has the code. */
async function setAside(browser: Browser, language: Language) {
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', language, PHONE),
    open(browser, '/pharmacy/1', language, PHONE),
  ])
  await pick(patient, 'Salbutamol')
  await button(patient, language, 'patient.ask').click()
  await button(one, language, 'staff.available').click()
  await reserve(patient, language)
  await tab(one, messagesIn(language)['staff.reservations']).click()
  await button(one, language, 'staff.setAside').click()
  const code = await patient.getByTestId('pickup-code').textContent()
  return { patient, one, code: code ?? '' }
}

for (const language of languages) {
  test(`FR-RES-020 the pharmacy cannot keep it after all: ${language}`, async ({ browser }) => {
    const texts = messagesIn(language)
    const { patient, one } = await setAside(browser, language)
    const cannot = button(one, language, 'staff.cannotKeep')
    await cannot.click()
    await shot(one, `${language}-counter-1-reasons`)
    await entry(one, language, 'staff.outOfStock').click()
    // It asks first, because the patient may be on the way (NFR-USE-06).
    const sheet = one.getByRole('dialog')
    await expect(sheet.getByText(texts['staff.callOffText'])).toBeVisible()
    await shot(one, `${language}-counter-2-ask`)
    await expectContrast(one)
    await button(one, language, 'patient.keep').click()
    await expect(cannot).toBeVisible()
    await cannot.click()
    await entry(one, language, 'staff.outOfStock').click()
    await button(one, language, 'staff.callOffYes').click()
    await expect(one.getByText(texts['staff.calledOff'], { exact: true })).toBeVisible()
    await expect(cannot).toHaveCount(0)

    // The patient reads at the top where not to go, and has no code any more.
    const main = patient.locator('main')
    await expect(main.getByText(around(language, 'patient.calledOff'))).toBeVisible()
    await expect(patient.getByTestId('pickup-code')).toHaveCount(0)
    await shot(patient, `${language}-counter-3-patient`)
    await expectContrast(patient)
  })
}

for (const [reason, verdict, told] of [
  ['staff.noPrescription', 'staff.refused', 'patient.refused'],
  ['staff.tookNothing', 'staff.tookNothing', 'patient.cancelled'],
] as const) {
  test(`FR-RES-022 FR-RES-023 at the counter: ${reason}`, async ({ browser }) => {
    const { patient, one, code } = await setAside(browser, 'en')
    await button(one, 'en', 'staff.pickup').click()
    await one.getByLabel(messagesIn('en')['staff.code']).pressSequentially(code)
    await expect(button(one, 'en', 'staff.collected')).toBeVisible()
    // With the keyboard, it goes on at the question.
    await button(one, 'en', 'staff.notHandedOver').press('Enter')
    await expect(one.getByText(messagesIn('en')['staff.whyNot'])).toBeFocused()
    // It can still be handed over.
    await button(one, 'en', 'app.back').click()
    await expect(button(one, 'en', 'staff.collected')).toBeVisible()
    // The second half of a double tap ends nothing.
    await button(one, 'en', 'staff.notHandedOver').dblclick()
    await shot(one, `en-counter-${reason.slice(6)}-1`)
    await button(one, 'en', reason).click()
    await expect(one.getByText(messagesIn('en')['staff.putBack'])).toBeVisible()
    await shot(one, `en-counter-${reason.slice(6)}-2`)
    await expect(patient.locator('main').getByText(around('en', told)).first()).toBeVisible()
    await shot(patient, `en-counter-${reason.slice(6)}-3`)
    await one.keyboard.press('Escape')
    await expect(one.getByText(messagesIn('en')[verdict], { exact: true })).toBeVisible()
  })
}

test('FR-RES-024 one pack is not promised twice', async ({ browser }) => {
  const { one } = await setAside(browser, 'en')
  // The first patient cannot ask for the same again so soon (FR-ABU-003).
  const patient = await open(browser, '/patient/find', 'en', PHONE)
  await pick(patient, 'Salbutamol')
  await button(patient, 'en', 'patient.ask').click()
  await tab(one, 'Requests').click()
  await button(one, 'en', 'staff.available').click()
  // If this ever fails again, it says on which side: the answer, or the news of it.
  await expect(button(one, 'en', 'staff.available')).toHaveCount(0)
  await reserve(patient, 'en')
  await tab(one, 'Reserved').click()
  await expect(one.getByText('Already set aside for others: 1 pack')).toBeVisible()
  await shot(one, 'en-counter-promised')
})
