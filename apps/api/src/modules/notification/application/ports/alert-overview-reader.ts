/** Counts of all devices together. Nobody and no device by name. */
export interface AlertCounts {
  readonly arrived: number
  readonly failed: number
  readonly silent: number
  readonly brokenDevices: number
}

/** Whether alerts arrive, for administrators (FR-ADM-008, FR-NOT-011). It changes nothing. */
export abstract class AlertOverviewReader {
  /** With other keys than those of this server, the push service refuses every alert. */
  abstract lastDay(serverKey: string | null): Promise<AlertCounts>
}
