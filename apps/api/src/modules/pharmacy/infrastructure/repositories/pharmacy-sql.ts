import { pharmacy } from '@dawa/database/pharmacy'
import { sql } from 'drizzle-orm'

import type { Licence } from '@/modules/pharmacy/domain/policies/licence.js'
import type { Papers } from '@/modules/pharmacy/domain/policies/papers.js'

/** Zero on the last day of the licence, negative after it. */
export const daysLeft = sql<number | null>`${pharmacy.licenceExpiresOn} - pharmacy.today()`

/** The columns of `Papers`. */
export const paperColumns = {
  legalName: pharmacy.legalName,
  ownerName: pharmacy.ownerName,
  syndicateNumber: pharmacy.syndicateNo,
  district: pharmacy.district,
  latitude: pharmacy.latitude,
  longitude: pharmacy.longitude,
}

/** All six or none (`pharmacy_papers_whole_check`). */
export function toPapers(stored: {
  readonly [Name in keyof Papers]: Papers[Name] | null
}): Papers | null {
  const { legalName, ownerName, syndicateNumber, district, latitude, longitude } = stored
  if (legalName === null || ownerName === null || syndicateNumber === null) return null
  if (district === null || latitude === null || longitude === null) return null
  return { legalName, ownerName, syndicateNumber, district, latitude, longitude }
}

/** All three or none (`pharmacy_licence_whole_check`). */
export const toLicence = (
  number: string | null,
  authority: string | null,
  expiresOn: string | null,
): Licence | null => (number && authority && expiresOn ? { number, authority, expiresOn } : null)
