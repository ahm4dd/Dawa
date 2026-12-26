/**
 * What this module needs to know about reservations, which it does not know (SAD §7.2). The
 * reservation module answers.
 */
export abstract class OpenReservations {
  /**
   * Ends every reservation that still waits at this pharmacy, tells the patients not to go there and
   * opens their requests again (FR-ADM-004). Must come before the pharmacy itself is changed, because
   * of the lock order (SAD §10.5). Returns how many it has ended.
   */
  abstract endAt(pharmacyId: string): Promise<number>
  /** The pharmacy takes part again: open pages of patients show its offers again. */
  abstract isBack(pharmacyId: string): Promise<void>
}
