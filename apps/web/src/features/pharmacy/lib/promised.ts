import type { PharmacyReservation } from '@dawa/contracts'

/** How many packs of a medicine this pharmacy has set aside for others already (FR-RES-024). */
export const promisedPacks = (
  reservations: readonly PharmacyReservation[],
  medicineId: string,
): number =>
  reservations
    .filter(({ state }) => state === 'confirmed')
    .flatMap(({ medicines }) => medicines)
    .filter(({ medicine }) => medicine.id === medicineId)
    .reduce((sum, { packs }) => sum + packs, 0)
