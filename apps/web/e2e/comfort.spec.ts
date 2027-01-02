import { randomUUID } from 'node:crypto'

import { foundMedicines, KEY_HEADER } from '@dawa/contracts'
import { languages, messagesIn } from '@dawa/i18n'
import { expect } from '@playwright/test'

import {
  atRest,
  expectContrast,
  expectToFit,
  find,
  open,
  tab,
  pick,
  SCREENSHOTS,
  test,
} from './helpers'

import type { APIRequestContext, Page } from '@playwright/test'

test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

/** Another invented patient asks, so that the pharmacies have something to do. */
async function ask(request: APIRequestContext, ...names: string[]): Promise<void> {
  const lines = await Promise.all(
    names.map(async (text) => {
      const found = await request.get('/v1/medicines', {
        headers: { 'x-demo-as': 'admin' },
        params: { text },
      })
      const { medicines } = foundMedicines.parse(await found.json())
      return { medicineId: medicines[0]?.id, packs: 10 }
    }),
  )
  await request.post('/v1/requests', {
    headers: {
      'x-demo-as': 'patient:11111111-1111-4111-8111-111111111111',
      [KEY_HEADER]: randomUUID(),
    },
    data: { lines },
  })
}

const PAGES = [
  '/',
  '/patient',
  '/patient/find',
  '/patient/activity',
  '/patient/activity/earlier',
  '/patient/settings',
  '/pharmacy/1/requests',
  '/pharmacy/1/reserved',
  '/pharmacy/1/settings',
  '/pharmacy/1/settings/details',
  '/pharmacy/1/settings/hours',
  '/demo',
  '/sources',
]

for (const colorScheme of ['light', 'dark'] as const) {
  test(`NFR-ACC-01 every text is readable: ${colorScheme}`, async ({ browser, request }) => {
    await ask(request, 'Budesonide + formoterol')
    await ask(request, 'Metformin', 'Warfarin')
    for (const path of PAGES) {
      const page = await open(browser, path, 'en', { colorScheme })
      await expect(page.locator('h1')).toBeVisible()
      await expectContrast(page)
      await page.context().close()
    }
    const patient = await open(browser, '/patient/find', 'en', { colorScheme })
    await pick(patient, 'Metformin')
    await expectContrast(patient)
    // Coloured pictures now pass behind the glass.
    await patient.mouse.wheel(0, 170)
    await expectContrast(patient)
    await patient.getByRole('button', { name: 'Add another medicine' }).click()
    await pick(patient, 'Warfarin')
    await patient.getByRole('button', { name: 'Add to my list' }).click()
    await expect(patient.getByRole('heading', { name: 'My list' })).toBeVisible()
    await expectContrast(patient)
  })
}

for (const language of languages) {
  test(`NFR-ACC-02 fits at 320 px and with text of twice the size: ${language}`, async ({
    browser,
    request,
  }) => {
    await ask(request, 'Budesonide + formoterol')
    await ask(request, 'Metformin', 'Warfarin')
    for (const path of PAGES) {
      const page = await open(browser, path, language, { viewport: { width: 320, height: 640 } })
      await expect(page.locator('h1')).toBeVisible()
      await atRest(page)
      await expectToFit(page)
      await page.setViewportSize({ width: 360, height: 740 })
      await page.addStyleTag({ content: 'html { font-size: 200% }' })
      const tooWide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(tooWide, `${path} with large text`).toBe(0)
      await page.context().close()
    }
  })
}

/** Every button and link is large enough for a thumb. */
test('NFR-ACC-02 targets are at least 44 px high', async ({ browser, request }) => {
  await ask(request, 'Salbutamol')
  for (const path of PAGES) {
    const page = await open(browser, path, 'en')
    await expect(page.locator('h1')).toBeVisible()
    await atRest(page)
    const small = await page.locator('button, a, [role="radio"]').evaluateAll((targets) =>
      targets
        .filter((target) => {
          const { width, height } = target.getBoundingClientRect()
          return width > 0 && (height < 43.5 || width < 43.5)
        })
        .map((target) => target.outerHTML.slice(0, 120)),
    )
    expect(small, path).toEqual([])
    await page.context().close()
  }
})

/** Reserves a medicine at pharmacy 1 and returns the code. */
async function prepare(patient: Page, pharmacy: Page, name = 'Salbutamol'): Promise<string> {
  await pick(patient, name)
  await patient.getByRole('button', { name: 'Ask pharmacies' }).click()
  await pharmacy.getByRole('button', { name: 'Available', exact: true }).click()
  await patient.getByRole('button', { name: 'Reserve' }).click()
  await tab(pharmacy, 'Reserved').click()
  await pharmacy.getByRole('button', { name: 'Set aside' }).click()
  return (await patient.getByTestId('pickup-code').textContent()) ?? ''
}

// The second one has a name and a strength of many lines.
for (const name of ['Salbutamol', 'Glucose anhydrous']) {
  test(`FR-RES-011 pickup needs no scrolling, also above an open keyboard: ${name}`, async ({
    browser,
  }) => {
    const viewport = { width: 360, height: 640 }
    const [patient, pharmacy] = await Promise.all([
      open(browser, '/patient/find', 'en', { viewport }),
      open(browser, '/pharmacy/1', 'en', { viewport }),
    ])
    const code = await prepare(patient, pharmacy, name)
    await pharmacy.getByRole('button', { name: 'Pickup' }).click()
    // A keyboard covers the lower 290 pixels without changing the size of the page.
    const setKeyboard = async (height: number): Promise<void> =>
      pharmacy.evaluate((covered) => {
        const view = window.visualViewport
        if (!view) return
        Object.defineProperty(view, 'height', {
          configurable: true,
          value: window.innerHeight - covered,
        })
        view.dispatchEvent(new Event('resize'))
      }, height)
    await setKeyboard(290)
    await atRest(pharmacy)
    const field = pharmacy.getByLabel('Code from the patient')
    const box = await field.boundingBox()
    expect((box?.y ?? 0) + (box?.height ?? 999)).toBeLessThan(350)
    await field.pressSequentially(code)
    const collected = pharmacy.getByRole('button', { name: 'Collected' })
    await expect(collected).toBeInViewport({ ratio: 1 })
    await atRest(pharmacy)
    const button = await collected.boundingBox()
    expect((button?.y ?? 0) + (button?.height ?? 999)).toBeLessThan(350)
    await setKeyboard(0)
    await collected.click()
    await expect(pharmacy.getByText('Done.')).toBeVisible()
  })
}

test('after a wrong code, the next one can be typed at once', async ({ browser }) => {
  const [patient, pharmacy] = await Promise.all([
    open(browser, '/patient/find', 'en'),
    open(browser, '/pharmacy/1', 'en'),
  ])
  const code = await prepare(patient, pharmacy)
  await pharmacy.getByRole('button', { name: 'Pickup' }).click()
  const field = pharmacy.getByLabel('Code from the patient')
  await field.pressSequentially('000000')
  await expect(pharmacy.getByRole('alert')).toBeVisible()
  await field.pressSequentially(code.toLowerCase())
  await expect(pharmacy.getByRole('button', { name: 'Collected' })).toBeVisible()
})

test('NFR-ACC-01 a patient can ask with the keyboard alone', async ({ browser }) => {
  const page = await open(browser, '/patient/find', 'en')
  await page.getByLabel('Search for a medicine').fill('metformin')
  const result = page.locator('.result').first()
  await expect(result).toBeVisible()
  await result.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('radio').first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('radio').nth(1)).toBeChecked()
  const press = async (name: string): Promise<void> => {
    const button = page.getByRole('button', { name })
    for (let step = 0; step < 6; step += 1) {
      if (await button.evaluate((each) => each === document.activeElement)) break
      await page.keyboard.press('Tab')
    }
    await expect(button).toBeFocused()
    await page.keyboard.press('Enter')
  }
  await press('More packs')
  await expect(page.getByRole('group').getByText('2 packs')).toBeAttached()
  await press('Ask pharmacies')
  await expect(page.getByText('3 pharmacies asked, 0 answered')).toBeVisible()
})

// The weakest strength of the medicine is not one of this brand, so it stands further below.
test('NFR-ACC-01 the Tab key reaches the strengths of a brand', async ({ browser }) => {
  const page = await open(browser, '/patient/find', 'en')
  await find(page, 'Nexium')
  await expect(page.getByText('taken in the same way as Nexium')).toBeVisible()
  const isInList = async (): Promise<boolean> =>
    page.evaluate(() => document.activeElement?.getAttribute('role') === 'radio')
  for (let step = 0; step < 20 && !(await isInList()); step += 1) await page.keyboard.press('Tab')
  expect(await isInList()).toBe(true)
  await page.keyboard.press('Space')
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(1)
})

test('tabs can be dragged, and a sheet closes when it is pulled down', async ({ browser }) => {
  const page = await open(browser, '/patient/find', 'ckb')
  const texts = messagesIn('ckb')
  const drag = async (from: { x: number; y: number }, to: typeof from): Promise<void> => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 })
    await page.mouse.move(to.x, to.y, { steps: 4 })
    await page.mouse.up()
  }
  // The mouse does not wait for the page by itself, as a click on a button does.
  await expect(page.getByRole('navigation')).toBeVisible()
  // Right to left: the first tab is on the right side.
  await drag({ x: 300, y: 690 }, { x: 60, y: 690 })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(texts['settings.title'])
  await page.getByRole('button', { name: texts['settings.how'] }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  await atRest(page)
  const head = await page.locator('.sheet__head').boundingBox()
  const y = (head?.y ?? 0) + 20
  await drag({ x: 180, y }, { x: 180, y: y + 200 })
  await expect(sheet).toBeHidden()
})

test('appearance and fewer effects are remembered', async ({ browser }) => {
  const page = await open(browser, '/patient/settings', 'en', { colorScheme: 'light' })
  const root = page.locator('html')
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'light')
  await page.getByText('Dark', { exact: true }).click()
  await page.getByRole('switch', { name: 'Fewer effects' }).click()
  await page.reload()
  await expect(root).toHaveAttribute('data-mantine-color-scheme', 'dark')
  await expect(root).toHaveAttribute('data-calm')
  await expect(page.locator('.lens').first()).toBeHidden()
})

test('on a laptop, the pickup field stays beside the requests', async ({ browser }) => {
  const page = await open(browser, '/pharmacy/1', 'en', {
    viewport: { width: 1366, height: 768 },
  })
  await expect(page.getByText('No requests yet')).toBeVisible()
  await expect(page.getByLabel('Code from the patient')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Pickup' })).toHaveCount(0)
})

for (const language of ['en', 'ckb'] as const) {
  test(`on a laptop, the requests stand between the tabs and the pickup: ${language}`, async ({
    browser,
  }) => {
    const page = await open(browser, '/pharmacy/1', language, {
      viewport: { width: 1366, height: 768 },
    })
    await expect(page.locator('.side input')).toBeVisible()
    await atRest(page)
    const boxes = await Promise.all(
      ['.tabs', 'main', '.side'].map(async (part) => page.locator(part).boundingBox()),
    )
    const starts = boxes.map((box) => box?.x ?? 0)
    expect(starts).toEqual(starts.toSorted((a, b) => (language === 'en' ? a - b : b - a)))
    // All of them begin at the top, and the requests have the widest column.
    for (const box of boxes) expect(box?.y).toBeLessThan(80)
    const widths = boxes.map((box) => box?.width ?? 0)
    expect(Math.max(...widths)).toBe(widths[1])
    await page.screenshot({ path: `${SCREENSHOTS}/${language}-columns.png` })
  })
}
