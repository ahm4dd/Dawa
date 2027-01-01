import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'

import { atRest, expectContrast, expectToFit, open, pick, SCREENSHOTS, tab } from './helpers'

import type { Language } from '@dawa/i18n'
import type { Browser, Page } from '@playwright/test'

/** One story from an empty system to a collected medicine. Each step needs the one before. */
test.describe.configure({ mode: 'serial' })

interface Someone {
  readonly page: Page
  /** Forgets the cookies and pages, but the phone keeps its key. */
  readonly signOut: () => Promise<void>
}

/** A person with a phone of their own, whose fingerprint reader always says yes. */
async function someone(
  browser: Browser,
  path: string,
  language: Language = 'en',
): Promise<Someone> {
  const page = await open(browser, 'about:blank', language, { colorScheme: 'light' })
  const phone = await page.context().newCDPSession(page)
  await phone.send('WebAuthn.enable')
  await phone.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  await page.goto(path)
  return {
    page,
    async signOut() {
      await page.getByRole('button', { name: 'Sign out', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Sign in with this device' })).toBeVisible()
    },
  }
}

async function join(page: Page): Promise<void> {
  const adult = page.getByRole('checkbox', { name: 'I am 18 or older.' })
  const accept = page.getByRole('checkbox', { name: 'I have read' })
  await expect(accept).toBeVisible()
  if (await adult.isVisible()) await adult.check()
  await accept.check()
  await page.getByRole('button', { name: 'Create my key' }).click()
}

/** The code is shown once, in the sheet. */
async function takeCode(page: Page): Promise<string> {
  const code = page.locator('.issued__code')
  await expect(code).toHaveText(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){2}$/u)
  const text = await code.textContent()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(code).toBeHidden()
  return text ?? ''
}

async function invite(page: Page, name: string, role?: string): Promise<string> {
  await page.getByRole('button', { name: 'Invite somebody' }).click()
  if (role) {
    await page.getByRole('button', { name: /^Role/u }).click()
    await page.getByRole('menuitemradio', { name: role }).click()
  }
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Create invitation' }).click()
  return takeCode(page)
}

let admin: Someone
let owner: Someone
let assistant: Someone
let patient: Someone

test('FR-ACC-025 the first administrator joins with the link from the server', async ({
  browser,
}) => {
  admin = await someone(browser, await readFile('.first-invitation', 'utf8'))
  await expect(admin.page.getByText('Shilan')).toBeVisible()
  // The code does not stay in the address or in the history.
  expect(admin.page.url()).toMatch(/\/join$/u)
  await expectToFit(admin.page)
  await atRest(admin.page)
  await admin.page.screenshot({ path: `${SCREENSHOTS}/join.png`, fullPage: true })
  await join(admin.page)
  await expect(admin.page).toHaveURL(/\/admin\/people$/u)
})

test('FR-PHA-030 the owner and then an assistant join a pharmacy', async ({ browser }) => {
  await tab(admin.page, 'Pharmacies').click()
  await admin.page.getByRole('link', { name: 'Pharmacy 1' }).click()
  const code = await invite(admin.page, 'Dilan')
  await expect(admin.page.getByText('Dilan')).toBeVisible()
  await expectToFit(admin.page)

  owner = await someone(browser, '/')
  await owner.page.getByRole('link', { name: 'I have an invitation' }).click()
  await owner.page.getByRole('textbox').fill(code.toLowerCase())
  await owner.page.getByRole('button', { name: 'Continue' }).click()
  await expect(owner.page.getByText('You join as Owner.')).toBeVisible()
  await join(owner.page)
  await expect(owner.page).toHaveURL(/\/pharmacy\/1\/requests$/u)

  await tab(owner.page, 'Pharmacy').click()
  await owner.page.getByRole('link', { name: /^Staff/u }).click()
  const second = await invite(owner.page, 'Ara', 'Assistant')
  assistant = await someone(browser, `/join#${second}`)
  await join(assistant.page)
  await expect(assistant.page).toHaveURL(/\/pharmacy\/1\/requests$/u)
  // The owner's page follows by itself.
  await expect(owner.page.getByRole('button', { name: /^Ara/u })).toBeVisible()
  await atRest(owner.page)
  await owner.page.screenshot({ path: `${SCREENSHOTS}/staff.png`, fullPage: true })
})

test('a patient joins, asks, reserves and collects', async ({ browser }) => {
  await tab(admin.page, 'Invitations').click()
  await admin.page.getByRole('button', { name: 'Invite somebody' }).click()
  await admin.page.getByRole('button', { name: 'Create invitation' }).click()
  await expect(admin.page.locator('.issued__code')).toBeVisible()
  await atRest(admin.page)
  await admin.page.screenshot({ path: `${SCREENSHOTS}/invitation.png` })
  const code = await takeCode(admin.page)
  patient = await someone(browser, `/join#${code}`)
  await expect(patient.page.getByRole('button', { name: 'Create my key' })).toBeDisabled()
  await join(patient.page)
  await expect(patient.page).toHaveURL(/\/patient$/u)

  await tab(patient.page, 'Find').click()
  await pick(patient.page, 'Insulin glargine')
  await patient.page.getByRole('button', { name: 'Ask pharmacies' }).click()
  await assistant.page.getByRole('button', { name: 'Available', exact: true }).click()
  await patient.page.getByRole('button', { name: 'Reserve' }).click()
  await tab(assistant.page, 'Reserved').click()
  await assistant.page.getByRole('button', { name: 'Set aside' }).click()
  await expect(patient.page.locator('.pass, [class*=code]').first()).toBeVisible()
})

test('FR-ACC-006 out and in again, and the pages of others stay closed', async () => {
  await tab(patient.page, 'Settings').click()
  await expect(patient.page.getByText('This device')).toBeVisible()
  await expectToFit(patient.page)
  await atRest(patient.page)
  await patient.page.screenshot({ path: `${SCREENSHOTS}/account.png`, fullPage: true })
  await patient.signOut()
  for (const path of ['/patient/find', '/pharmacy/1/requests', '/admin/people', '/demo']) {
    await patient.page.goto(path)
    await expect(
      patient.page.getByRole('button', { name: 'Sign in with this device' }),
    ).toBeVisible()
  }
  await patient.page.getByRole('button', { name: 'Sign in with this device' }).click()
  await expect(patient.page).toHaveURL(/\/patient$/u)
  await tab(patient.page, 'Activity').click()
  await expect(patient.page.getByText('Insulin glargine').first()).toBeVisible()
  for (const path of ['/pharmacy/1/requests', '/admin/people', '/demo']) {
    await patient.page.goto(path)
    await expect(patient.page).toHaveURL(/\/patient$/u)
  }
})

test('FR-PHA-032 a lost phone and a removed colleague are out at once', async ({ browser }) => {
  const { page } = owner
  await page.getByRole('button', { name: /^Ara/u }).click()
  await page.getByRole('button', { name: 'Lost phone' }).click()
  await page.getByRole('button', { name: 'Lost phone' }).click()
  const code = await takeCode(page)
  const signIn = { name: 'Sign in with this device' }
  await expect(assistant.page.getByRole('button', signIn)).toBeVisible()
  await assistant.page.getByRole('button', signIn).click()
  await expect(assistant.page.getByRole('alert')).toContainText('This key does not work here.')

  const phone = await someone(browser, `/join#${code}`)
  await expect(phone.page.getByText('Ara, this device becomes your new key.')).toBeVisible()
  await join(phone.page)
  await expect(phone.page).toHaveURL(/\/pharmacy\/1\/requests$/u)

  await page.getByRole('button', { name: /^Ara/u }).click()
  await page.getByRole('button', { name: 'Remove from the pharmacy' }).click()
  await page.getByRole('button', { name: 'Remove from the pharmacy' }).click()
  await expect(phone.page.getByRole('button', signIn)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Ara/u })).toBeHidden()
})

for (const language of ['ckb', 'ar', 'en'] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`NFR-ACC-01 NFR-LOC-01 readable in ${language}, ${colorScheme}`, async ({ browser }) => {
      const width = { width: 320, height: 740 }
      const page = await open(browser, '/', language, { colorScheme, viewport: width })
      await expect(page.locator('.page .mantine-Button-root')).toBeVisible()
      await expectToFit(page)
      await expectContrast(page)
      await page.screenshot({
        path: `${SCREENSHOTS}/sign-in-${language}-${colorScheme}.png`,
        fullPage: true,
      })
      await page.locator('button.row').first().click()
      await expect(page.locator('.reading')).toBeVisible()
      await expectContrast(page)
      await page.goto('/join')
      await expect(page.getByRole('textbox')).toBeVisible()
      await expectToFit(page)
      await expectContrast(page)
      await page.context().close()
    })
  }
}
