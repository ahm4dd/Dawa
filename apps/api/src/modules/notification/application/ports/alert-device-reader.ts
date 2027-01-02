export interface AlertDeviceView {
  readonly id: string
  readonly mark: string
  readonly device: string | null
  readonly createdAt: Date
  readonly lastConfirmedAt: Date | null
  readonly isBroken: boolean
  /** It has confirmed an alert within the last hours. */
  readonly isProven: boolean
  /** `failed` only while it is tried again. After its time it is `silent`, whatever went wrong. */
  readonly test: 'waiting' | 'arrived' | 'failed' | 'silent' | null
}

export abstract class AlertDeviceReader {
  /** The newest first. Those of another server key count as broken. */
  abstract list(
    accountId: string,
    serverKey: string | null,
    hours: number,
  ): Promise<AlertDeviceView[]>
}
