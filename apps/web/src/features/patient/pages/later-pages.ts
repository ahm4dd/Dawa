import type * as Later from '@/features/patient/lib/later'

/** Pages that nobody sees first. They are fetched as soon as the first one stands (NFR-PERF-05). */
export const laterPages = async (): Promise<typeof Later> => import('@/features/patient/lib/later')
