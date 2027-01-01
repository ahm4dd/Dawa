import { ApiError } from '@/lib/api'
import { installNow, isApplePhone } from '@/lib/install'

import type { NewAlertDevice } from '@dawa/contracts'

const WORKER = '/service-worker.js'

/** What this browser can do, before Dawa asks it for anything. */
export type PushAbility = 'possible' | 'blocked' | 'install-first' | 'unsupported'

export function pushAbility(): PushAbility {
  if ('serviceWorker' in navigator && 'PushManager' in globalThis && 'Notification' in globalThis) {
    return Notification.permission === 'denied' ? 'blocked' : 'possible'
  }
  // An iPhone has all this only in an app on the Home Screen (OE-01).
  return isApplePhone(navigator) && installNow() !== 'installed' ? 'install-first' : 'unsupported'
}

async function ownSubscription(): Promise<PushSubscription | null> {
  if (pushAbility() !== 'possible' || Notification.permission !== 'granted') return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

/** The same as `mark` of the server: this browser finds itself in the list. Null if it has none. */
export async function ownMark(): Promise<string | null> {
  const subscription = await ownSubscription()
  if (!subscription) return null
  const address = new TextEncoder().encode(subscription.endpoint)
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', address))
  // `toHex()` is younger than some phones in a pharmacy.
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** With which key of a server the browser is subscribed, in the letters of base64url. */
function keyOf({ options }: PushSubscription): string {
  const bytes = new Uint8Array(options.applicationServerKey ?? new ArrayBuffer(0))
  const text = btoa(String.fromCodePoint(...bytes))
  return text.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/**
 * Asks the person and the browser. Call it right after a tap, or an iPhone does not ask. `isBroken`:
 * the address that the browser has now is of no use, and it would give us the same one again.
 */
export async function subscribeToPush(
  serverKey: string,
  isBroken: boolean,
): Promise<NewAlertDevice> {
  const permission = await Notification.requestPermission()
  if (permission === 'denied') throw new ApiError('alerts-blocked')
  // The question was closed without an answer. It can be asked again.
  if (permission !== 'granted') throw new ApiError('alerts-failed')
  try {
    await navigator.serviceWorker.register(WORKER)
    const { pushManager } = await navigator.serviceWorker.ready
    const old = await pushManager.getSubscription()
    // A browser keeps to one server key. The one of an earlier server is of no use.
    if (old && (isBroken || keyOf(old) !== serverKey)) await old.unsubscribe()
    const subscription = await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: serverKey,
    })
    const { endpoint = '', keys = {} } = subscription.toJSON()
    return { endpoint, p256dh: keys['p256dh'] ?? '', auth: keys['auth'] ?? '', serverKey }
  } catch (error) {
    throw new ApiError('alerts-failed', {}, { cause: error })
  }
}

export async function endPush(): Promise<void> {
  const subscription = await ownSubscription()
  await subscription?.unsubscribe()
}
