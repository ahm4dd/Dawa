/** What one pharmacy has of a request. */
export interface OfferingPharmacy {
  readonly pharmacyId: string
  /** At least one. `isPositive` is false if it cannot be reserved (`UNLISTED`). */
  readonly lines: readonly {
    readonly lineId: string
    readonly answeredAt: Date
    readonly isPositive: boolean
  }[]
}

const firstAnswer = ({ lines }: OfferingPharmacy): number =>
  Math.min(...lines.map(({ answeredAt }) => answeredAt.getTime()))

const covered = ({ lines }: OfferingPharmacy): number =>
  lines.filter(({ isPositive }) => isPositive).length

/** Most medicines, then the earliest answer: distance is not built yet (FR-RSP-022, reduced). */
const better = (one: OfferingPharmacy, two: OfferingPharmacy): number =>
  covered(two) - covered(one) ||
  firstAnswer(one) - firstAnswer(two) ||
  one.pharmacyId.localeCompare(two.pharmacyId)

/** The offers that the patient sees, the best first, and never more than `most` (P-11, INV-11). */
export const bestOffers = (all: readonly OfferingPharmacy[], most: number): OfferingPharmacy[] =>
  all.toSorted(better).slice(0, most)
