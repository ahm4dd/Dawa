import type { Standing } from '@/modules/pharmacy/domain/licence.js'
import type { Pause } from '@/modules/pharmacy/domain/pause.js'
import type { Member } from '@/shared-kernel/actor.js'

export interface KnownPharmacy {
  readonly id: string
  readonly number: number
}

/** What a patient may see of a pharmacy (FR-RSP-021). */
export interface PharmacyCard extends KnownPharmacy {
  readonly addressCkb: string
  readonly addressAr: string
  readonly addressEn: string
  readonly phone: string
}

/** From when until when a pharmacy is open. Periods that touch are one. */
export interface Opening {
  /** Null: more than a day ago. */
  readonly from: Date | null
  /** Null: longer than the coming week. */
  readonly until: Date | null
}

export type OpenCard = PharmacyCard & { readonly openings: readonly Opening[] }

export type OwnPharmacy = PharmacyCard &
  Pause & { readonly standing: Standing; readonly licenceExpiresOn: string | null }

export abstract class PharmacyDirectory {
  /** Every pharmacy, without its details or its pause. */
  abstract list(): Promise<KnownPharmacy[]>
  /**
   * The pharmacies that get a new request (INV-01): they take part, are open and are not paused
   * (FR-PHA-022). Distance does not count yet (SRS Appendix F.3). None of it can change before the
   * transaction ends.
   */
  abstract listAskable(now: Date): Promise<KnownPharmacy[]>
  /**
   * Whether the pharmacy takes part (INV-21). If so, that cannot change before the transaction ends.
   * Comes after every other lock and before the first change (SAD §10.5).
   */
  abstract lockActive(pharmacyId: string): Promise<boolean>
  /** At this moment. After `lockActive`, that cannot change before the transaction ends (INV-28). */
  abstract isOpen(pharmacyId: string): Promise<boolean>
  /** With the current period and those of the coming week, and whether it takes part (INV-21). */
  abstract cards(
    pharmacyIds: readonly string[],
  ): Promise<ReadonlyMap<string, OpenCard & { readonly isActive: boolean }>>
  abstract find(pharmacyId: string): Promise<OwnPharmacy | undefined>
  /** False if there is no such pharmacy. */
  abstract setPause(member: Member, pause: Pause): Promise<boolean>
}
