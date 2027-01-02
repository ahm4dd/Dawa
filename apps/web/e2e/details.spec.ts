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

import type { Language } from '@dawa/i18n'
import type { Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const NEW_NAME = {
  ckb: 'دەرمانخانەی بەهار',
  ar: 'صيدلية الربيع',
  en: 'Spring Pharmacy',
} as const satisfies Record<Language, string>

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png`, fullPage: true })
}

for (const [index, language] of languages.entries()) {
  const colorScheme = index === 1 ? 'dark' : 'light'
  const viewport = index === 2 ? { width: 320, height: 568 } : { width: 360, height: 740 }
  test(`FR-PHA-018 the owner changes the name and the number: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const before = sampleName(language, 1)
    const after = NEW_NAME[language]
    const [patient, owner] = await Promise.all([
      open(browser, '/patient/find', language, { colorScheme, viewport }),
      open(browser, '/pharmacy/1', language, { colorScheme, viewport }),
    ])
    await pick(patient, 'Salbutamol')
    await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
    await owner.getByRole('button', { name: text('staff.available'), exact: true }).click()
    await expect(patient.getByText(before).first()).toBeVisible()

    await tab(owner, text('staff.pharmacy')).click()
    await owner.getByRole('link', { name: text('details.title') }).click()
    await expect(
      owner.getByRole('heading', { level: 1, name: text('details.title') }),
    ).toBeVisible()
    const save = owner.getByRole('button', { name: text('details.save') })
    const name = owner.getByLabel(text(`details.nameIn.${language}`))
    const phone = owner.getByRole('textbox', { name: text('pharmacy.phone') })
    await expect(name).toHaveValue(before)
    await expect(save).toBeDisabled()
    await shot(owner, `${language}-details-1-page`)

    // An empty name and a wrong number say what is missing, and cannot be saved.
    await name.fill(' ')
    await phone.fill('12')
    await expect(owner.getByText(text('details.missing'))).toBeVisible()
    await expect(owner.getByText(text('details.phoneWrong'))).toBeVisible()
    await expect(save).toBeDisabled()
    await shot(owner, `${language}-details-2-wrong`)

    await name.fill(after)
    await phone.fill('٠٧٧٠ ٠٠٠ ٠٠٠٩')
    await save.click()
    await expect(owner).toHaveURL(/\/pharmacy\/1\/settings$/u)
    await expect(owner.getByRole('heading', { level: 1, name: after })).toBeVisible()
    await expect(owner.getByText('0770 000 0009')).toBeVisible()

    // The patient sees it without doing anything.
    await expect(patient.getByText(after).first()).toBeVisible()
    await expect(patient.getByText(before)).toHaveCount(0)
  })
}

test('FR-PHA-018 a form that was left open brings no old number back', async ({ browser }) => {
  const text = textsIn('en')
  const details = '/pharmacy/1/settings/details'
  const [old, fresh] = await Promise.all([
    open(browser, details, 'en'),
    open(browser, details, 'en'),
  ])
  const phoneOf = (page: Page) => page.getByRole('textbox', { name: text('pharmacy.phone') })
  const save = (page: Page) => page.getByRole('button', { name: text('details.save') })
  await expect(phoneOf(old)).toHaveValue('+964 000 000 0001')
  await phoneOf(fresh).fill('0770 000 0009')
  await save(fresh).click()
  await expect(phoneOf(old)).toHaveValue('0770 000 0009')
  await expect(save(old)).toBeDisabled()
  await old.getByLabel(text('details.nameIn.en')).fill('Spring Pharmacy')
  await save(old).click()
  await expect(old.getByRole('heading', { level: 1, name: 'Spring Pharmacy' })).toBeVisible()
  await expect(old.getByText('0770 000 0009')).toBeVisible()
})

test('FR-PHA-018 what somebody types stays when something else happens there', async ({
  browser,
}) => {
  const text = textsIn('en')
  const [patient, owner] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1/settings/details', 'en'),
  ])
  const name = owner.getByLabel(text('details.nameIn.en'))
  await name.fill('Half a na')
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: text('patient.ask'), exact: true }).click()
  await expect(tab(owner, text('staff.requests'))).toContainText('1')
  await expect(name).toHaveValue('Half a na')
})
