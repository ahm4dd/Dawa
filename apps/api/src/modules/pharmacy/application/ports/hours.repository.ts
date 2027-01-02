import type { HoursChange, Schedule } from '@/modules/pharmacy/domain/policies/hours.js'

export abstract class HoursRepository {
  abstract find(pharmacyId: string): Promise<Schedule>
  /** Writes only what differs, so that the audit record says what has changed. False if nothing does. */
  abstract change(pharmacyId: string, change: HoursChange, changedBy: string): Promise<boolean>
}
