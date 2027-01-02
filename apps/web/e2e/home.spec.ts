import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  menuAtRest,
  open,
  pick,
  sampleName,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'

import type { Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

const PHONE = { viewport: { width: 360, height: 740 } }
/** The smallest one, and one in between. */
const PHONES = [
  PHONE,
  { viewport: { width: 360, height: 640 } },
  { viewport: { width: 320, height: 568 } },
]

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** One tab is open, and no other one is marked. */
async function expectOpen(page: Page, name: string): Promise<void> {
  await expect(tab(page, name)).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.tabs [aria-current]')).toHaveCount(1)
}

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` })
}

for (const [index, language] of languages.entries()) {
  // Each language in one of the themes: the page looks the same in all of them.
  const colorScheme = index % 2 === 0 ? 'light' : 'dark'
  test(`the home tab from the first question to the last: ${language}`, async ({ browser }) => {
    const text = textsIn(language)
    const [patient, one] = await Promise.all([
      open(browser, '/patient', language, { ...PHONES[index], colorScheme }),
      open(browser, '/pharmacy/1', language),
    ])
    const now = patient.getByRole('region', { name: text('patient.now'), exact: true })
    const goHome = async () => tab(patient, text('home.title')).click()

    // Nobody has asked for anything.
    await expect(patient.getByText(text('home.ask'))).toBeVisible()
    await expect(patient.getByText(text('ask.emergency'))).toBeVisible()
    await expectOpen(patient, text('home.title'))
    await shot(patient, `${language}-home-1-new`)

    await patient.getByRole('link', { name: text('patient.title'), exact: true }).click()
    await expectOpen(patient, text('patient.find'))
    await pick(patient, 'Salbutamol')
    await patient.getByRole('button', { name: text('patient.ask') }).click()
    await expect(patient).toHaveURL(/\/activity\//u)
    await goHome()
    await expect(now).toContainText(text('patient.answers', { answered: 0, asked: 3 }))

    // The bar at the bottom does not repeat it.
    await expect(patient.locator('[data-shown=true] > .running')).toHaveCount(0)

    // What the pharmacy does is seen at once, on the same page.
    await one.getByRole('button', { name: text('staff.available'), exact: true }).click()
    await expect(now.getByText(text('patient.choosePharmacy'))).toBeVisible()
    await shot(patient, `${language}-home-2-choose`)
    await now.getByRole('link').click()
    await patient.getByRole('button', { name: text('patient.reserve') }).click()
    await expect(patient.getByText(text('patient.pending'))).toBeVisible()
    // The request was opened here, so the way back leads here.
    await patient.getByRole('link', { name: text('app.back'), exact: true }).click()
    await expect(now).toContainText('Salbutamol')
    await tab(one, text('staff.reservations')).click()
    await one.getByRole('button', { name: text('staff.setAside'), exact: true }).click()

    // FR-RES-011 the code, without opening anything, and not under the bar at the bottom.
    const code = now.locator('.now__code bdi')
    await expect(code).toHaveText(/^[A-HJKMNP-Z2-9]{6}$/u)
    await shot(patient, `${language}-home-3-code`)
    const [box, tabs] = await Promise.all([
      code.boundingBox(),
      patient.locator('.tabs').boundingBox(),
    ])
    expect((box?.y ?? 999) + (box?.height ?? 0)).toBeLessThan(tabs?.y ?? 0)

    await one.getByRole('button', { name: text('staff.pickup') }).click()
    await one.getByLabel(text('staff.code')).pressSequentially((await code.textContent()) ?? '')
    await one.getByRole('button', { name: text('staff.collected') }).click()
    await expect(patient.getByText(text('home.nothing'))).toBeVisible()
    await expect(now).toHaveCount(0)
    // Without the sound, somebody has to read it.
    await expect(patient.locator('.alerts')).toContainText(
      text('event.collected', { pharmacy: sampleName(language, 1) }),
    )
    await expect(patient.locator('.entry')).toContainText('Salbutamol')
    await shot(patient, `${language}-home-4-done`)
  })
}

test('the home tab says by a notice what it does not show: a refusal', async ({ browser }) => {
  const text = textsIn('en')
  const [patient, one, two] = await Promise.all([
    open(browser, '/patient/find', 'en', PHONE),
    open(browser, '/pharmacy/1', 'en'),
    open(browser, '/pharmacy/2', 'en'),
  ])
  await pick(patient, 'Salbutamol')
  await button(patient, text('patient.ask')).click()
  await button(one, text('staff.available')).click()
  await patient.getByRole('button', { name: text('patient.reserve') }).click()
  await expect(patient.getByText(text('patient.pending'))).toBeVisible()
  await tab(patient, text('home.title')).click()
  const now = patient.getByRole('region', { name: text('patient.now'), exact: true })
  const notices = patient.locator('.alerts')
  await expect(now).toContainText('Waiting for Demo Pharmacy 1 to set it aside')
  await tab(one, text('staff.reservations')).click()
  await button(one, text('staff.cannotHold')).click()
  await menuAtRest(one)
  await one.getByRole('menuitem', { name: text('staff.outOfStock') }).click()
  await expect(notices).toContainText('Demo Pharmacy 1')
  await expect(now).toContainText(text('patient.answers', { answered: 1, asked: 3 }))
  await shot(patient, 'en-home-6-refused')
  await notices.getByRole('button', { name: text('app.close') }).click()
  // What the page shows itself needs no notice.
  await button(two, text('staff.available')).click()
  await expect(now).toContainText('Demo Pharmacy 2 has it')
  await expect(notices.getByRole('link')).toHaveCount(0)
})

test('FR-RES-014 the reminder to collect is also read on the home tab', async ({ browser }) => {
  const text = textsIn('en')
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', 'en', PHONE),
    open(browser, '/pharmacy/1', 'en'),
  ])
  await patient.clock.install()
  await pick(patient, 'Salbutamol')
  await button(patient, text('patient.ask')).click()
  await button(one, text('staff.available')).click()
  await patient.getByRole('button', { name: text('patient.reserve') }).click()
  await tab(one, text('staff.reservations')).click()
  await button(one, text('staff.setAside')).click()
  await tab(patient, text('home.title')).click()
  await expect(patient.locator('.now__code')).toBeVisible()
  const notices = patient.locator('.alerts')
  await patient.clock.runFor(60_000)
  await expect(notices).not.toContainText('Collect it soon')
  await patient.clock.fastForward(100 * 60_000)
  await expect(notices).toContainText('Collect it soon')
})

test('a list that was not sent is one tap away', async ({ browser }) => {
  const patient = await open(browser, '/patient/find', 'en', PHONE)
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: 'Add another medicine' }).click()
  await tab(patient, 'Home').click()
  await patient.getByRole('link', { name: /^My list/u }).click()
  await expect(patient).toHaveURL(/\/patient\/list$/u)
  await expectOpen(patient, 'Find')
})

test('NFR-ACC-01 the home tab fits on the smallest phone', async ({ browser }) => {
  for (const language of languages) {
    const patient = await open(browser, '/patient', language, {
      viewport: { width: 320, height: 568 },
    })
    await expect(patient.getByText(textsIn(language)('home.collect'))).toBeVisible()
    await shot(patient, `${language}-home-5-small`)
  }
})
