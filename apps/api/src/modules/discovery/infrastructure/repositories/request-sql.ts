import { broadcast, request, response } from '@dawa/database/discovery'
import { isNull, sql } from 'drizzle-orm'

import type { OfferedMedicine } from '@/modules/discovery/application/ports/request-reader.js'
import type { RequestState } from '@/modules/discovery/domain/aggregates/request.js'

/** An answer that was not replaced. */
export const current = isNull(response.supersededAt)
/** What a positive answer names. Both are null in every other one (BR-01). */
export const offeredColumns = { medicineId: response.productId, packs: response.quantity }

export const toOffered = ({
  medicineId,
  packs,
}: {
  readonly medicineId: string | null
  readonly packs: number | null
}): OfferedMedicine | null => (medicineId && packs ? { medicineId, packs } : null)

/** The state at this moment, also if the clock has not come round yet. */
export const stateNow = sql<RequestState>`discovery.state_now("request")`
export const inTime = sql<boolean>`${broadcast.answerUntil} > now()`
/** For a pharmacy, only the time and the patient close a request (FR-REQ-043). */
export const isClosed = sql<boolean>`(NOT ${inTime} OR ${request.closedByPatient})`
export const WITH_TIME = ['OPEN', 'SATISFIED'] as const
export const NOT_OVER = [...WITH_TIME, 'HOLDING'] as const
