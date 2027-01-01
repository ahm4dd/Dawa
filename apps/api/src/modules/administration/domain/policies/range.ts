/** The first stays below the second (SRS Appendix B). The database checks the same rules. */
export const STAYS_BELOW = [
  ['P-22', 'P-03'],
  ['P-44', 'P-04'],
  ['P-67', 'P-22'],
] as const

export interface Range {
  readonly least: number
  readonly most: number
}

/** What is possible now: the range of Appendix B, made smaller by the other values in force. */
export function rangeNow(
  id: string,
  { least, most }: Range,
  values: ReadonlyMap<string, number>,
): Range {
  const above = STAYS_BELOW.filter(([, high]) => high === id).map(([low]) => values.get(low))
  const below = STAYS_BELOW.filter(([low]) => low === id).map(([, high]) => values.get(high))
  return {
    least: Math.max(least, ...above.map((value) => (value ?? -Infinity) + 1)),
    most: Math.min(most, ...below.map((value) => (value ?? Infinity) - 1)),
  }
}
