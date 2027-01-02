import type { PushAddress } from './alert-devices.js'

/** Something at a pharmacy that its staff are told about. */
export type Work =
  | { readonly kind: 'request'; readonly requestId: string; readonly pharmacyId: string }
  | { readonly kind: 'reservation'; readonly reservationId: string; readonly pharmacyId: string }
  | { readonly kind: 'recall'; readonly recallId: string; readonly pharmacyId: string }
  /** Do its devices get alerts at all? */
  | { readonly kind: 'check'; readonly dueAt: Date; readonly pharmacyId: string }

/** An alert that may go out now, if it is still needed. */
export interface ReadyAlert {
  readonly deviceId: string
  /** Whose device it is at this moment. */
  readonly accountId: string
  readonly about: Work | { readonly kind: 'test' }
  readonly to: PushAddress
  readonly expiresAt: Date
}

/** Nobody has to hear of it any more. That is no fault, unlike every other reason. */
export const NOT_NEEDED = 'not needed'

/** Alerts to single devices, and how each of them ended (FR-NOT-011). */
export abstract class Alerts {
  /** In the place of the test before it. */
  abstract addTest(deviceId: string, now: Date, expiresAt: Date): Promise<string>
  /**
   * One for each working device of these people. Returns only the new ones: a device that has this
   * alert already, in this round, does not get it again. A device that was
   * added after a check was due has had its test, so that check does not go there.
   */
  abstract add(
    work: Work,
    accountIds: readonly string[],
    when: { readonly now: Date; readonly expiresAt: Date; readonly round: number },
  ): Promise<string[]>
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
