/** How the web API names the ways a reservation ends without collection. */
const FOR_BOTH = {
  DECLINED: 'declined',
  LAPSED: 'lapsed',
  EXPIRED: 'expired',
  CALLED_OFF: 'called-off',
  STOPPED: 'stopped',
  NOT_DISPENSED: 'refused',
  CANCELLED: 'cancelled',
} as const

/** For the patient it is the same whether they cancelled in the app or at the counter. */
export const ENDINGS_FOR_PATIENT = { ...FOR_BOTH, NOT_TAKEN: 'cancelled' } as const
export const ENDINGS_FOR_PHARMACY = {
  ...FOR_BOTH,
  NOT_TAKEN: 'not-taken',
  COLLECTED: 'collected',
} as const
