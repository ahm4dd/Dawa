/** What one pharmacy has of a request. */
export interface OfferingPharmacy {
  readonly pharmacyId: string
  readonly isOpen: boolean
  /** At least one. */
  readonly lines: readonly { readonly lineId: string; readonly answeredAt: Date }[]
}

const firstAnswer = ({ lines }: OfferingPharmacy): number =>
  Math.min(...lines.map(({ answeredAt }) => answeredAt.getTime()))

/** Open now, then most medicines, then the earliest answer (FR-RSP-022, CR-37). */
const better = (one: OfferingPharmacy, two: OfferingPharmacy): number =>
  Number(two.isOpen) - Number(one.isOpen) ||
  two.lines.length - one.lines.length ||
  firstAnswer(one) - firstAnswer(two) ||
  one.pharmacyId.localeCompare(two.pharmacyId)

/**
 * The offers that the patient sees, the best first: never more than `most` pharmacies (P-11,
 * INV-11). Each medicine that somebody has comes first with its best pharmacy, in the order of the
 * request. Otherwise five pharmacies with one medicine could hide the only one with another.
 */
export function bestOffers(
  all: readonly OfferingPharmacy[],
  lineIds: readonly string[],
  most: number,
): OfferingPharmacy[] {
  const ordered = all.toSorted(better)
  const perLine = lineIds.flatMap(
    (lineId) =>
      ordered.find(({ lines }) => lines.some((offered) => offered.lineId === lineId)) ?? [],
  )
  const chosen = new Set([...new Set([...perLine, ...ordered])].slice(0, most))
  return ordered.filter((each) => chosen.has(each))
}
