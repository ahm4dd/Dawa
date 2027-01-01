import type { Medicine, RecallNotice } from '@dawa/contracts'

/** All packs of every brand, so nobody can offer or reserve the medicine (FR-ADM-042). */
export const isWhole = ({ brand, batch }: Pick<RecallNotice, 'brand' | 'batch'>): boolean =>
  brand === null && batch === null

export const isRecalled = (medicine: Medicine | null | undefined): boolean =>
  medicine?.recalls?.some((recall) => isWhole(recall)) ?? false

/** What somebody has to read: beside a recall of all packs the others say nothing more. */
export function recallsToShow(medicine: Medicine | null | undefined): readonly RecallNotice[] {
  const all = medicine?.recalls ?? []
  const whole = all.filter((recall) => isWhole(recall))
  return whole.length > 0 ? whole : all
}
