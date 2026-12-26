import { time } from '@/lib/format'

import type { PharmacyDetails } from '@dawa/contracts'

/** Whether a pharmacy is open, and the time at which that changes. Times are "HH:MM" in Baghdad. */
export function openingAt(
  { opens, closes }: PharmacyDetails['hours'],
  now: Date,
): { readonly open: boolean; readonly until: string } {
  const clock = time(now.toISOString())
  const open = opens < closes ? clock >= opens && clock < closes : clock >= opens || clock < closes
  return { open, until: open ? closes : opens }
}
