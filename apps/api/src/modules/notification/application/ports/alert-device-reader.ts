export interface AlertDeviceView {
  readonly id: string
  readonly mark: string
  readonly device: string | null
  readonly createdAt: Date
  readonly lastConfirmedAt: Date | null
  readonly isBroken: boolean
  readonly test: 'waiting' | 'arrived' | 'failed' | 'silent' | null
}

export abstract class AlertDeviceReader {
  /** The newest first. */
  abstract list(accountId: string): Promise<AlertDeviceView[]>
}
