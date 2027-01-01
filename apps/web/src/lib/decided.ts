import type { ReservationNumbers } from '@dawa/contracts'

/**
 * The reservations about which the pharmacy has decided, or had the time to. One that the patient
 * cancelled before, or that ended because the pharmacy was stopped, does not count against it.
 */
export const decided = ({
  setAside,
  declined,
  lapsed,
}: Pick<ReservationNumbers['week'], 'setAside' | 'declined' | 'lapsed'>): number =>
  setAside + declined + lapsed
