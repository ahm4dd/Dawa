import type { PharmacyCard } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import type { Licence, Standing } from '@/modules/pharmacy/domain/policies/licence.js'
import type { Pause } from '@/modules/pharmacy/domain/policies/pause.js'

/** What an administrator sees. */
export interface RegisteredPharmacy extends Standing {
  readonly id: string
  readonly number: number
  readonly licence: Licence | null
  readonly hasOwner: boolean
}

export type OwnPharmacy = PharmacyCard &
  Pause & { readonly standing: Standing; readonly licenceExpiresOn: string | null }

/** What administrators and the pharmacy itself see. Nothing here is for patients. */
export abstract class PharmacyReader {
  abstract list(): Promise<RegisteredPharmacy[]>
  abstract find(number: number): Promise<RegisteredPharmacy | undefined>
  abstract findOwn(pharmacyId: string): Promise<OwnPharmacy | undefined>
  /** The pharmacies that take part although their licence has ended. */
  abstract listExpired(): Promise<string[]>
  /** How many days from today in Asia/Baghdad. */
  abstract daysUntil(day: string): Promise<number>
}
