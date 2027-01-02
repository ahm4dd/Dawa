import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'
import { toBuffer } from 'qrcode'

import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  pick,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'

import type { Language } from '@dawa/i18n'
import type { Browser, Locator, Page } from '@playwright/test'

test.beforeAll(async () => mkdir(SCREENSHOTS, { recursive: true }))
test.beforeEach(async ({ request }) => {
  await request.post('/v1/demo/reset')
})

/** The camera of the page, whose tracks are still there after it was switched off. */
interface Camera {
  camera?: { show: (picture: string) => Promise<void>; tracks: MediaStreamTrack[] }
}

/** Instead of a real camera: it films what a test puts in front of it. */
async function giveCamera(page: Page): Promise<void> {
  await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no canvas')
    let seen: ImageBitmap | undefined
    // A camera takes pictures all the time, also of something that does not move.
    setInterval(() => {
      context.fillStyle = '#5b5148'
      context.fillRect(0, 0, 640, 480)
      if (seen) context.drawImage(seen, 170, 90, 300, 300)
    }, 50)
    const tracks: MediaStreamTrack[] = []
    const show = async (picture: string): Promise<void> => {
      const answer = await fetch(picture)
      seen = await createImageBitmap(await answer.blob())
    }
    Object.assign(globalThis, { camera: { show, tracks } })
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(20)
      tracks.push(...stream.getTracks())
      return stream
    }
  })
}

async function putBefore(page: Page, thing: Locator | Buffer): Promise<void> {
  const picture = 'screenshot' in thing ? await thing.screenshot() : thing
  // The page may fetch only from its own server, so the picture comes from there.
  await page.route('**/before-the-camera.png*', async (route) =>
    route.fulfill({ contentType: 'image/png', body: picture }),
  )
  await page.evaluate(
    async (name) => (globalThis as Camera).camera?.show(name),
    `/before-the-camera.png?${picture.length}`,
  )
}

const states = async (page: Page): Promise<string[]> =>
  page.evaluate(
    () => (globalThis as Camera).camera?.tracks.map(({ readyState }) => readyState) ?? [],
  )

/** Everything until the patient has a code, and the pharmacist has the field for it. */
async function atCounter(browser: Browser, language: Language, colorScheme: 'light' | 'dark') {
  const text = textsIn(language)
  const [patient, one] = await Promise.all([
    open(browser, '/patient/find', language, { colorScheme }),
    open(browser, '/pharmacy/1', language, { colorScheme }),
  ])
  await pick(patient, 'Salbutamol')
  await patient.getByRole('button', { name: text('patient.ask') }).click()
  await one.getByRole('button', { name: text('staff.available'), exact: true }).click()
  await patient.getByRole('button', { name: text('patient.reserve') }).click()
  await tab(one, text('staff.reservations')).click()
  await one.getByRole('button', { name: text('staff.setAside'), exact: true }).click()
  const code = patient.getByRole('img', { name: text('patient.qr') })
  await expect(code).toBeVisible()
  await one.getByRole('button', { name: text('staff.pickup') }).click()
  return { text, patient, one, code, scan: one.getByRole('button', { name: text('staff.scan') }) }
}

async function shot(page: Page, name: string): Promise<void> {
  await atRest(page)
  await expectToFit(page)
  await expectContrast(page)
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` })
}

for (const language of languages) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`FR-RES-018 the code is scanned at the counter: ${language}, ${colorScheme}`, async ({
      browser,
    }) => {
      const { text, patient, one, code, scan } = await atCounter(browser, language, colorScheme)
      // The tabs float over the page, so they must not lie on the code.
      const tabs = await patient.locator('.tabs').boundingBox()
      const box = await code.boundingBox()
      expect((box?.y ?? 0) + (box?.height ?? 999)).toBeLessThan(tabs?.y ?? 0)
      await shot(patient, `${language}-scan-1-ticket-${colorScheme}`)
      await shot(one, `${language}-scan-2-pickup-${colorScheme}`)
      await giveCamera(one)
      await scan.click()
      await expect(one.getByRole('dialog').getByRole('status')).toHaveText(text('staff.scanHint'))
      await shot(one, `${language}-scan-3-camera-${colorScheme}`)
      expect(await states(one)).toEqual(['live'])
      await putBefore(one, code)
      await expect(one.getByText(text('staff.handOver'))).toBeVisible()
      expect(await states(one)).toEqual(['ended'])
      await one.getByRole('button', { name: text('staff.collected') }).click()
      await expect(patient.getByText(text('patient.collected'), { exact: true })).toBeVisible()
    })
  }
}

test('IF-HW-02 another code is not sent, and typing is always possible', async ({ browser }) => {
  const { text, patient, one, scan } = await atCounter(browser, 'en', 'light')
  const asked: string[] = []
  one.on('request', (request) => {
    if (request.url().endsWith('/pickup-lookup')) asked.push(request.url())
  })
  await giveCamera(one)
  await scan.click()
  // The addresses on the page of the demo are QR codes too.
  const demo = await patient.context().newPage()
  await demo.goto('/demo')
  await putBefore(one, demo.locator('svg[viewBox^="-2 -2"]').first())
  await expect(one.getByRole('dialog').getByRole('status')).toHaveText(text('staff.scanOther'))
  expect(asked).toEqual([])
  await one.getByRole('button', { name: text('staff.type') }).click()
  await expect(one.getByLabel(text('staff.code'))).toBeFocused()
  expect(await states(one)).toEqual(['ended'])
})

// Found by trying: the reader fails on each of them as long as nothing turns.
for (const hard of ['NSRY92', 'RG7TFS', '8G8P5B']) {
  test(`FR-RES-018 a phone that is held still reads ${hard} too`, async ({ browser }) => {
    const { one, scan } = await atCounter(browser, 'en', 'light')
    const sent = one.waitForRequest('**/pickup-lookup', { timeout: 8000 })
    await giveCamera(one)
    await putBefore(one, await toBuffer(hard, { margin: 2, width: 300 }))
    await scan.click()
    expect((await sent).postDataJSON()).toEqual({ code: hard })
  })
}

test('IF-HW-02 the camera goes off when nobody uses it', async ({ browser }) => {
  const { text, one, scan } = await atCounter(browser, 'en', 'light')
  const field = one.getByLabel(text('staff.code'))
  await giveCamera(one)
  await one.clock.install()

  await scan.click()
  await expect.poll(async () => states(one)).toEqual(['live'])
  await one.clock.runFor(61_000)
  await expect(field).toBeVisible()
  // Whoever types somewhere else by now goes on there.
  await expect(field).not.toBeFocused()
  expect(await states(one)).toEqual(['ended'])

  // Another tab or another app covers this page.
  await scan.click()
  await expect.poll(async () => states(one)).toEqual(['ended', 'live'])
  await one.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(field).toBeVisible()
  expect(await states(one)).toEqual(['ended', 'ended'])
})

test('IF-HW-02 leaving while the browser still asks for permission starts no camera', async ({
  browser,
}) => {
  const { text, one, scan } = await atCounter(browser, 'en', 'light')
  await giveCamera(one)
  await one.evaluate(() => {
    const give = navigator.mediaDevices.getUserMedia
    navigator.mediaDevices.getUserMedia = async () => {
      await new Promise((allow) => {
        addEventListener('allowed', allow, { once: true })
      })
      return give()
    }
  })
  await scan.click()
  await one.getByRole('button', { name: text('staff.type') }).click()
  await one.evaluate(() => dispatchEvent(new Event('allowed')))
  await expect.poll(async () => states(one)).toEqual(['ended'])
})

test('IF-HW-02 closing the pickup switches the camera off', async ({ browser }) => {
  const { text, one, scan } = await atCounter(browser, 'en', 'light')
  await giveCamera(one)
  await scan.click()
  await expect(one.getByRole('dialog').getByRole('status')).toHaveText(text('staff.scanHint'))
  await expect.poll(async () => states(one)).toEqual(['live'])
  await one
    .getByRole('dialog')
    .getByRole('button', { name: text('app.close') })
    .click()
  await expect.poll(async () => states(one)).toEqual(['ended'])
})

for (const [name, key] of [
  ['NotAllowedError', 'staff.scanRefused'],
  ['NotFoundError', 'staff.scanBroken'],
] as const) {
  test(`IF-HW-02 without the camera the code is typed: ${name}`, async ({ browser }) => {
    const { text, one, scan } = await atCounter(browser, 'en', 'light')
    await one.evaluate((reason) => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('no camera', reason)
      }
    }, name)
    await scan.click()
    await expect(one.getByRole('alert')).toHaveText(text(key))
    await shot(one, `en-scan-4-${name}`)
    await one.getByRole('button', { name: text('staff.type') }).click()
    await expect(one.getByLabel(text('staff.code'))).toBeVisible()
  })
}
