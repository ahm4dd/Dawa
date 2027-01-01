// The functions that run in the browser cannot use anything from outside.
/* oxlint-disable unicorn/consistent-function-scoping */
// The stand-in for a push service is shared with the API tests, which is the only import from there.
/* oxlint-disable import/no-relative-parent-imports */
import { mkdir } from 'node:fs/promises'

import { languages } from '@dawa/i18n'
import { expect } from '@playwright/test'

import { PushService } from '../../api/src/__tests__/push-service'
import { Subscriber } from '../../api/src/__tests__/subscriber'
import { atRest, expectContrast, expectToFit, open, SCREENSHOTS, test, textsIn } from './helpers'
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

/** What the push service of the browser maker does when it has an alert for this browser. */
async function deliver(page: Page, data: unknown): Promise<void> {
  const browser = await page.context().newCDPSession(page)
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
}

/** What the server has sent to this browser. */
async function alertFor({ path }: Subscriber): Promise<Taken> {
  await expect.poll(() => service.at(path).length).toBe(1)
  return service.at(path)[0] as Taken
}

const shown = async (page: Page): Promise<unknown[]> =>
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
  await remove.click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: text('push.remove') })
    .click()
  await expect(page.getByText(text('push.off'))).toBeVisible()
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
  await page.getByRole('button', { name: text('push.remove') }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: text('push.remove') })
    .click()
  await expect(page.getByText(text('push.off'))).toBeVisible()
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
  await page.getByRole('button', { name: text('push.remove') }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: text('push.remove') })
    .click()
  await expect(page.getByText(text('push.off'))).toBeVisible()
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
