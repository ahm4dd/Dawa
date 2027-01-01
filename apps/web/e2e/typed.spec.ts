import { mkdir } from 'node:fs/promises'

import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open, pick, SCREENSHOTS, tab, test } from './helpers'

import type { Language, MessageKey } from '@dawa/i18n'
import type { Browser, BrowserContextOptions, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const PHONE = { viewport: { width: 360, height: 740 } }
/** Invented. No medicine has this name. */
const NAME = 'Zorvaqil'

const button = (page: Page, language: Language, key: MessageKey) =>
  page.getByRole('button', { name: messagesIn(language)[key], exact: true })

/** Searches for something that is not in the list, and goes on to ask with its name. */
async function typeName(patient: Page, language: Language, name: string): Promise<void> {
  const texts = messagesIn(language)
  await patient.locator('.finder input').fill(name)
  await patient.getByRole('link', { name: texts['typed.ask'] }).click()
  await expect(patient.getByLabel(texts['typed.name'])).toHaveValue(name)
}

/** The pharmacist searches the list, and says which medicine the open sheet is about. */
async function choose(page: Page, language: Language, medicine: string): Promise<void> {
  const texts = messagesIn(language)
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel(texts['find.search']).fill(medicine)
  await sheet
    .getByRole('button', { name: new RegExp(medicine, 'iu') })
    .first()
    .click()
  // Nothing is chosen before somebody has read it (H-11).
  await expect(sheet.getByRole('radio').first()).not.toBeChecked()
  await expect(sheet.getByRole('button', { name: texts['staff.answerThis'] })).toBeDisabled()
  await sheet.getByRole('radio').first().click()
}

const two = async (browser: Browser, language: Language, options: BrowserContextOptions) =>
  Promise.all([
    open(browser, '/patient/find', language, options),
    open(browser, '/pharmacy/1', language, options),
  ])

for (const language of languages) {
  test(`FR-REQ-017 FR-RSP-014 a typed name becomes a medicine: ${language}`, async ({
    browser,
  }) => {
    const texts = messagesIn(language)
    const shot = async (page: Page, name: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await page.screenshot({
        path: `${SCREENSHOTS}/${language}-typed-${name}.png`,
        fullPage: true,
      })
    }
    const [patient, one] = await two(browser, language, PHONE)

    // 1. The list does not have it, so the patient writes the name
    await patient.locator('.finder input').fill(NAME)
    await expect(patient.getByText(texts['typed.askWhy'])).toBeVisible()
    await shot(patient, '1-find')
    await typeName(patient, language, NAME)
    await patient.getByLabel(texts['typed.strength']).fill('20 mg')
    await shot(patient, '2-name')
    await button(patient, language, 'patient.ask').click()
    await expect(patient.getByText(texts['typed.mark'])).toBeVisible()
    await shot(patient, '3-asked')

    // 2. The pharmacist says which medicine it is
    await expect(one.getByText(NAME)).toBeVisible()
    await shot(one, '4-request')
    await button(one, language, 'staff.choose').click()
    await shot(one, '5-sheet')
    await choose(one, language, 'Metformin')
    await shot(one, '6-exact')
    await one.getByRole('dialog').getByRole('button', { name: texts['staff.answerThis'] }).click()
    await expect(one.locator('.chosen')).toContainText(/metformin/iu)
    await shot(one, '7-answered')

    // 3. The patient reads it, and only then reserves it (FR-RES-003)
    const offer = patient.locator('.offer')
    await expect(offer).toContainText(/metformin/iu)
    await shot(patient, '8-offer')
    await offer.getByRole('button', { name: new RegExp(texts['offer.look'], 'u') }).click()
    await expect(patient.getByText(texts['offer.check'])).toBeVisible()
    await shot(patient, '9-compare')
    await button(patient, language, 'offer.accept').click()
    await expect(patient.locator('.answers').getByText(/metformin/iu)).toBeVisible()
    await shot(patient, '10-reserved')
    await tab(one, texts['staff.reservations']).click()
    await expect(one.locator('.card')).toContainText(/metformin/iu)
  })
}

test('FR-REQ-002 a typed name beside a medicine of the list, and nothing is ticked for it', async ({
  browser,
}) => {
  const [patient, one] = await two(browser, 'en', PHONE)
  await pick(patient, 'Salbutamol')
  await button(patient, 'en', 'list.another').click()
  await typeName(patient, 'en', NAME)
  await button(patient, 'en', 'list.add').click()
  await expect(patient.locator('.wanted')).toHaveCount(2)
  await expectToFit(patient)
  await button(patient, 'en', 'patient.ask').click()

  const groups = one.locator('.item__answer')
  await expect(groups).toHaveCount(2)
  await expect(button(one, 'en', 'staff.allAvailable')).toHaveCount(0)
  await groups.first().getByRole('button').first().click()
  await groups.last().getByRole('button').first().click()
  await choose(one, 'en', 'Metformin')
  await one.getByRole('dialog').getByRole('button', { name: 'Answer with this medicine' }).click()
  await expect(one.locator('.chosen')).toContainText(/metformin/iu)
  await atRest(one)
  await expectToFit(one)
  await one.locator('.card > .mantine-Button-root').click()

  await patient.locator('.offer .mantine-Button-root').click()
  const boxes = patient.getByRole('dialog').getByRole('checkbox')
  await expect(boxes.first()).toBeChecked()
  await expect(boxes.last()).not.toBeChecked()
  await boxes.last().click()
  await patient.getByRole('dialog').getByRole('button', { name: 'Reserve 2 medicines' }).click()
  await expect(patient.locator('.offer')).toHaveCount(0)
  await expect(patient.locator('.answers').getByText(/metformin/iu)).toBeVisible()
})

test('FR-RSP-014 what is not in the list can only be fetched by calling or going there', async ({
  browser,
}) => {
  const [patient, one] = await two(browser, 'en', PHONE)
  await typeName(patient, 'en', NAME)
  await button(patient, 'en', 'patient.ask').click()
  await button(one, 'en', 'staff.choose').click()
  await button(one, 'en', 'staff.unlisted').click()
  const offer = patient.locator('.offer')
  await expect(offer).toContainText('it cannot be reserved here')
  await expect(offer.locator('.mantine-Button-root')).toHaveCount(0)

  // The pharmacist finds it after all, and corrects the answer (FR-RSP-011).
  await one.locator('.answered .menu__button').click()
  await one.getByRole('menuitemradio', { name: 'Available', exact: true }).click()
  await choose(one, 'en', 'Metformin')
  await one.getByRole('dialog').getByRole('button', { name: 'Answer with this medicine' }).click()
  await expect(offer).toContainText(/metformin/iu)
  await one.locator('.answered .menu__button').click()
  await one.getByRole('menuitemradio', { name: 'Not available' }).click()
  await expect(offer).toHaveCount(0)
})

test('FR-RES-003 a choice that changes while the patient reads it must be read again', async ({
  browser,
}) => {
  const [patient, one] = await two(browser, 'en', PHONE)
  await typeName(patient, 'en', NAME)
  await button(patient, 'en', 'patient.ask').click()
  await button(one, 'en', 'staff.choose').click()
  await choose(one, 'en', 'Metformin')
  const answer = one.getByRole('dialog').getByRole('button', { name: 'Answer with this medicine' })

  // If the answer does not arrive, the choice stands there and can be sent again.
  await one.route('**/responses', async (route) => route.fulfill({ status: 500, body: '{}' }))
  await answer.click()
  await expect(one.locator('.chosen')).toContainText(/metformin/iu)
  await expect(one.getByRole('alert')).toBeVisible()
  await expect(one.getByRole('dialog')).toHaveCount(0)
  await atRest(one)
  await expectToFit(one)
  await one.screenshot({ path: `${SCREENSHOTS}/en-typed-not-sent.png`, fullPage: true })
  await one.unroute('**/responses')
  await one.getByRole('button', { name: 'Send answers (1 of 1)' }).click()

  await patient.locator('.offer .mantine-Button-root').click()
  const sheet = patient.getByRole('dialog')
  await expect(button(patient, 'en', 'offer.accept')).toBeVisible()

  await one.getByRole('button', { name: 'Choose another medicine' }).click()
  await choose(one, 'en', 'Salbutamol')
  await answer.click()
  await expect(sheet).toContainText(/salbutamol/iu)
  await expect(sheet.getByText('The pharmacy has changed its answer')).toBeVisible()
  await expect(button(patient, 'en', 'offer.accept')).toHaveCount(0)
  await atRest(patient)
  await expectToFit(patient)
  await patient.screenshot({ path: `${SCREENSHOTS}/en-typed-changed.png`, fullPage: true })
  // A double tap reads the answer, and does not reserve with its second half.
  await button(patient, 'en', 'offer.haveRead').dblclick()
  await expect(button(patient, 'en', 'offer.accept')).toBeEnabled()
  await button(patient, 'en', 'offer.accept').click()
  await expect(patient.locator('.answers').getByText(/salbutamol/iu)).toBeVisible()
})

test('FR-RSP-014 the address stays after the request has ended', async ({ browser }) => {
  const [patient, one] = await two(browser, 'en', PHONE)
  await typeName(patient, 'en', NAME)
  await button(patient, 'en', 'patient.ask').click()
  await button(one, 'en', 'staff.choose').click()
  await button(one, 'en', 'staff.unlisted').click()
  await expect(patient.locator('.offer')).toHaveCount(1)
  await button(patient, 'en', 'patient.close').click()
  await button(patient, 'en', 'patient.closeYes').click()
  await expect(patient.getByText('You closed this request.').first()).toBeVisible()
  await expect(patient.locator('.offer')).toContainText('it cannot be reserved here')
  await atRest(patient)
  await expectToFit(patient)
  await patient.locator('.offer__about').click()
  await expect(patient.getByRole('dialog').getByText('+964')).toBeVisible()
})

test('INV-09 FR-REQ-017 the page says why a name is refused', async ({ browser }) => {
  const patient = await open(browser, '/patient/find', 'en', PHONE)
  await typeName(patient, 'en', 'Zorvaqil')
  const name = patient.getByLabel('Name of the medicine')
  for (const [text, says] of [
    ['Tramadol', 'cannot be asked for here'],
    ['Zorvaqil 0750 123 4567', 'Write only the name of the medicine'],
    ['Metformin', 'This medicine is in the list'],
  ] as const) {
    await name.fill(text)
    await button(patient, 'en', 'patient.ask').click()
    await expect(patient.getByRole('alert')).toContainText(says)
  }
  await expectToFit(patient)
  await patient.getByRole('link', { name: 'Search the list' }).click()
  await expect(patient.locator('.finder input')).toHaveValue('Metformin')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`NFR-ACC-01 the pages for typed names are readable: ${colorScheme}`, async ({ browser }) => {
    const [patient, one] = await two(browser, 'en', { colorScheme })
    await typeName(patient, 'en', NAME)
    await expectContrast(patient)
    await button(patient, 'en', 'patient.ask').click()
    await expectContrast(patient)
    await expectContrast(one)
    await button(one, 'en', 'staff.choose').click()
    await choose(one, 'en', 'Metformin')
    await expectContrast(one)
    await one.getByRole('dialog').getByRole('button', { name: 'Answer with this medicine' }).click()
    await expectContrast(one)
    await patient.locator('.offer .mantine-Button-root').click()
    await expect(patient.getByRole('dialog')).toBeVisible()
    await expectContrast(patient)
  })
}

for (const language of languages) {
  test(`FR-REQ-017 on the list, an error says which name it means: ${language}`, async ({
    browser,
  }) => {
    const texts = messagesIn(language)
    const patient = await open(browser, '/patient/find', language, PHONE)
    await typeName(patient, language, NAME)
    await button(patient, language, 'list.another').click()
    await typeName(patient, language, `${NAME} 2`)
    // This one is in the list, and only the server knows it.
    await patient.getByLabel(texts['typed.name']).fill('Salbutamol')
    await button(patient, language, 'list.add').click()
    await button(patient, language, 'patient.ask').click()
    const alert = patient.getByRole('alert')
    await expect(alert).toContainText('Salbutamol')
    await expect(alert).toContainText(texts['error.nameListed'])
    await atRest(patient)
    await expectToFit(patient)
    await expectContrast(patient)
    await patient.screenshot({
      path: `${SCREENSHOTS}/${language}-typed-list-error.png`,
      fullPage: true,
    })
    // Searching takes it off the list, or it would be refused again.
    await patient.getByRole('link', { name: texts['typed.search'], exact: true }).click()
    await expect(patient.locator('.finder input')).toHaveValue('Salbutamol')
    await expect(patient.locator('.result').first()).toContainText('Salbutamol')
    await patient.goBack()
    await expect(patient.locator('.wanted')).toHaveCount(1)
    await expect(patient.getByRole('alert')).toHaveCount(0)
  })
}
