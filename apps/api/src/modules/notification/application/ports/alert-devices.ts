/** Where a browser takes alerts, and its keys (RFC 8291). */
export interface PushAddress {
  readonly endpoint: string
  readonly p256dh: string
  readonly auth: string
}

export interface NewDevice extends PushAddress {
  readonly accountId: string
  readonly serverKey: string
  readonly device: string | null
}

/** The devices of people that get alerts. */
export abstract class AlertDevices {
  /** How many the person has, not counting this browser. */
  abstract countOthers(accountId: string, endpoint: string): Promise<number>
  /**
   * Adds the browser, or takes its new keys. If somebody else used it before, it is not theirs any
   * more: only one person can be signed in there.
   */
  abstract save(device: NewDevice): Promise<string>
  abstract isOwn(accountId: string, deviceId: string): Promise<boolean>
  /** False if the person has no such device. */
  abstract remove(accountId: string, deviceId: string): Promise<boolean>
  /** The push service does not know the browser any more. */
  abstract markBroken(deviceId: string): Promise<void>
}
