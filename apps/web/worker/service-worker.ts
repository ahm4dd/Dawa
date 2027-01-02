/// <reference lib="webworker" />
import { pushTexts } from '@dawa/i18n/push'

import type { AlertMessage } from '@dawa/contracts'

/**
 * Runs without a page, also on a locked phone. It shows an alert and then tells the server that it
 * has shown it (FR-NOT-015). It keeps no pages and no answers of the server.
 */
declare const self: ServiceWorkerGlobalScope

const RECEIPTS = '/v1/alerts/receipts'
/** The phone may have only just woken up. */
const WAITS_MS = [0, 2000, 8000]

type Language = keyof (typeof pushTexts)['push.news']
const isLanguage = (value: string | undefined): value is Language =>
  value !== undefined && value in pushTexts['push.news']

/** What the page has written down. A worker cannot read the settings of a page. */
async function ownLanguage(): Promise<Language> {
  try {
    const language = await (await caches.match('/language'))?.text()
    return isLanguage(language) ? language : 'ckb'
  } catch {
    return 'ckb'
  }
}

function read(event: PushEvent): Partial<AlertMessage> {
  try {
    return (event.data?.json() ?? {}) as Partial<AlertMessage>
  } catch {
    return {}
  }
}

interface Shown {
  readonly title: string
  readonly body: string
  /** The newest with the same tag takes the place of the one before it. */
  readonly tag: string
  /** Where a tap leads. */
  readonly page: string
}

const isNumber = (value: unknown): value is number => Number.isSafeInteger(value)

/** What an alert says, and where it leads. Only what is made here: an address never comes from it. */
function toShow(message: Partial<AlertMessage>, language: Language): Shown {
  if (message.kind === 'test') {
    return {
      title: pushTexts['push.test.title'][language],
      body: pushTexts['push.test.text'][language],
      tag: 'test',
      page: '/',
    }
  }
  if (
    (message.kind === 'request' || message.kind === 'reservation') &&
    isNumber(message.pharmacy)
  ) {
    const { kind, pharmacy } = message
    const isRequest = kind === 'request'
    return {
      title: pushTexts[isRequest ? 'news.request' : 'news.reserved'][language],
      body: pushTexts['pharmacy.name'][language].replace('{number}', String(pharmacy)),
      // Two reservations at one pharmacy are one alert, because one page shows both.
      tag: `${kind}-${pharmacy}`,
      page: `/pharmacy/${pharmacy}/${isRequest ? 'requests' : 'reserved'}`,
    }
  }
  if (message.kind === 'check' && isNumber(message.pharmacy)) {
    const { pharmacy } = message
    return {
      title: pushTexts['push.test.title'][language],
      body: pushTexts['push.check.text'][language].replace('{number}', String(pharmacy)),
      tag: `check-${pharmacy}`,
      page: `/pharmacy/${pharmacy}/requests`,
    }
  }
  if (message.kind === 'recall' && isNumber(message.pharmacy)) {
    const { pharmacy } = message
    return {
      title: pushTexts['push.recall'][language],
      body: pushTexts['pharmacy.name'][language].replace('{number}', String(pharmacy)),
      tag: `recall-${pharmacy}`,
      page: `/pharmacy/${pharmacy}/reserved`,
    }
  }
  // A browser demands that something is shown, also for a kind that only a newer worker knows.
  return { title: 'Dawa', body: pushTexts['push.news'][language], tag: 'news', page: '/' }
}

async function show(message: Partial<AlertMessage>): Promise<void> {
  const language = await ownLanguage()
  const { title, body, tag, page } = toShow(message, language)
  await self.registration.showNotification(title, {
    body,
    data: { page },
    lang: language,
    dir: language === 'en' ? 'ltr' : 'rtl',
    icon: '/icon-192.png',
    tag,
    // It rings like the first one. Without this, a browser changes only the words.
    renotify: message.kind !== 'check',
    // A check only has to arrive. It must not sound like work, and some have a day off.
    silent: message.kind === 'check',
    // On a computer it stays until somebody has seen it: a reservation has only a few minutes, and a
    // recalled medicine must not be handed over.
    requireInteraction: message.kind === 'reservation' || message.kind === 'recall',
  } as NotificationOptions)
}

async function sendReceipt(token: string): Promise<void> {
  for (const wait of WAITS_MS) {
    await new Promise((resolve) => {
      setTimeout(resolve, wait)
    })
    const response = await fetch(RECEIPTS, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
    }).catch(() => null)
    // Whatever it says, it would say the same again, unless it has a problem itself.
    if (response && response.status < 500) return
  }
}

async function showAndConfirm(message: Partial<AlertMessage>): Promise<void> {
  // If the browser refuses to show it, there is no receipt: nobody has seen anything.
  await show(message)
  if (message.token) await sendReceipt(message.token)
}

/** A page that runs answers at once. One that sleeps or is an old version never does. */
const ANSWERS_WITHIN_MS = 500

/** Whether the pages of a pharmacy are open in this window. Only they listen for taps. */
const isPharmacy = async (window: WindowClient): Promise<boolean> =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.addEventListener('message', () => resolve(true))
    port1.start()
    setTimeout(() => resolve(false), ANSWERS_WITHIN_MS)
    window.postMessage({ ask: 'pharmacy' }, [port2])
  })

/**
 * Asks an open window to go to the page. It is not loaded again, so nothing half-written is lost. Its
 * address does not help here: some browsers only tell the one with which it was loaded.
 */
async function openPage(page: string): Promise<void> {
  const windows = await self.clients.matchAll({ type: 'window' })
  const listen = await Promise.all(windows.map(async (window) => isPharmacy(window)))
  // The first is the one that was used last.
  const open = windows.find((_, index) => listen[index])
  if (!open) return void (await self.clients.openWindow(page))
  open.postMessage({ page }, [])
  // If the browser refuses this, the window still shows the right page.
  await open.focus().catch(() => null)
}

// A new version has nothing to wait for, because no page depends on it.
self.addEventListener('install', () => void self.skipWaiting())
// And it looks after the pages that are open already. Otherwise a tap would open a second window.
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('push', (event) => event.waitUntil(showAndConfirm(read(event))))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { page } = (event.notification.data ?? {}) as { readonly page?: string }
  event.waitUntil(openPage(page ?? '/'))
})
