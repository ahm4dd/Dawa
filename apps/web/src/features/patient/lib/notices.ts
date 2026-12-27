import { topicOf } from './happenings'
import { doNotGoTo } from './request-state'

import type { Activity, Status } from './request-state'
import type { Alert } from '@/components/alerts'

/** What a notice of a patient is recognised by. */
type Notice = Pick<Alert, 'key' | 'to' | 'tune' | 'stays'>

export const doNotGoKey = (requestId: string, pharmacy: number): string =>
  `${requestId} do not go to ${pharmacy}`

export const pageOf = ({ request }: Activity): string => `/patient/activity/${request.id}`

/**
 * Whether the notice that can be read now says the same as the bar at the bottom, so that the bar
 * need not repeat it. If the bar says where not to go or where something waits, only a notice about
 * the same pharmacy may take its place.
 */
export function saysSame(
  notice: Notice | undefined,
  activity: Activity,
  { step, code }: Pick<Status, 'step' | 'code'>,
): boolean {
  if (notice?.to !== pageOf(activity)) return false
  if (step === 'stopped') {
    const [first] = doNotGoTo(activity)
    return first !== undefined && notice.key === doNotGoKey(activity.request.id, first.number)
  }
  if (notice.stays) return false
  if (step !== 'confirmed') return true
  const ready = activity.reservations.find(({ pickupCode }) => pickupCode === code)
  return (
    ready !== undefined &&
    notice.tune === 'reserved' &&
    notice.key ===
      topicOf({ kind: 'ready', pharmacy: ready.pharmacy.number, lineIds: ready.lineIds }, activity)
  )
}
