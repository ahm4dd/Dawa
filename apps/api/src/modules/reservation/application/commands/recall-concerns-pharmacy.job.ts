import type { Job } from '@/shared-kernel/jobs.js'

/** A medicine was recalled while this pharmacy holds it for somebody (FR-ADM-044). */
export const RECALL_CONCERNS_PHARMACY: Job<{
  readonly recallId: string
  readonly pharmacyId: string
}> = { name: 'recall-concerns-pharmacy' }
