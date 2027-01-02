import type { Job } from '@/shared-kernel/jobs.js'

/** One alert to one device. */
export const DELIVER_ALERT: Job<{ readonly alertId: string }> = { name: 'alert-delivery' }
/** The same for a reservation or a recall, in a line of its own. */
export const DELIVER_RESERVATION_ALERT: Job<{ readonly alertId: string }> = {
  name: 'reservation-alert-delivery',
}
/** Many pharmacies open at the same minute, and their checks must not hold up a request. */
export const DELIVER_CHECK_ALERT: Job<{ readonly alertId: string }> = {
  name: 'check-alert-delivery',
}
