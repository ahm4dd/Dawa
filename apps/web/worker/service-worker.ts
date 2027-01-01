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

async function show({ kind }: Partial<AlertMessage>): Promise<void> {
  const language = await ownLanguage()
  const options = {
    lang: language,
    dir: language === 'en' ? 'ltr' : 'rtl',
    icon: '/icon-192.png',
    // The newest of a kind takes the place of the one before it.
    tag: kind ?? 'news',
    // And rings like the first one. Without this, a browser changes only the words.
    renotify: true,
  } as const
  // A browser demands that something is shown, also for a kind that only a newer worker knows.
  await (kind === 'test'
    ? self.registration.showNotification(pushTexts['push.test.title'][language], {
        ...options,
        body: pushTexts['push.test.text'][language],
      })
    : self.registration.showNotification('Dawa', {
        ...options,
        body: pushTexts['push.news'][language],
      }))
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

async function openDawa(): Promise<void> {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  await (windows[0] ? windows[0].focus() : self.clients.openWindow('/'))
}

// A new version has nothing to wait for, because no page depends on it.
self.addEventListener('install', () => void self.skipWaiting())
self.addEventListener('push', (event) => event.waitUntil(showAndConfirm(read(event))))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(openDawa())
})
