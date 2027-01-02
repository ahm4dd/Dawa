/**
 * The names in the code of the parameters in SRS Appendix B. Values and ranges are in the database.
 * `P-29` and `P-36` belong to signing in and `P-42` to pickup codes, and are still constants there.
 */
export const PARAMETER_IDS = {
  requestOpenMinutes: 'P-03',
  holdMinutes: 'P-04',
  lines: 'P-05',
  requestsPerDay: 'P-06',
  openRequests: 'P-07',
  sameAgainMinutes: 'P-08',
  activeReservations: 'P-09',
  notCollectedPerMonth: 'P-10a',
  pauseDays: 'P-10b',
  visibleAnswers: 'P-11',
  historyDays: 'P-18a',
  confirmMinutes: 'P-22',
  packs: 'P-23',
  wrongCodes: 'P-27',
  licenceWarningDays: 'P-34',
  periodsPerDay: 'P-35',
  reminderMinutes: 'P-44',
  alertRetries: 'P-45',
  medicinesPerWeek: 'P-53',
  workingHours: 'P-61',
  afterFailedHoldMinutes: 'P-63',
  reopenings: 'P-66',
  ringAgainMinutes: 'P-67',
  typedNames: 'P-68',
  typedNameDays: 'P-69',
  searchDays: 'P-71',
} as const

export type ParameterValues = Readonly<Record<keyof typeof PARAMETER_IDS, number>>

/** One version of all values. */
export type ParameterSet = ParameterValues & { readonly version: number }

/** What the administrators have decided (SAD §10.7). Implemented by the administration module. */
export abstract class Parameters {
  /** The values in force. A new deadline is computed from them and then stored (INV-06). */
  abstract current(): Promise<ParameterSet>
  /** The values that were in force when something began, for its *fixed* parameters. */
  abstract at(version: number): Promise<ParameterSet>
}
