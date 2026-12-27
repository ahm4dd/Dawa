import { broadcast, response } from '@dawa/database/discovery'
import { isNull, sql } from 'drizzle-orm'

import type { RequestState } from '@/modules/discovery/domain/aggregates/request.js'

/** An answer that was not replaced. */
export const current = isNull(response.supersededAt)
/** The state at this moment, also if the clock has not come round yet. */
export const stateNow = sql<RequestState>`discovery.state_now("request")`
export const inTime = sql<boolean>`${broadcast.answerUntil} > now()`
export const WITH_TIME = ['OPEN', 'SATISFIED'] as const
export const NOT_OVER = [...WITH_TIME, 'HOLDING'] as const
