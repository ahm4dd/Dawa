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

export type OwnPharmacy = PharmacyCard & Pause

export abstract class PharmacyDirectory {
  /** Every pharmacy, without its details or its pause. */
  abstract list(): Promise<KnownPharmacy[]>
  /**
   * The pharmacies that get a new request (FR-PHA-022). The prototype looks neither at opening
   * hours nor at distance (SRS Appendix F.3). Their pause cannot change before the transaction ends.
   */
  abstract listNotPaused(now: Date): Promise<KnownPharmacy[]>
  abstract find(pharmacyId: string): Promise<OwnPharmacy | undefined>
  /** False if there is no such pharmacy. */
  abstract setPause(member: Member, pause: Pause): Promise<boolean>
}
