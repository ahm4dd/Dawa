/** Why a pharmacy cannot hold it, before or after it was set aside (FR-RES-007, FR-RES-020). */
export const HOLD_REASONS = [
  { reason: 'out-of-stock', text: 'staff.outOfStock' },
  { reason: 'cannot-hold', text: 'staff.notNow' },
  { reason: 'other', text: 'staff.otherReason' },
] as const

/** Why it was not handed over at the counter (FR-RES-022, FR-RES-023). */
export const COUNTER_REASONS = [
  { reason: 'prescription', text: 'staff.noPrescription' },
  { reason: 'clinical', text: 'staff.clinical' },
  { reason: 'other', text: 'staff.otherReason' },
  { reason: 'nothing', text: 'staff.tookNothing' },
] as const
export type CounterReason = (typeof COUNTER_REASONS)[number]['reason']
