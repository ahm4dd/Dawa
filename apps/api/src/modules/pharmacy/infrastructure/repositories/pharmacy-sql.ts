import { pharmacy } from '@dawa/database/pharmacy'
import { sql } from 'drizzle-orm'

import type { Licence } from '@/modules/pharmacy/domain/policies/licence.js'

/** Zero on the last day of the licence, negative after it. */
export const daysLeft = sql<number | null>`${pharmacy.licenceExpiresOn} - pharmacy.today()`

/** All three or none (`pharmacy_licence_whole_check`). */
export const toLicence = (
  number: string | null,
  authority: string | null,
  expiresOn: string | null,
): Licence | null => (number && authority && expiresOn ? { number, authority, expiresOn } : null)
