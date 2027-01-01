import type { Job } from '@/shared-kernel/jobs.js'

/** An authority has recalled a medicine. Whoever holds it now has to hear of it (FR-ADM-044). */
export const RECALL_RECORDED: Job<{ readonly recallId: string }> = { name: 'recall-recorded' }
