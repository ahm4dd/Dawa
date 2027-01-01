/** The two periods of the numbers, and their days (FR-PHA-040). */
export const PERIODS = { week: 7, month: 30 } as const
export type Period = keyof typeof PERIODS
