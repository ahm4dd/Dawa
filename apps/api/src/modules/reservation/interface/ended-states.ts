/** How the web API names the ways a reservation ends without collection. */
export const ENDED_STATES = {
  DECLINED: 'declined',
  CANCELLED_BY_PATIENT: 'cancelled',
  CANCELLED_BY_PHARMACY: 'stopped',
} as const
