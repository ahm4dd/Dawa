export interface Receipt {
  /** Travels to the device and back. Stored nowhere. */
  readonly token: string
  readonly hash: string
}

/** How a device proves that it has shown an alert. */
export abstract class Receipts {
  abstract create(): Receipt
  abstract hashOf(token: string): string
}
