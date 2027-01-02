/** Whether alerts get through, as far as the devices themselves have said so. */
export abstract class AlertReachReader {
  /**
   * Of these people, those with a device, and whether one of them works. That means that it has
   * confirmed an alert within these hours: that a push service took one proves nothing (FR-NOT-015).
   */
  abstract listOwners(
    accountIds: readonly string[],
    serverKey: string,
    hours: number,
  ): Promise<ReadonlyMap<string, boolean>>
  /** When the newest check of each pharmacy was written. Without a device there was none. */
  abstract listChecks(pharmacyIds: readonly string[]): Promise<ReadonlyMap<string, Date>>
}
