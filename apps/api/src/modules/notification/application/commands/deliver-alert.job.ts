import type { Job } from '@/shared-kernel/jobs.js'

/** One alert to one device. */
export const DELIVER_ALERT: Job<{ readonly alertId: string }> = { name: 'alert-delivery' }
