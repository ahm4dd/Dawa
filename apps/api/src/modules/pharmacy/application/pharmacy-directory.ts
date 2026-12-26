import type { Standing } from '@/modules/pharmacy/domain/licence.js'
import type { Pause } from '@/modules/pharmacy/domain/pause.js'
import type { Member } from '@/shared-kernel/actor.js'

export interface KnownPharmacy {
  readonly id: string
  readonly number: number
}

/** What a patient may see of a pharmacy (FR-RSP-021). Times are `HH:MM:SS` in Asia/Baghdad. */
export interface PharmacyCard extends KnownPharmacy {
  readonly addressCkb: string
  readonly addressAr: string
  readonly addressEn: string
  readonly opensAt: string
  readonly closesAt: string
  readonly phone: string
}

export type OwnPharmacy = PharmacyCard &
  Pause & { readonly standing: Standing; readonly licenceExpiresOn: string | null }

export abstract class PharmacyDirectory {
  /** Every pharmacy, without its details or its pause. */
  abstract list(): Promise<KnownPharmacy[]>
  /**
   * The pharmacies that get a new request: they take part (INV-01) and are not paused (FR-PHA-022).
   * Opening hours and distance do not count yet (SRS Appendix F.3). None of it can change before the
   * transaction ends.
   */
  abstract listAskable(now: Date): Promise<KnownPharmacy[]>
  /**
   * Whether the pharmacy takes part (INV-21). If so, that cannot change before the transaction ends.
   * Comes after every other lock and before the first change (SAD §10.5).
   */
  abstract lockActive(pharmacyId: string): Promise<boolean>
  abstract find(pharmacyId: string): Promise<OwnPharmacy | undefined>
  /** False if there is no such pharmacy. */
  abstract setPause(member: Member, pause: Pause): Promise<boolean>
}
