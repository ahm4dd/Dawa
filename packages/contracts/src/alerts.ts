import { z } from './zod.ts'

/** What a browser gives us, in the letters of base64url. */
const publicKey = z.string().regex(/^[\w-]{87}$/u)
const secret = z.string().regex(/^[\w-]{22}$/u)

/** A browser that wants alerts: its address at a push service, and its keys (RFC 8291). */
export const newAlertDevice = z.strictObject({
  endpoint: z.url().max(1000),
  p256dh: publicKey,
  auth: secret,
  /** Ours, with which the browser was subscribed. */
  serverKey: publicKey,
})
export type NewAlertDevice = z.infer<typeof newAlertDevice>

export const alertTest = z.enum(['waiting', 'arrived', 'failed', 'silent'])
export type AlertTest = z.infer<typeof alertTest>

export const alertDevice = z.strictObject({
  id: z.uuid(),
  /** The SHA-256 of its address, so that a browser finds itself. The address itself stays here. */
  mark: z.string(),
  /** Browser and system. Null if nobody knows. */
  device: z.string().nullable(),
  addedAt: z.iso.datetime(),
  /** When an alert was last seen to arrive. */
  lastArrivedAt: z.iso.datetime().nullable(),
  /** False if it has to be switched on again: nothing reaches this browser any more. */
  works: z.boolean(),
  /** It has shown an alert within `P-61` hours (FR-NOT-015). */
  isProven: z.boolean(),
  /** How the newest test ended. Null without one. */
  test: alertTest.nullable(),
})
export type AlertDevice = z.infer<typeof alertDevice>

export const alertDevices = z.strictObject({
  /** Null if this server sends no alerts. */
  serverKey: z.string().nullable(),
  devices: z.array(alertDevice),
})
export type AlertDevices = z.infer<typeof alertDevices>

/** What a device sends back by itself, once it has shown an alert (FR-NOT-015). */
export const alertReceipt = z.strictObject({ token: z.string().regex(/^[\w-]{43}$/u) })
export type AlertReceipt = z.infer<typeof alertReceipt>

/**
 * `silent`: this pharmacy has devices, and none of them gets alerts (FR-PHA-037). `none`: nobody there
 * has a device. `unknown`: it is closed, or it has just opened.
 */
export const pharmacyAlerts = z.strictObject({
  reach: z.enum(['works', 'silent', 'none', 'unknown']),
})
export type PharmacyAlertState = z.infer<typeof pharmacyAlerts>

/** What travels to the device, encrypted. Never a medicine, and nothing about a patient (INV-20). */
export type AlertMessage = { readonly token: string } & (
  | { readonly kind: 'test' }
  /** With the number of the pharmacy, because a person can work at two. */
  | { readonly kind: 'request' | 'reservation' | 'recall' | 'check'; readonly pharmacy: number }
)
