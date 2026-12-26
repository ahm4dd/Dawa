import type { Change, Licence, Standing } from '@/modules/pharmacy/domain/licence.js'

export interface NewPharmacy {
  readonly licence: Licence
  readonly addressCkb: string
  readonly addressAr: string
  readonly addressEn: string
  /** The same every day at first. */
  readonly opensAt: string
  readonly closesAt: string
  readonly phone: string
}

export interface RegisteredPharmacy extends Standing {
  readonly id: string
  readonly number: number
  readonly licence: Licence | null
  readonly hasOwner: boolean
  /** The administrator who was named for the last decision. Null for the clock and the demo. */
  readonly decidedBy: string | null
}

export abstract class LicenceRepository {
  /** Waits for its check. Returns the number that everybody calls it by. */
  abstract register(pharmacy: NewPharmacy, decidedBy: string): Promise<number>
  abstract list(): Promise<RegisteredPharmacy[]>
  abstract find(number: number): Promise<RegisteredPharmacy | undefined>
  /** How many days from today in Asia/Baghdad. */
  abstract daysUntil(day: string): Promise<number>
  /** False if the pharmacy is not where it was any more. */
  abstract change(from: RegisteredPharmacy, change: Change, decidedBy: string): Promise<boolean>
  /** The pharmacies that take part although their licence has ended. */
  abstract listExpired(): Promise<string[]>
  /** False if somebody has renewed it or decided something else in the meantime. */
  abstract suspendExpired(pharmacyId: string): Promise<boolean>
}
