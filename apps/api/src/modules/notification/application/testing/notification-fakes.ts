import { DeliverAlertHandler } from '@/modules/notification/application/commands/deliver-alert.handler.js'

import type { AlertDevices } from '@/modules/notification/application/ports/alert-devices.js'
import type { Alerts } from '@/modules/notification/application/ports/alerts.js'
import type { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import type { Receipts } from '@/modules/notification/application/ports/receipts.js'

interface DeliveryOptions {
  readonly isReady?: boolean
  readonly now?: string
  /** Instead of taking the alert. */
  readonly send?: PushGateway['send']
}

const ready = {
  deviceId: 'phone',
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
}: DeliveryOptions): { readonly handler: DeliverAlertHandler; readonly steps: string[] } {
  const steps: string[] = []
  let receipts = 0
  const alerts: Alerts = {
    addTest: notHere,
    confirm: notHere,
    take: async (_id, hash) => {
      steps.push(`take ${hash}`)
      return isReady ? ready : undefined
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
      (async (_to, { kind, token }, seconds) => {
        steps.push(`send ${kind} ${token} for ${seconds} s`)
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
    { now: async () => new Date(now) },
    { run: async (work) => work() },
  )
  return { handler, steps }
}
