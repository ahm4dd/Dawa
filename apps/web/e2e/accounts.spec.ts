import { readFile } from 'node:fs/promises'

import { pharmacyRegistration, registeredPharmacyList } from '@dawa/contracts'
import { languages } from '@dawa/i18n'
import { expect, test } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  pick,
  sampleName,
  SCREENSHOTS,
  tab,
  textsIn,
} from './helpers'

import type { Language, MessageKey } from '@dawa/i18n'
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
/** Other pages of the administrator, in the same browser or in another language. */
const signedIn = async () => admin.page.context().storageState()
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
  await expect(admin.page).toHaveURL(/\/admin\/overview$/u)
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

test('FR-PHA-018 §5.13 only the owner changes what patients read', async () => {
  const details = '/pharmacy/1/settings/details'
  await assistant.page.goto('/pharmacy/1/settings')
  await expect(assistant.page.getByRole('link', { name: /^Alerts/u })).toBeVisible()
  await expect(assistant.page.getByRole('link', { name: /^Name and contact/u })).toHaveCount(0)
  await assistant.page.goto(details)
  await expect(assistant.page).toHaveURL(/\/pharmacy\/1\/settings$/u)
  await owner.page.goto(details)
  await expect(owner.page.getByLabel('Name in English')).toHaveValue('Demo Pharmacy 1')
  await owner.page.goto('/pharmacy/1/settings/staff')
  await assistant.page.goto('/pharmacy/1/requests')
})

test('a patient joins, asks, reserves and collects', async ({ browser }) => {
  await tab(admin.page, 'Overview').click()
  await admin.page.getByRole('link', { name: /^Invitations/u }).click()
  await expect(tab(admin.page, 'Overview')).toHaveAttribute('aria-current', 'page')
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

for (const [language, colorScheme] of [
  ['ckb', 'light'],
  ['ar', 'dark'],
  ['en', 'light'],
] as const) {
  test(`FR-PHA-041 an administrator sees the numbers of a pharmacy: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/admin/pharmacies/1', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    await page.getByRole('link', { name: text('numbers.row') }).click()
    // What the patient of this story has asked for and reserved.
    for (const part of ['numbers.requests', 'numbers.reservations'] as const) {
      await expect(page.getByRole('region', { name: text(part) })).toContainText(
        text('numbers.ofAll', { part: 1, all: 1 }),
      )
    }
    await expect(page.getByText(text('numbers.keep'))).toBeVisible()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-admin-numbers.png`, fullPage: true })
    await page.context().close()
  })
}

for (const [language, colorScheme] of [
  ['ckb', 'dark'],
  ['ar', 'light'],
  ['en', 'dark'],
] as const) {
  test(`DR-01 an administrator reads what stands in the papers: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/admin/pharmacies/1', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    const name = sampleName(language, 1)
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
    const facts = page.getByRole('region', { name: text('papers.title') })
    await expect(facts).toContainText(text('papers.active'))
    await expect(facts).toContainText('DEMO')
    await expect(facts).toContainText('Demo owner')
    await expect(facts.getByText(text('papers.none'))).toHaveCount(0)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-admin-papers.png`, fullPage: true })
    await page.context().close()
  })
}

for (const [language, colorScheme] of [
  ['ckb', 'light'],
  ['ar', 'dark'],
  ['en', 'light'],
] as const) {
  test(`FR-ADM-004 an administrator stops a pharmacy and brings it back: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/admin/pharmacies', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    const shoot = async (name: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      await page.screenshot({ path: `${SCREENSHOTS}/${language}-decide-${name}.png` })
    }
    const row = page.getByRole('link', { name: sampleName(language, 3) })
    await row.click()
    const decisions = page.getByRole('region', { name: text('decide.title') })
    const facts = page.getByRole('region', { name: text('papers.title') })
    const sheet = page.getByRole('dialog')
    await decisions.scrollIntoViewIfNeeded()
    await expect(decisions.getByRole('button')).toHaveCount(4)
    await shoot('1-rows')

    await decisions.getByRole('button', { name: text('decide.suspend') }).click()
    const yes = sheet.getByRole('button', { name: text('decide.suspend'), exact: true })
    await expect(yes).toBeDisabled()
    await sheet.getByRole('button', { name: text('decide.safety') }).click()
    await shoot('2-suspend')
    await yes.click()
    await expect(sheet).toBeHidden()
    await expect(facts).toContainText(text('papers.suspended'))
    await expect(facts).toContainText(text('decide.safety'))
    await expect(facts).toContainText('Shilan')

    await decisions.getByRole('button', { name: text('decide.otherReason') }).click()
    await expect(sheet.getByText(text('decide.otherReasonText'))).toBeVisible()
    await shoot('8-reason')
    await sheet.getByRole('button', { name: text('decide.other'), exact: true }).click()
    await sheet.getByRole('button', { name: text('decide.otherReason') }).click()
    await expect(sheet).toBeHidden()
    await expect(facts).toContainText(text('decide.other'))

    await decisions.getByRole('button', { name: text('decide.renew') }).click()
    await expect(sheet.getByLabel(text('papers.licence'))).toHaveValue(/DEMO/u)
    await expect(sheet.getByText(text('decide.renewSafety'))).toBeVisible()
    await shoot('3-renew')
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()

    await page.goto('/admin/pharmacies')
    await expect(row).toContainText(text('papers.suspended'))
    await shoot('4-list')
    await row.click()
    await decisions.getByRole('button', { name: text('decide.reinstate') }).click()
    await sheet.getByRole('button', { name: text('decide.reinstate') }).click()
    await expect(sheet).toBeHidden()
    await expect(facts).toContainText(text('papers.active'))
    await expect(facts).not.toContainText(text('decide.other'))
    await page.context().close()
  })

  // Whoever registers a pharmacy cannot accept it, and this story has one administrator. So here the
  // answers of the server are changed on their way; the real steps are in `decisions.spec.ts` of the
  // API.
  test(`FR-ADM-001 FR-ADM-003 a pharmacy waits for somebody else: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, 'about:blank', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    const waiting = { participation: 'waiting', reason: null }
    await page.route('**/v1/pharmacies', async (route) => {
      const response = await route.fetch()
      const all = registeredPharmacyList.parse(await response.json())
      await route.fulfill({
        response,
        json: all.map((each) => (each.number === 2 ? { ...each, participation: 'waiting' } : each)),
      })
    })
    let may = ['verify', 'reject']
    let isLicenceOver = false
    await page.route('**/registration', async (route) => {
      const response = await route.fetch()
      const found = pharmacyRegistration.parse(await response.json())
      await route.fulfill({
        response,
        json: { ...found, ...waiting, may, isLicenceOver, sameName: [7] },
      })
    })
    await page.goto('/admin/pharmacies')
    const queue = page.getByRole('region', { name: text('admin.waiting') })
    await expect(queue.getByRole('link')).toHaveCount(1)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-decide-5-queue.png` })
    await queue.getByRole('link').click()
    await expect(page.getByText(text('decide.compare'))).toBeVisible()
    await expect(page.getByText(text('decide.sameName', { numbers: '7' }))).toBeVisible()
    await page.getByRole('button', { name: text('decide.verify') }).click()
    await expect(page.getByRole('dialog').getByText(text('decide.verifyText'))).toBeVisible()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-decide-6-accept.png` })

    may = ['reject']
    await page.reload()
    await expect(page.getByText(text('decide.somebodyElse'))).toBeVisible()
    await expect(page.getByRole('button', { name: text('decide.verify') })).toHaveCount(0)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({
      path: `${SCREENSHOTS}/${language}-decide-7-own.png`,
      fullPage: true,
    })
    isLicenceOver = true
    await page.reload()
    await expect(page.getByText(text('decide.ended'))).toBeVisible()

    // Somebody else has decided meanwhile, and nothing is left to decide. That has to be read.
    let status = 409
    await page.route('**/decision', async (route) => {
      may = []
      const problem = { type: 'about:blank', title: 'x', status, code: 'wrong-state', detail: 'x' }
      const json = status === 409 ? { ...problem, instance: 'urn:uuid:1' } : { done: true }
      await route.fulfill({ status, json })
    })
    const sheet = page.getByRole('dialog')
    const row = page.getByRole('button', { name: text('decide.reject') })
    const refuse = async (): Promise<void> => {
      await row.click()
      await sheet.getByRole('button', { name: text('decide.licence-problem') }).click()
      await sheet.getByRole('button', { name: text('decide.reject'), exact: true }).click()
    }
    await refuse()
    await expect(sheet.getByRole('alert')).toContainText(text('error.changed'))
    await expect(
      sheet.getByRole('button', { name: text('decide.reject'), exact: true }),
    ).toBeDisabled()
    await expect(page.getByText(text('decide.title'), { exact: true })).toHaveCount(0)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-decide-9-changed.png` })

    may = ['reject']
    status = 200
    await page.reload()
    await refuse()
    await expect(sheet).toBeHidden()
    await expect(row).toHaveCount(0)
    await page.context().close()
  })
}

for (const [language, colorScheme] of [
  ['ckb', 'light'],
  ['ar', 'dark'],
  ['en', 'light'],
] as const) {
  test(`FR-ADM-008 an administrator sees what needs somebody: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    const shoot = async (name: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      const path = `${SCREENSHOTS}/${language}-overview-${name}.png`
      await page.screenshot({ path, fullPage: true })
    }
    const part = (title: MessageKey) => page.getByRole('region', { name: text(title) })
    // The first page after signing in.
    await expect(page.getByRole('heading', { name: text('overview.title') })).toBeVisible()
    await expect(part('overview.requests')).toContainText(text('overview.open'))
    await expect(part('overview.alerts')).toContainText(text('overview.arrived'))
    await expect(page.getByText(text('overview.off'))).toHaveCount(0)
    await shoot('1-now')

    await page.route('**/v1/pharmacies', async (route) => {
      const response = await route.fetch()
      const all = registeredPharmacyList.parse(await response.json())
      const changed = all.map((each) => {
        if (each.number === 1) return { ...each, hasHours: false }
        return each.number === 2 ? { ...each, participation: 'waiting' } : each
      })
      await route.fulfill({ response, json: changed })
    })
    // One part that fails hides nothing of the others.
    await page.route('**/v1/overview/requests', async (route) => route.abort())
    let isOn = true
    let asked = 0
    const alerts = {
      arrived: 41,
      failed: 2,
      silent: 3,
      brokenDevices: 1,
      unreachedPharmacies: [1, 3],
    }
    await page.route('**/v1/overview/alerts', async (route) => {
      asked += 1
      await route.fulfill({ json: { isOn, ...alerts } })
    })
    // Before the page loads, so that it also holds the timers that the page starts.
    await page.clock.install()
    await page.reload()
    const toDo = part('overview.toDo')
    await expect(toDo.getByText(text('overview.noHours', { count: 1 }))).toBeVisible()
    await expect(toDo.getByText(text('overview.unreached', { count: 2 }))).toBeVisible()
    await expect(part('overview.requests').getByRole('alert')).toBeVisible()
    await expect(part('overview.alerts')).toContainText('41')
    await shoot('2-busy')
    isOn = false
    // NFR-SEC-10: asking by itself would keep somebody signed in who has gone away.
    const before = asked
    await page.clock.fastForward('20:00')
    await page.getByRole('button', { name: text('overview.again') }).click()
    await expect(part('overview.alerts')).toContainText(text('overview.off'))
    expect(asked).toBe(before + 1)
    await page.clock.resume()
    await shoot('3-off')
    await toDo.getByRole('link', { name: text('overview.waiting', { count: 1 }) }).click()
    await expect(page.getByRole('region', { name: text('admin.waiting') })).toBeVisible()
    // FR-NOT-015: the list says which ones no alert reaches.
    const unreached = page.getByRole('link').filter({ hasText: text('admin.unreached') })
    await expect(unreached).toHaveCount(2)
    await shoot('4-unreached')
    await page.context().close()
  })
}

for (const [language, colorScheme] of [
  ['ckb', 'dark'],
  ['ar', 'light'],
  ['en', 'dark'],
] as const) {
  test(`FR-PHA-001 an administrator registers a pharmacy from its papers: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/admin/pharmacies', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    const shoot = async (name: string): Promise<void> => {
      await atRest(page)
      await expectToFit(page)
      await expectContrast(page)
      const path = `${SCREENSHOTS}/${language}-register-${name}.png`
      await page.screenshot({ path, fullPage: true })
    }
    const write = async (label: MessageKey, value: string): Promise<void> =>
      page.getByLabel(text(label), { exact: true }).fill(value)

    await page.getByRole('link', { name: text('register.title') }).click()
    const register = page.getByRole('button', { name: text('register.yes'), exact: true })
    await expect(register).toBeDisabled()
    await shoot('1-empty')
    await write('papers.licence', `NEW-${language}`)
    await write('papers.authority', 'Example authority')
    await write('papers.until', '2020-01-01')
    await expect(page.getByText(text('papers.licenceOver'))).toBeVisible()
    await write('papers.until', '2099-12-31')
    await write('papers.legalName', 'Example Ltd')
    await write('papers.owner', 'Example pharmacist')
    await write('papers.syndicate', 'S-1')
    await write('papers.district', 'Example')
    await write('papers.place', '45.4301, 35.5612')
    await expect(page.getByText(text('papers.placeWrong'))).toBeVisible()
    await shoot('2-wrong')
    await write('papers.place', '35.5612, 45.4301')
    const name = { ckb: 'نموونەی نوێ', ar: 'مثال جديد', en: 'New example' }
    for (const each of languages) {
      await write(`details.nameIn.${each}`, `${name[each]} ${language}`)
      await write(`details.addressIn.${each}`, name[each])
    }
    await expect(register).toBeDisabled()
    await expect(
      page.getByText(text('register.missing', { parts: text('pharmacy.phone') })),
    ).toBeVisible()
    const phone = page.getByRole('textbox', { name: text('pharmacy.phone'), exact: true })
    await phone.fill('+964 000 000 0009')
    await shoot('3-filled')
    await register.click()

    // Its own page: whoever has typed it cannot accept it.
    await expect(page.getByRole('heading', { name: `${name[language]} ${language}` })).toBeVisible()
    await expect(page.getByText(text('decide.somebodyElse'))).toBeVisible()
    await expect(page.getByText(text('papers.noHours'))).toBeVisible()
    await expect(page.getByText('35.5612, 45.4301')).toBeVisible()
    await shoot('4-waiting')
    await page.goBack()
    const queue = page.getByRole('region', { name: text('admin.waiting') })
    await expect(queue.getByRole('link', { name: `${name[language]} ${language}` })).toBeVisible()

    // FR-PHA-008: one that takes part gets another legal name.
    await page.goto('/admin/pharmacies')
    await page.getByRole('link', { name: sampleName(language, 2) }).click()
    await page.getByRole('button', { name: text('decide.correct') }).click()
    const sheet = page.getByRole('dialog')
    const save = sheet.getByRole('button', { name: text('decide.correct'), exact: true })
    await expect(save).toBeDisabled()
    await sheet.getByLabel(text('papers.legalName')).fill(`Corrected ${language}`)
    // The sheet is longer than a small phone.
    await save.scrollIntoViewIfNeeded()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-register-5-correct.png` })
    await save.click()
    await expect(sheet).toBeHidden()
    const facts = page.getByRole('region', { name: text('papers.title') })
    await expect(facts).toContainText(`Corrected ${language}`)
    await page.context().close()
  })
}

/** As the page does it, without its buttons: how it looks is tested in other files. */
const sendAs = async ({ page }: Someone, path: string, body: object): Promise<number> =>
  page.evaluate(
    async ([to, sent]) => {
      const headers = {
        'content-type': 'application/json',
        'idempotency-key': crypto.randomUUID(),
      }
      return (await fetch(to, { method: 'POST', headers, body: sent })).status
    },
    [path, JSON.stringify(body)] as const,
  )

const typeName = async (name: string): Promise<number> =>
  sendAs(patient, '/v1/requests', {
    lines: [{ typed: { name, strength: null, form: null }, packs: 1 }],
  })

/** A limit, because this story needs more than a patient usually may. */
const change = async (id: string, value: number): Promise<number> => {
  const version = await admin.page.evaluate(
    async () => (await (await fetch('/v1/parameters')).json()).version,
  )
  const changed = { id, value, reason: 'For this story', version }
  return sendAs(admin, '/v1/parameters/change', changed)
}

/** Invented, so that no list will ever have them. The last one is as long as a name can be. */
const TYPED = ['Zorvaqil', 'زۆرڤاکیل', `${'Trimozanid '.repeat(6)}Forte`]

test('FR-CAT-021 what a patient types waits for the administrators', async () => {
  // Two in a day are usual. This story needs one for each language.
  expect(await change('P-68', 3)).toBe(200)

  const typed = TYPED.map((name) => ({ name, strength: '20 mg', form: null }))
  const lines = typed.map((each) => ({ typed: each, packs: 1 }))
  expect(await sendAs(patient, '/v1/requests', { lines })).toBe(201)
  const answers = await assistant.page.evaluate(async () => {
    const { person } = await (await fetch('/v1/session')).json()
    const path = `/v1/pharmacies/${person.pharmacies[0].id}/broadcasts`
    const [newest] = await (await fetch(path)).json()
    return {
      path: `${path}/${newest.id}/responses`,
      lines: newest.lines.map(({ id }: { id: string }) => id),
    }
  })
  const status = await sendAs(assistant, answers.path, {
    answers: answers.lines.map((lineId: string, place: number) => ({
      lineId,
      answer: place === 2 ? 'not-askable' : 'unavailable',
    })),
  })
  expect(status).toBe(200)
})

for (const [language, colorScheme, place] of [
  ['ckb', 'light', 1],
  ['ar', 'dark', 0],
  ['en', 'light', 2],
] as const) {
  test(`FR-CAT-021 INV-09 blocking a typed name, and allowing it again: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const name = TYPED[place] ?? ''
    const page = await open(browser, '/admin/people', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    await tab(page, text('admin.medicines')).click()
    const waiting = page.getByRole('region', { name: text('names.waiting') })
    const blocked = page.getByRole('region', { name: text('names.blocked') })
    // What a pharmacy has reported is the first.
    await expect(waiting.getByRole('button').first()).toContainText(text('names.reported'))
    await expect(blocked).toContainText(text('names.noneBlocked'))
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-names-1-list.png`, fullPage: true })

    await waiting.getByRole('button', { name }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByLabel(text('names.toBlock'))).toHaveValue(name)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-names-2-decide.png` })
    await sheet.getByRole('button', { name: text('names.block') }).click()
    await expect(blocked.getByRole('button', { name })).toBeVisible()
    await expect(waiting.getByRole('button', { name })).toBeHidden()
    await expect(sheet).toBeHidden()
    expect(await typeName(name)).toBe(400)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-names-3-after.png`, fullPage: true })

    await blocked.getByRole('button', { name }).click()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await sheet.getByRole('button', { name: text('names.allowYes') }).click()
    await expect(blocked).toContainText(text('names.noneBlocked'))

    await waiting.getByRole('button', { name }).click()
    await sheet.getByRole('button', { name: text('names.fine') }).click()
    await expect(waiting.getByRole('button', { name })).toBeHidden()
    await expect(sheet).toBeHidden()
    await page.context().close()
  })
}

/** The first exact medicine with this name. */
const medicineId = async ({ page }: Someone, text: string): Promise<string> =>
  page.evaluate(
    async (name) =>
      (await (await fetch(`/v1/medicines?${new URLSearchParams({ text: name })}`)).json())
        .medicines[0].id,
    text,
  )
const NOTICE = { brand: null, batch: null, authority: 'Ministry of Health', reference: '12/2027' }
const recordRecall = async (name: string, packs: { brand?: string; batch?: string } = {}) =>
  sendAs(admin, '/v1/recalls', {
    ...NOTICE,
    ...packs,
    issuedOn: '2026-12-30',
    medicineId: await medicineId(patient, name),
  })
interface Recorded {
  readonly id: string
  readonly batch: string | null
  readonly endedAt: string | null
}
const endRecalls = async (which: 'all' | 'whole' = 'all'): Promise<number[]> => {
  const recorded: Recorded[] = await admin.page.evaluate(async () =>
    (await fetch('/v1/recalls')).json(),
  )
  const inForce = recorded
    .filter(({ batch, endedAt }) => endedAt === null && (which === 'all' || batch === null))
    .map(({ id }) => id)
  return Promise.all(inForce.map(async (id: string) => sendAs(admin, `/v1/recalls/${id}/end`, {})))
}

const LOOKS = [
  ['ckb', 'light'],
  ['ar', 'dark'],
  ['en', 'light'],
] as const

for (const [language, colorScheme] of LOOKS) {
  test(`FR-ADM-040 recording a recall, and ending it: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/admin/medicines', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    const recalls = page.getByRole('region', { name: text('recall.title') })
    await expect(recalls).toContainText(text('recall.none'))
    await recalls.getByRole('button', { name: text('recall.new') }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByLabel(text('find.search')).fill('Metformin')
    await sheet
      .getByRole('button', { name: /Metformin/u })
      .first()
      .click()
    await sheet.getByRole('radio').first().click()
    const record = sheet.getByRole('button', { name: text('recall.record') })
    await sheet.getByLabel(text('recall.authority')).fill('Ministry of Health')
    await sheet.getByLabel(text('recall.reference')).fill('12/2027')
    // Nobody has said which packs, and when.
    await expect(record).toBeDisabled()
    await sheet.getByRole('button', { name: text('recall.all'), exact: true }).click()
    await expect(record).toBeDisabled()
    await sheet.getByLabel(text('recall.date')).fill('2026-12-30')
    // All packs: a question comes first, and "no" goes back to what was written.
    await record.click()
    await expect(sheet.getByRole('button', { name: text('recall.allYes') })).toBeVisible()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-0-question.png` })
    await sheet.getByRole('button', { name: text('patient.keep') }).click()
    await sheet.getByRole('button', { name: text('recall.some'), exact: true }).click()
    await expect(record).toBeDisabled()
    await sheet.getByLabel(text('recall.batch')).fill('ab 12')
    await expect(record).toBeEnabled()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-1-form.png` })
    await record.click()
    await expect(sheet).toBeHidden()

    const entry = recalls.getByRole('button', { name: /AB 12/u })
    await expect(entry).toContainText(text('recall.somePacks'))
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-2-list.png`, fullPage: true })
    await entry.click()
    await expect(sheet).toContainText(text('recall.endSome'))
    await sheet.getByRole('button', { name: text('recall.endYes') }).click()
    await expect(recalls).toContainText(text('recall.none'))
    await expect(recalls.getByText(text('recall.ended'), { exact: true })).toBeVisible()
    await page.context().close()
  })
}

test('FR-ADM-042 two medicines of one request are recalled', async () => {
  const lines = await Promise.all(
    ['Metformin', 'Omeprazole'].map(async (name) => ({
      medicineId: await medicineId(patient, name),
      packs: 2,
    })),
  )
  // Only some requests can be open at the same time (P-07).
  const [typed] = await patient.page.evaluate(async () =>
    (await (await fetch('/v1/requests')).json()).map(({ id }: { id: string }) => id),
  )
  expect(await sendAs(patient, `/v1/requests/${typed}/close`, {})).toBe(200)
  expect(await sendAs(patient, '/v1/requests', { lines })).toBe(201)
  expect(await recordRecall('Metformin', { brand: 'Zorvaqil', batch: 'AB 12' })).toBe(200)
  expect(await recordRecall('Omeprazole')).toBe(200)
})

const stateOfAssistant = async () => assistant.page.context().storageState()
const stateOfPatient = async () => patient.page.context().storageState()

for (const [language, colorScheme] of LOOKS) {
  test(`DR-18 the pharmacy is warned before it answers: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/pharmacy/1/requests', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await stateOfAssistant(),
    })
    const card = page.getByRole('article').filter({ hasText: 'Omeprazole' })
    await expect(card).toContainText(text('recall.checkPacks'))
    await expect(card).toContainText(text('recall.doNotGive'))
    // All packs of one are recalled, so nobody can say "we have it" for it, or for all.
    await expect(card.getByRole('button', { name: text('staff.allAvailable') })).toHaveCount(0)
    await expect(
      card.getByRole('button', { name: text('staff.available'), exact: true }),
    ).toHaveCount(1)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-3-card.png`, fullPage: true })
    await page.context().close()
  })
}

test('FR-ADM-042 a pharmacy has both, and then all packs of one are recalled', async () => {
  expect(await endRecalls()).toEqual([200, 200])
  const answers = await assistant.page.evaluate(async () => {
    const { person } = await (await fetch('/v1/session')).json()
    const path = `/v1/pharmacies/${person.pharmacies[0].id}/broadcasts`
    const [newest] = await (await fetch(path)).json()
    return {
      path: `${path}/${newest.id}/responses`,
      answers: newest.lines.map(({ id }: { id: string }) => ({ lineId: id, answer: 'available' })),
    }
  })
  expect(await sendAs(assistant, answers.path, { answers: answers.answers })).toBe(200)
  expect(await recordRecall('Omeprazole')).toBe(200)
})

for (const [language, colorScheme] of LOOKS) {
  test(`FR-ADM-042 the patient can reserve only the other one: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/patient', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await stateOfPatient(),
    })
    await page
      .getByRole('link', { name: /Omeprazole|Metformin/u })
      .first()
      .click()
    await expect(page.getByText(text('recall.patient'))).toBeVisible()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({
      path: `${SCREENSHOTS}/${language}-recall-4-patient.png`,
      fullPage: true,
    })
    const offer = page.locator('.offer')
    await expect(offer).toContainText('Metformin')
    await expect(offer).not.toContainText('Omeprazole')
    await expect(offer.getByRole('button', { name: text('patient.reserve') })).toBeVisible()
    // The first is the list of what was asked for. The history below still says what was offered.
    const gone = page.getByRole('listitem').filter({ hasText: 'Omeprazole' }).first()
    await expect(gone).not.toContainText(sampleName(language, 1))
    await page.context().close()
  })
}

test('FR-ADM-042 the recall is over', async () => {
  expect(await endRecalls()).toEqual([200])
})

/** Set by the next test: the patient then stands at the counter with it. */
const atCounter = { code: '' }

test('FR-ADM-044 a batch is recalled after it was set aside', async () => {
  const [newest] = await patient.page.evaluate(async () => (await fetch('/v1/requests')).json())
  const [offer] = newest.offers
  const reserve = {
    requestId: newest.id,
    pharmacyId: offer.pharmacy.id,
    lineIds: offer.lines.map(({ id }: { id: string }) => id),
  }
  expect(await sendAs(patient, '/v1/reservations', reserve)).toBe(201)
  const mine = async () =>
    patient.page.evaluate(async () => (await (await fetch('/v1/reservations')).json())[0])
  const path = `/v1/pharmacies/${offer.pharmacy.id}/reservations/${(await mine()).id}`
  expect(await sendAs(assistant, `${path}/confirm`, {})).toBe(200)
  atCounter.code = (await mine()).pickupCode
  expect(await recordRecall('Metformin', { batch: 'AB 12' })).toBe(200)
})

for (const [language, colorScheme] of LOOKS) {
  test(`FR-ADM-044 H-05 somebody checks the packs first: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/pharmacy/1/reserved', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await stateOfAssistant(),
    })
    await expect(page.getByText(text('recall.counterSome'))).toBeVisible()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-5-held.png`, fullPage: true })
    await page.getByRole('button', { name: text('staff.pickup') }).click()
    await page.getByLabel(text('staff.code')).pressSequentially(atCounter.code)
    const sheet = page.getByRole('dialog')
    const handOver = sheet.getByRole('button', { name: text('staff.collected') })
    await expect(sheet).toContainText(text('staff.readRecall'))
    await expect(sheet).toContainText('AB 12')
    await expect(handOver).toBeDisabled()
    // It can always be kept back.
    await expect(sheet.getByRole('button', { name: text('staff.notHandedOver') })).toBeEnabled()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-6-counter.png` })
    await sheet.getByLabel(text('recall.checked')).click()
    await expect(handOver).toBeEnabled()
    await sheet.getByLabel(text('recall.checked')).click()
    await expect(handOver).toBeDisabled()
    await page.context().close()
  })

  test(`FR-ADM-044 the patient reads it above the code: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/patient', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await stateOfPatient(),
    })
    await page
      .getByRole('link', { name: /Omeprazole|Metformin/u })
      .first()
      .click()
    await expect(page.getByText(text('recall.heldSome'))).toBeVisible()
    await expect(page.getByTestId('pickup-code')).toHaveText(atCounter.code)
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-7-code.png`, fullPage: true })
    await page.context().close()
  })
}

test('CR-40 all packs of one are recalled while the patient stands at the counter', async ({
  browser,
}) => {
  const text = textsIn('en')
  const page = await open(browser, '/pharmacy/1/reserved', 'en', {
    storageState: await stateOfAssistant(),
  })
  await page.getByRole('button', { name: text('staff.pickup') }).click()
  await page.getByLabel(text('staff.code')).pressSequentially(atCounter.code)
  await page.getByLabel(text('recall.checked')).click()
  expect(await recordRecall('Metformin')).toBe(200)
  const handOver = page.getByRole('button', { name: text('staff.collected') })
  await handOver.click()
  // Refused, and now the page says that this one stays here. The other one is handed over.
  await expect(page.getByText(text('error.recallUnchecked'))).toBeVisible()
  await expect(page.getByLabel(text('recall.stays'))).not.toBeChecked()
  await expect(handOver).toBeDisabled()
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/recall-stays.png` })
  await page.getByLabel(text('recall.stays')).click()
  // It ends at this moment, and the recall of one batch stays: nobody has checked the packs for it.
  expect(await endRecalls('whole')).toEqual([200])
  await handOver.click()
  await expect(page.getByLabel(text('recall.checked'))).not.toBeChecked()
  await expect(handOver).toBeDisabled()
  await page.getByLabel(text('recall.checked')).click()
  expect(await recordRecall('Metformin')).toBe(200)
  await handOver.click()
  await page.getByLabel(text('recall.stays')).click()
  await handOver.click()
  await expect(page.getByText(text('staff.done'))).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText(text('recall.stayed'))).toBeVisible()
  await page.context().close()
  expect(await recordRecall('Omeprazole')).toBe(200)
})

for (const [language, colorScheme] of LOOKS) {
  test(`FR-ADM-044 the patient reads at home what was recalled: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/patient', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await stateOfPatient(),
    })
    const recalled = page.getByRole('article').filter({ hasText: text('recall.collected') })
    await expect(recalled).toHaveCount(1)
    await expect(recalled).toContainText('Omeprazole')
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-8-home.png`, fullPage: true })
    await recalled.getByRole('link').click()
    await expect(page.getByText(text('recall.collected'))).toBeVisible()
    // The other one never left the pharmacy.
    await expect(page.getByText(text('recall.keptBack'))).toBeVisible()
    const pharmacy = sampleName(language, 1)
    const stayed = page.getByRole('listitem').filter({ hasText: 'Metformin' }).first()
    await expect(stayed).toContainText(text('recall.keptThere', { pharmacy }))
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({
      path: `${SCREENSHOTS}/${language}-recall-10-kept.png`,
      fullPage: true,
    })
    await page.context().close()
  })
}

test('FR-RSP-014 a patient types a name that nobody knows', async () => {
  // What was reserved still counts as open.
  expect(await change('P-07', 3)).toBe(200)
  expect(await change('P-68', 4)).toBe(200)
  expect(await typeName('Metformen XR')).toBe(201)
})

for (const [language, colorScheme] of LOOKS) {
  test(`FR-ADM-042 whoever chooses a medicine sees what is recalled: ${language}`, async ({
    browser,
  }) => {
    const text = textsIn(language)
    const page = await open(browser, '/pharmacy/1/requests', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await stateOfAssistant(),
    })
    const card = page.getByRole('article').filter({ hasText: 'Metformen' })
    await card.getByRole('button', { name: text('staff.choose') }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet.getByText(text('recall.now'))).toBeVisible()
    await expect(sheet.getByText(/^Metformin/u)).toBeVisible()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-recall-9-choose.png` })
    await page.context().close()
  })
}

test('FR-ADM-044 all recalls are over', async () => {
  expect(await endRecalls()).toEqual([200, 200, 200])
})

test('CR-39 the owner does not see them while the study runs', async () => {
  await owner.page.goto('/pharmacy/1/settings/numbers')
  await expect(owner.page).toHaveURL(/\/pharmacy\/1\/settings$/u)
  await owner.page.goto('/admin/pharmacies/1/numbers')
  await expect(owner.page).toHaveURL(/\/pharmacy\/1\/requests$/u)
  await owner.page.goto('/pharmacy/1/settings/staff')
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

// Each changes the same limit once more, and the next one sees it.
for (const [language, colorScheme, from, to] of [
  ['ckb', 'light', '10', '٧'],
  ['ar', 'dark', '7', '٨'],
  ['en', 'light', '8', '9'],
] as const) {
  test(`UC-53 an administrator changes a limit: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const page = await open(browser, '/admin/settings', language, {
      colorScheme,
      viewport: { width: 320, height: 740 },
      storageState: await signedIn(),
    })
    await page.getByRole('link', { name: text('limits.title') }).click()
    const packs = page.getByRole('button', { name: text('limits.name.P-23') })
    await expect(packs).toContainText(text('limits.amount.packs', { value: Number(from) }))
    // Every limit that the server knows has a name and a place.
    await expect(page.getByRole('heading', { name: text('limits.other') })).toBeHidden()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({
      path: `${SCREENSHOTS}/${language}-limits-1-list.png`,
      fullPage: true,
    })

    await packs.click()
    const sheet = page.getByRole('dialog')
    const value = sheet.getByLabel(text('limits.value'))
    const save = sheet.getByRole('button', { name: text('limits.save'), exact: true })
    await sheet.getByLabel(text('limits.reason')).fill('Asked by two pharmacists')
    // The old value is no change, and too much is refused before anything is sent.
    await expect(save).toBeDisabled()
    await value.fill('5000')
    await expect(value).toHaveAttribute('aria-invalid', 'true')
    await expect(save).toBeDisabled()
    await value.fill(to)
    await expect(save).toBeEnabled()
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-limits-2-change.png` })
    await save.click()
    await expect(sheet).toBeHidden()

    const now = /\d/u.test(to) ? to : String('٠١٢٣٤٥٦٧٨٩'.indexOf(to))
    await expect(packs).toContainText(text('limits.amount.packs', { value: Number(now) }))
    await expect(packs).toContainText(
      text('limits.standard', { amount: text('limits.amount.packs', { value: 10 }) }),
    )
    const latest = page
      .getByRole('region', { name: text('limits.changes') })
      .getByRole('listitem')
      .first()
    await expect(latest).toContainText('Asked by two pharmacists')
    await expect(latest).toContainText('Shilan')
    await atRest(page)
    await expectToFit(page)
    await expectContrast(page)
    await page.screenshot({
      path: `${SCREENSHOTS}/${language}-limits-3-changed.png`,
      fullPage: true,
    })
    await page.context().close()
  })
}

test('NFR-USE-06 a limit that deletes something says so before', async ({ browser }) => {
  const text = textsIn('ckb')
  const page = await open(browser, '/admin/settings/limits', 'ckb', {
    viewport: { width: 320, height: 740 },
    storageState: await signedIn(),
  })
  await page.getByRole('button', { name: text('limits.name.P-69') }).click()
  const sheet = page.getByRole('dialog')
  const warning = sheet.getByText(text('limits.deletes'))
  const value = sheet.getByLabel(text('limits.value'))
  await value.fill('31')
  await expect(value).toHaveValue('31')
  await expect(warning).toBeHidden()
  await value.fill('7')
  await expect(warning).toBeVisible()
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/ckb-limits-4-deletes.png` })
  await page.context().close()
})

test('FR-ADM-022 two administrators do not undo each other', async ({ browser }) => {
  const text = textsIn('en')
  const state = await signedIn()
  const path = '/admin/settings/limits'
  const [first, second] = await Promise.all([
    open(browser, path, 'en', { storageState: state }),
    open(browser, path, 'en', { storageState: state }),
  ])
  for (const page of [first, second]) {
    await page.getByRole('button', { name: text('limits.name.P-05') }).click()
    await page.getByLabel(text('limits.reason')).fill('Tried in the test')
  }
  const save = { name: text('limits.save'), exact: true }
  await first.getByLabel(text('limits.value')).fill('4')
  await second.getByLabel(text('limits.value')).fill('3')
  await first.getByRole('button', save).click()
  await expect(first.getByRole('dialog')).toBeHidden()
  // The second one comes back from another app. The page asks again and knows the new version, but
  // this person has decided on the old one, so it is still refused.
  const sheet = second.getByRole('dialog')
  const now = sheet.getByText(new RegExp(`^${text('limits.now')}`, 'u'))
  await expect(now).toContainText('5')
  await second.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(now).toContainText('4')
  await expect(second.getByLabel(text('limits.value'))).toHaveValue('3')
  await sheet.getByRole('button', save).click()
  await expect(sheet.getByRole('alert')).toBeVisible()
  await expect(now).toContainText('4')
  // Now they have been told. If they still want it, it counts.
  await sheet.getByRole('button', save).click()
  await expect(sheet).toBeHidden()
  await expect(second.getByRole('button', { name: text('limits.name.P-05') })).toContainText('3')
  await Promise.all([first.context().close(), second.context().close()])
})
