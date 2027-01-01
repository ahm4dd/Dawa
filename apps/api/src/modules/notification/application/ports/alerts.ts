import type { PushAddress } from './alert-devices.js'

/** An alert that may go out now. */
export interface ReadyAlert {
  readonly deviceId: string
  readonly to: PushAddress
  readonly expiresAt: Date
}

/** Alerts to single devices, and how each of them ended (FR-NOT-011). */
export abstract class Alerts {
  /** In the place of the test before it. */
  abstract addTest(deviceId: string, now: Date, expiresAt: Date): Promise<string>
  /**
   * Gives the alert a new receipt and hands it out. Undefined if there is nothing to send: it has
   * gone out already, its time is over, or the device is broken or gone.
   */
  abstract take(alertId: string, receiptHash: string): Promise<ReadyAlert | undefined>
  abstract markSent(alertId: string): Promise<void>
  /** It may be tried again. */
  abstract markFailed(alertId: string, failure: string): Promise<void>
  /** The device has shown it. Only once, and only as long as the alert is worth something. */
  abstract confirm(receiptHash: string): Promise<void>
}
