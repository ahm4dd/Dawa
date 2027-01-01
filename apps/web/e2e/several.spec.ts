import { mkdir } from 'node:fs/promises'

import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { atRest, expectToFit, open, SCREENSHOTS, tab, pick, test } from './helpers'

import type { MessageKey } from '@dawa/i18n'
import type { Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

/** On a small phone, because three medicines need the most room. */
const PHONE = { viewport: { width: 360, height: 740 } }

/** Marks the medicines of the only question, from the first to the last. */
const marks = async (page: Page, answers: readonly boolean[]): Promise<void> => {
  const groups = page.locator('.item__answer')
  await expect(groups).toHaveCount(3)
  for (const [index, has] of answers.entries()) {
    await groups
      .nth(index)
      .getByRole('button')
      .nth(has ? 0 : 1)
      .click()
  }
}

for (const language of languages) {
  test(`FR-REQ-001 three medicines from two pharmacies: ${language}`, async ({ browser }) => {
    const texts = messagesIn(language)
    const pharmacy = (number: number): string =>
      texts['pharmacy.name'].replace('{number}', String(number))
    const button = (page: Page, key: MessageKey) =>
      page.getByRole('button', { name: texts[key], exact: true })
    const shot = async (page: Page, name: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await page.screenshot({
        path: `${SCREENSHOTS}/${language}-several-${name}.png`,
        fullPage: true,
      })
    }
    const [patient, one, two] = await Promise.all([
      open(browser, '/patient/find', language, PHONE),
      open(browser, '/pharmacy/1', language, PHONE),
      open(browser, '/pharmacy/2', language, PHONE),
    ])

    // 1. Put the list together
    await pick(patient, 'Salbutamol')
    await shot(patient, '1-first')
    await button(patient, 'list.another').click()
    await pick(patient, 'Metformin')
    await shot(patient, '2-second')
    await button(patient, 'list.add').click()
    await expect(patient.getByRole('heading', { name: texts['list.title'] })).toBeVisible()
    await patient.getByRole('link', { name: texts['list.another'] }).click()
    await expect(
      patient.getByRole('link', { name: new RegExp(texts['list.title'], 'u') }),
    ).toBeVisible()
    await shot(patient, '3-find')
    await pick(patient, 'Warfarin')
    await button(patient, 'list.add').click()
    await expect(patient.locator('.wanted')).toHaveCount(3)
    await shot(patient, '4-list')
    await button(patient, 'patient.ask').click()
    await expect(patient.locator('ul.rows > li')).toHaveCount(3)

    // 2. One pharmacy has two of them, the other has the last two
    await expect(one.locator('.item__answer')).toHaveCount(3)
    await shot(one, '5-request')
    await marks(one, [true, true, false])
    await shot(one, '6-marked')
    await one.locator('.card > .mantine-Button-root').click()
    await marks(two, [false, true, true])
    await two.locator('.card > .mantine-Button-root').click()
    await expect(patient.locator('.offer')).toHaveCount(2)
    await shot(patient, '7-offers')
    await shot(one, '8-answered')

    // 3. Two reservations, and what is reserved cannot be chosen again
    const reserve = (number: number) =>
      patient.getByRole('button', { name: `${texts['patient.reserve']}: ${pharmacy(number)}` })
    await reserve(1).click()
    await expect(patient.locator('.offer')).toHaveCount(1)
    await patient
      .getByRole('button', { name: `${texts['pharmacy.details']}: ${pharmacy(2)}` })
      .click()
    const choices = patient.getByRole('dialog').getByRole('checkbox')
    await expect(choices).toHaveCount(2)
    await expect(choices.first()).toBeDisabled()
    await expect(choices.first()).not.toBeChecked()
    await expect(choices.last()).toBeChecked()
    await shot(patient, '9-choose')
    await patient.getByRole('dialog').locator('.mantine-Button-root').click()
    await expect(patient.locator('.offer')).toHaveCount(0)

    // 4. Each pharmacy hands over its part
    await tab(one, texts['staff.reservations']).click()
    await shot(one, '10-reserved')
    await button(one, 'staff.setAside').click()
    const code = patient.getByTestId('pickup-code')
    await expect(code).toHaveText(/^[A-HJKMNP-Z2-9]{6}$/u)
    await shot(patient, '11-code')
    await button(one, 'staff.pickup').click()
    await one.getByLabel(texts['staff.code']).pressSequentially((await code.textContent()) ?? '')
    await expect(one.locator('.pickup .card')).toHaveCount(2)
    await shot(one, '12-hand-over')
    await button(one, 'staff.collected').click()
    await expect(patient.locator('.answers').getByText(texts['patient.collected'])).toBeVisible()
    await tab(patient, texts['patient.activity']).click()
    await shot(patient, '13-activity')
  })
}

test('one answer for all medicines is one tap, and the list keeps to its limit', async ({
  browser,
}) => {
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en', PHONE),
    open(browser, '/pharmacy/1', 'en', PHONE),
  ])
  const click = async (name: string): Promise<void> =>
    patient.getByRole('button', { name, exact: true }).click()
  await pick(patient, 'Salbutamol')
  await click('Add another medicine')
  for (const name of ['Metformin', 'Warfarin', 'Omeprazole', 'Atorvastatin']) {
    await pick(patient, name)
    await click('Add to my list')
    await tab(patient, 'Find').click()
  }
  // A sixth has to wait, but the number of one that is there can still change.
  await pick(patient, 'Amoxicillin')
  await expect(patient.getByText('One request can have 5 medicines.')).toBeVisible()
  await expect(patient.getByRole('button', { name: 'Add to my list' })).toBeDisabled()
  // The bar covers the tabs until it is closed.
  await click('Close')
  await tab(patient, 'Find').click()
  await pick(patient, 'Metformin')
  await click('More packs')
  await click('Change my list')
  await expect(patient.locator('.wanted')).toHaveCount(5)
  await patient.getByRole('button', { name: /^Remove: Salbutamol/iu }).click()
  await expect(patient.locator('.wanted')).toHaveCount(4)
  await click('Ask pharmacies')

  await one.getByRole('button', { name: 'All available' }).click()
  await expect(patient.getByText('Has 4 of 4')).toBeVisible()
  await expect(patient.getByText('2 packs')).toBeVisible()
})
