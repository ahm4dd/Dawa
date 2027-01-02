// The functions that run in the browser cannot use anything from outside.
/* oxlint-disable unicorn/consistent-function-scoping */
// The stand-in for a push service is shared with the API tests, which is the only import from there.
/* oxlint-disable import/no-relative-parent-imports */
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { PushService } from '../../api/src/__tests__/push-service'
import { Subscriber } from '../../api/src/__tests__/subscriber'
import {
  atRest,
  expectContrast,
  expectToFit,
  open,
  SCREENSHOTS,
  tab,
  test,
  textsIn,
} from './helpers'
import { PUSH_PORT } from './ports'

import type { Taken } from '../../api/src/__tests__/push-service'
import type { NewAlertDevice } from '@dawa/contracts'
import type { Language } from '@dawa/i18n'
import type { Browser, Page } from '@playwright/test'

// The small browser for tests has no notifications, so these tests use the whole one.
test.use({ channel: 'chromium' })

const ALERTS = '/pharmacy/1/settings/alerts'

let service: PushService
test.beforeAll(async () => {
  await mkdir(SCREENSHOTS, { recursive: true })
  service = await PushService.start(PUSH_PORT)
})
// All tests share one demo, and a person has at most ten devices.
test.afterEach(async ({ baseURL }) => {
  const devices = `${baseURL}/v1/alerts/devices`
  const headers = { 'x-demo-as': 'pharmacy:1' }
  const answer = await fetch(devices, { headers })
  const list = (await answer.json()) as { devices: { id: string }[] }
  for (const { id } of list.devices) {
    const removed = await fetch(`${devices}/${id}/remove`, {
      method: 'POST',
      headers: {
        ...headers,
        'content-type': 'application/json',
        'idempotency-key': randomUUID(),
      },
      body: '{}',
    })
    expect(removed.ok).toBe(true)
  }
})
test.afterAll(async () => service.stop())

/**
 * A browser without a screen cannot reach the push service of its maker. So its subscription is
 * ours, and everything else is real: our server, the encryption, the service worker, the receipt.
 */
function useOwnService(addresses: NewAlertDevice[]): void {
  const count = (): number => Number(localStorage.getItem('test.push.count'))
  const current = (): PushSubscription => {
    const device = addresses[count()]
    if (!device) throw new Error('The test has no more addresses')
    const { endpoint, p256dh, auth, serverKey } = device
    const bytes = atob(serverKey.replaceAll('-', '+').replaceAll('_', '/'))
    const key = Uint8Array.from(bytes, (letter) => letter.codePointAt(0) ?? 0)
    return {
      endpoint,
      options: { applicationServerKey: key.buffer },
      toJSON: () => ({ endpoint, keys: { p256dh, auth } }),
      // Like a real browser: the next address is another one, and only after this.
      unsubscribe: async () => {
        localStorage.removeItem('test.push')
        localStorage.setItem('test.push.count', String(count() + 1))
        return true
      },
    } as unknown as PushSubscription
  }
  PushManager.prototype.subscribe = async () => {
    localStorage.setItem('test.push', 'yes')
    return current()
  }
  PushManager.prototype.getSubscription = async () =>
    localStorage.getItem('test.push') ? current() : null
}

async function openWithPhone(
  browser: Browser,
  language: Language,
  baseURL = '',
): Promise<{ page: Page; phone: Subscriber; next: Subscriber }> {
  const [phone, next] = [new Subscriber(service), new Subscriber(service)]
  const answer = await fetch(`${baseURL}/v1/alerts/devices`, {
    headers: { 'x-demo-as': 'pharmacy:1' },
  })
  const { serverKey } = (await answer.json()) as { serverKey: string }
  const page = await open(browser, '/pharmacy/1/settings', language, {
    viewport: { width: 360, height: 740 },
    permissions: ['notifications'],
  })
  await page
    .context()
    .addInitScript(useOwnService, [phone.details(serverKey), next.details(serverKey)])
  await page.reload()
  return { page, phone, next }
}

/**
 * What the push service of the browser maker does when it has an alert for this browser. Ends when
 * the alert is there: whoever reads the list at the same moment can make Chromium forget it.
 */
async function deliver(page: Page, data: unknown): Promise<void> {
  const context = page.context()
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  await worker.evaluate(() => {
    const scope = globalThis as unknown as {
      registration: ServiceWorkerRegistration
      isShown: Promise<void>
    }
    const { registration } = scope
    scope.isShown = new Promise((resolve) => {
      registration.showNotification = async (...words) => {
        // Only this once. Below it is the one of the browser.
        Reflect.deleteProperty(registration, 'showNotification')
        await registration.showNotification(...words)
        resolve()
      }
    })
  })
  const browser = await context.newCDPSession(page)
  const registration = new Promise<string>((resolve) => {
    browser.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const [first] = registrations
      if (first) resolve(first.registrationId)
    })
  })
  await browser.send('ServiceWorker.enable')
  await browser.send('ServiceWorker.deliverPushMessage', {
    origin: new URL(page.url()).origin,
    registrationId: await registration,
    data: JSON.stringify(data),
  })
  await worker.evaluate(async () => (globalThis as unknown as { isShown: Promise<void> }).isShown)
}

/** What the server has sent to this browser. */
async function alertFor({ path }: Subscriber, count = 1): Promise<Taken> {
  await expect.poll(() => service.at(path).length).toBe(count)
  return service.at(path)[count - 1] as Taken
}

/** Some patient asks for a medicine, without a page. */
async function askAsPatient(baseURL = ''): Promise<void> {
  const headers = {
    'x-demo-as': `patient:${randomUUID()}`,
    'content-type': 'application/json',
    'idempotency-key': randomUUID(),
  }
  const found = await fetch(`${baseURL}/v1/medicines?text=insulin%20glargine`, { headers })
  const { medicines } = (await found.json()) as { medicines: { id: string }[] }
  const lines = [{ medicineId: medicines[0]?.id, packs: 1 }]
  const body = JSON.stringify({ lines })
  const asked = await fetch(`${baseURL}/v1/requests`, { method: 'POST', headers, body })
  expect(asked.status).toBe(201)
}

/** A tap on this alert. No test can touch a real one: it belongs to the phone. */
async function tap(page: Page, title: string): Promise<void> {
  const [worker] = page.context().serviceWorkers()
  await worker?.evaluate(async (wanted) => {
    // The types of a page do not know what a worker has.
    const { registration, NotificationEvent: Tap } = globalThis as unknown as {
      registration: ServiceWorkerRegistration
      NotificationEvent: new (type: string, init: { notification: Notification }) => Event
    }
    const all = await registration.getNotifications()
    const notification = all.find((each) => each.title === wanted)
    if (!notification) throw new Error('There is no alert')
    dispatchEvent(new Tap('notificationclick', { notification }))
  }, title)
}

const shown = async (page: Page): Promise<Record<string, string>[]> =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const all = await registration.getNotifications()
    return all.map(({ title, body, lang, dir }) => ({ title, body, lang, dir }))
  })

for (const language of languages) {
  const text = textsIn(language)
  test(`FR-NOT-014 a pharmacist switches on alerts and sees one arrive [${language}]`, async ({
    browser,
    baseURL,
  }) => {
    const { page, phone } = await openWithPhone(browser, language, baseURL)
    await page.getByRole('link', { name: text('push.title') }).click()
    await expect(page.getByText(text('push.off'))).toBeVisible()
    await expectToFit(page)
    await atRest(page)
    await page.screenshot({ path: `${SCREENSHOTS}/push-off-${language}.png` })
    await page.getByRole('button', { name: text('push.switchOn') }).click()
    await expect(page.getByText(text('push.waiting'))).toBeVisible()

    await deliver(page, phone.read(await alertFor(phone)))
    await expect(page.getByText(text('push.arrived'))).toBeVisible()
    expect(await shown(page)).toEqual([
      {
        title: text('push.test.title'),
        body: text('push.test.text'),
        lang: language,
        dir: language === 'en' ? 'ltr' : 'rtl',
      },
    ])
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await expectContrast(page)
      await expectToFit(page)
      await page.screenshot({
        path: `${SCREENSHOTS}/push-on-${language}-${colorScheme}.png`,
        fullPage: true,
      })
    }

    // The browser finds itself again after a reload, and can be taken away.
    await page.reload()
    await expect(page.getByText(text('push.arrived'))).toBeVisible()
    await page.getByRole('button', { name: text('push.remove') }).click()
    const question = page.getByRole('dialog')
    await expect(question).toContainText(text('push.removeText'))
    await question.getByRole('button', { name: text('push.remove') }).click()
    await expect(page.getByText(text('push.off'))).toBeVisible()
  })
}

test('FR-NOT-013 a device that the push service does not know any more gets a new address', async ({
  browser,
  baseURL,
}) => {
  const text = textsIn('en')
  const { page, phone, next } = await openWithPhone(browser, 'en', baseURL)
  service.answers.set(phone.path, 410)
  await page.goto(ALERTS)
  await page.getByRole('button', { name: text('push.switchOn') }).click()
  await expect(page.getByText(text('push.broken'))).toBeVisible()
  await page.getByRole('button', { name: text('push.switchOn') }).click()
  await expect(page.getByText(text('push.waiting'))).toBeVisible()
  await deliver(page, next.read(await alertFor(next)))
  await expect(page.getByText(text('push.arrived'))).toBeVisible()
  // The one that is broken has not stayed in the list.
  const remove = page.getByRole('button', { name: text('push.remove') })
  expect(await remove.count()).toBe(1)
})

for (const language of languages) {
  const text = textsIn(language)
  test(`FR-NOT-001 a request reaches a phone, and a tap opens the right page [${language}]`, async ({
    browser,
    baseURL,
  }) => {
    const { page, phone } = await openWithPhone(browser, language, baseURL)
    await page.goto(ALERTS)
    await page.getByRole('button', { name: text('push.switchOn') }).click()
    await deliver(page, phone.read(await alertFor(phone)))
    await expect(page.getByText(text('push.arrived'))).toBeVisible()

    await askAsPatient(baseURL)
    const words = { lang: language, dir: language === 'en' ? 'ltr' : 'rtl' }
    const body = text('pharmacy.name', { number: 1 })
    const alert = phone.read(await alertFor(phone, 2))
    expect(alert).toMatchObject({ kind: 'request', pharmacy: 1 })
    await deliver(page, alert)
    await expect
      .poll(async () => shown(page))
      .toContainEqual({ ...words, title: text('news.request'), body })
    await tap(page, text('news.request'))
    await expect(page).toHaveURL(/\/pharmacy\/1\/requests$/u)

    // Two reservations are one alert, and the newest is on top.
    for (const token of ['one', 'two']) {
      await deliver(page, { kind: 'reservation', pharmacy: 1, token })
    }
    await expect
      .poll(async () => (await shown(page)).filter((each) => each.title === text('news.reserved')))
      .toEqual([{ ...words, title: text('news.reserved'), body }])
    await page.evaluate(() => Object.assign(globalThis, { isSamePage: true }))
    await tap(page, text('news.reserved'))
    await expect(page).toHaveURL(/\/pharmacy\/1\/reserved$/u)

    // Back to a page on which this window was before, without loading anything.
    await deliver(page, { kind: 'request', pharmacy: 1, token: 'three' })
    await expect.poll(async () => JSON.stringify(await shown(page))).toContain(text('news.request'))
    await tap(page, text('news.request'))
    await expect(page).toHaveURL(/\/pharmacy\/1\/requests$/u)
    await tab(page, text('staff.reservations')).click()
    await deliver(page, { kind: 'request', pharmacy: 1, token: 'four' })
    await expect.poll(async () => JSON.stringify(await shown(page))).toContain(text('news.request'))
    await tap(page, text('news.request'))
    await expect(page).toHaveURL(/\/pharmacy\/1\/requests$/u)
    expect(await page.evaluate(() => 'isSamePage' in globalThis)).toBe(true)
  })
}

for (const language of languages) {
  const text = textsIn(language)
  test(`FR-PHA-037 a pharmacy that no alert reaches is told so [${language}]`, async ({
    browser,
    baseURL,
  }) => {
    const { page, phone } = await openWithPhone(browser, language, baseURL)
    const shoot = async (name: string): Promise<void> => {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        await atRest(page)
        await expectContrast(page)
        await expectToFit(page)
        const path = `${SCREENSHOTS}/unreached-${name}-${language}-${colorScheme}.png`
        await page.screenshot({ path, fullPage: true })
      }
    }
    const requests = tab(page, text('staff.requests'))
    const isAnswered = async () =>
      page.waitForResponse((each) => /\/pharmacies\/[^/]+\/alerts$/u.test(each.url()))
    await requests.click()
    await expect(page.getByText(text('staff.noDevices'))).toBeVisible()
    await shoot('none')

    // The warning leads to where somebody can do something about it.
    await page.getByRole('link', { name: text('staff.noDevices') }).click()
    await page.getByRole('button', { name: text('push.switchOn') }).click()
    await deliver(page, phone.read(await alertFor(phone)))
    await expect(page.getByText(text('push.arrived'))).toBeVisible()
    await expect(page.getByText(text('push.quiet'))).toHaveCount(0)
    const answered = isAnswered()
    await requests.click()
    expect(await (await answered).json()).toEqual({ reach: 'works' })
    await expect(page.getByText(text('staff.noDevices'))).toHaveCount(0)

    await page.route('**/v1/pharmacies/*/alerts', async (route) =>
      route.fulfill({ json: { reach: 'silent' } }),
    )
    await page.reload()
    await expect(page.getByText(text('staff.silent'))).toBeVisible()
    await shoot('silent')
  })

  test(`FR-NOT-015 the daily check makes no noise [${language}]`, async ({ browser, baseURL }) => {
    const { page, phone } = await openWithPhone(browser, language, baseURL)
    await page.goto(ALERTS)
    await page.getByRole('button', { name: text('push.switchOn') }).click()
    await alertFor(phone)
    await deliver(page, { kind: 'check', pharmacy: 1, token: 'one' })
    const found = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      const [first] = await registration.getNotifications({ tag: 'check-1' })
      const { title, body, silent } = first ?? {}
      return { title, body, silent, renotify: first && Reflect.get(first, 'renotify') }
    })
    expect(found).toEqual({
      title: text('push.test.title'),
      body: text('push.check.text', { number: 1 }),
      silent: true,
      renotify: false,
    })
  })
}

test('an alert cannot lead anywhere else', async ({ browser, baseURL }) => {
  const { page, phone } = await openWithPhone(browser, 'en', baseURL)
  const text = textsIn('en')
  await page.goto(ALERTS)
  await page.getByRole('button', { name: text('push.switchOn') }).click()
  await alertFor(phone)
  await deliver(page, { kind: 'request', pharmacy: '1/../../admin' })
  await expect
    .poll(async () => shown(page))
    .toEqual([{ title: 'Dawa', body: text('push.news'), lang: 'en', dir: 'ltr' }])
})

test('a second alert of the same kind rings again', async ({ browser, baseURL }) => {
  const text = textsIn('en')
  const { page, phone } = await openWithPhone(browser, 'en', baseURL)
  await page.goto(ALERTS)
  await page.getByRole('button', { name: text('push.switchOn') }).click()
  await deliver(page, phone.read(await alertFor(phone)))
  await expect(page.getByText(text('push.arrived'))).toBeVisible()
  const rings = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const all = await registration.getNotifications()
    return all.map((each) => [each.tag, Reflect.get(each, 'renotify')])
  })
  expect(rings).toEqual([['test', true]])
})

test('FR-NOT-003 the service worker shows something for an alert that it does not know', async ({
  browser,
  baseURL,
}) => {
  const text = textsIn('en')
  const { page, phone } = await openWithPhone(browser, 'en', baseURL)
  await page.goto(ALERTS)
  await page.getByRole('button', { name: text('push.switchOn') }).click()
  await alertFor(phone)
  await deliver(page, { kind: 'from-the-future' })
  await expect
    .poll(async () => shown(page))
    .toEqual([{ title: 'Dawa', body: text('push.news'), lang: 'en', dir: 'ltr' }])
})

test('a browser that blocks alerts says how to allow them', async ({ browser }) => {
  const page = await open(browser, ALERTS, 'en', { permissions: [] })
  await expect(page.getByText(textsIn('en')('push.blocked'))).toBeVisible()
  await expect(page.getByRole('button', { name: textsIn('en')('push.switchOn') })).toHaveCount(0)
})

test('OE-01 an iPhone is told to install Dawa first', async ({ browser }) => {
  const page = await open(browser, '/pharmacy/1/settings', 'en', {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) Version/18.2 Safari/604.1',
  })
  await page.context().addInitScript(() => {
    Reflect.deleteProperty(globalThis, 'PushManager')
  })
  await page.goto(ALERTS)
  await expect(page.getByText(textsIn('en')('push.apple'))).toBeVisible()
  await expect(page.getByRole('button', { name: textsIn('en')('install.title') })).toBeVisible()
})
