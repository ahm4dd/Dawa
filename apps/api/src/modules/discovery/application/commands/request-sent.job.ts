import type { Job } from '@/shared-kernel/jobs.js'

/** A pharmacy was asked. One job for each of them, so that none waits for the others. */
export const REQUEST_SENT: Job<{ readonly requestId: string; readonly pharmacyId: string }> = {
  name: 'request-sent',
}
