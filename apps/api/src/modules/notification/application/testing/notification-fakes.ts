import { AlertNeed } from '@/modules/notification/application/commands/alert-need.js'
import { DeliverAlertHandler } from '@/modules/notification/application/commands/deliver-alert.handler.js'

import type { RequestAlerts } from '@/modules/discovery/index.js'
import type { AlertDevices } from '@/modules/notification/application/ports/alert-devices.js'
import type { Alerts, ReadyAlert, Work } from '@/modules/notification/application/ports/alerts.js'
import type {
  PushGateway,
  PushMessage,
} from '@/modules/notification/application/ports/push-gateway.js'
import type { Receipts } from '@/modules/notification/application/ports/receipts.js'
import type { PharmacyAlerts } from '@/modules/pharmacy/index.js'
import type { ReservationAlerts } from '@/modules/reservation/index.js'

interface DeliveryOptions {
  readonly isReady?: boolean
  readonly now?: string
  /** Instead of taking the alert. */
  readonly send?: PushGateway['send']
  readonly about?: Work
  readonly facts?: Facts
}

/** How things are at the pharmacy. */
export interface Facts {
  /** Until when somebody can do something about the request or reservation. */
  readonly until?: Date | undefined
  readonly takesRequests?: boolean
  readonly staff?: readonly string[]
}

/** With a request and a reservation that wait, at pharmacy 3, where `member` works. */
export const fakeNeed = (facts: Facts = {}): AlertNeed => {
  const { until, takesRequests, staff } = {
    until: new Date('2027-01-09T12:02:00.000Z'),
    takesRequests: true,
    staff: ['member'],
    ...facts,
  }
  const pharmacies: Partial<PharmacyAlerts> = {
    takesRequests: async () => takesRequests,
    numberFor: async (accountId) => (staff.includes(accountId) ? 3 : undefined),
  }
  const waits = { waitsUntil: async () => until }
  return new AlertNeed(
    pharmacies as PharmacyAlerts,
    waits as unknown as RequestAlerts,
    waits as unknown as ReservationAlerts,
  )
}

const inWords = (message: PushMessage): string =>
  message.kind === 'test' ? 'test' : `${message.kind} at ${message.pharmacy}`

const ready: ReadyAlert = {
  deviceId: 'phone',
  accountId: 'member',
  about: { kind: 'test' },
  to: { endpoint: 'https://push.example/1', p256dh: 'key', auth: 'auth' },
  expiresAt: new Date('2027-01-09T12:02:00.000Z'),
}

const notHere = async (): Promise<never> => {
  throw new Error('This is not part of sending an alert')
}

/** The handler that sends an alert, and every step it takes outside of itself. */
export function fakeDelivery({
  isReady = true,
  now = '2027-01-09T12:00:00.000Z',
  send,
  about,
  facts = {},
}: DeliveryOptions): { readonly handler: DeliverAlertHandler; readonly steps: string[] } {
  const steps: string[] = []
  let receipts = 0
  const alerts: Alerts = {
    addTest: notHere,
    add: notHere,
    confirm: notHere,
    take: async (_id, hash) => {
      steps.push(`take ${hash}`)
      return isReady ? { ...ready, ...(about && { about }) } : undefined
    },
    markSent: async () => void steps.push('sent'),
    markFailed: async (_id, failure) => void steps.push(`failed ${failure}`),
  }
  const devices: AlertDevices = {
    countOthers: notHere,
    save: notHere,
    isOwn: notHere,
    remove: notHere,
    markBroken: async (id) => void steps.push(`broken ${id}`),
  }
  const push: PushGateway = {
    serverKey: 'server',
    knows: () => true,
    send:
      send ??
      (async (_to, message, seconds) => {
        steps.push(`send ${inWords(message)} ${message.token} for ${seconds} s`)
        return 'taken'
      }),
  }
  const tokens: Receipts = {
    create: () => {
      receipts += 1
      return { token: `token-${receipts}`, hash: `hash-${receipts}` }
    },
    hashOf: (token) => token.replace('token', 'hash'),
  }
  const handler = new DeliverAlertHandler(
    alerts,
    devices,
    push,
    tokens,
    fakeNeed(facts),
    { now: async () => new Date(now) },
    { run: async (work) => work() },
  )
  return { handler, steps }
}
