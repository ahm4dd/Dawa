import type { TradeName } from './pharmacy-directory.js'
import type { Pharmacy } from '@/modules/pharmacy/domain/aggregates/pharmacy.js'
import type { Period } from '@/modules/pharmacy/domain/policies/hours.js'
import type { Licence } from '@/modules/pharmacy/domain/policies/licence.js'
import type { Papers } from '@/modules/pharmacy/domain/policies/papers.js'
import type { Pause } from '@/modules/pharmacy/domain/policies/pause.js'
import type { Member } from '@/shared-kernel/actor.js'

export interface NewPharmacy {
  readonly name: TradeName
  readonly licence: Licence
  readonly papers: Papers
  readonly addressCkb: string
  readonly addressAr: string
  readonly addressEn: string
  /** The same every day at first. Null if its owner has to say them. */
  readonly hours: Period | null
  readonly phone: string
}

/** What patients read, and its owner changes without a new check (FR-PHA-018). */
export type PublicDetails = Pick<
  NewPharmacy,
  'name' | 'addressCkb' | 'addressAr' | 'addressEn' | 'phone'
>

/** `load`, `loadById` and `save` refuse to run outside a transaction, and belong in the same one. */
export abstract class PharmacyRepository {
  /** Waits for its check. The number is the one that everybody calls it by. */
  abstract register(
    pharmacy: NewPharmacy,
    decidedBy: string,
  ): Promise<{ id: string; number: number }>
  /**
   * Does not lock it: its requests and reservations come first in the lock order (SAD §10.5). So
   * somebody else may be faster, and `save` has to look.
   */
  abstract load(number: number): Promise<Pharmacy | undefined>
  abstract loadById(pharmacyId: string): Promise<Pharmacy | undefined>
  /** False if its state, its reason, its licence or its papers are not what was loaded. Then nothing is written. */
  abstract save(pharmacy: Pharmacy): Promise<boolean>
  /** False if it is so already. Of two people at the same time, the last one counts. */
  abstract changeDetails(pharmacyId: string, details: PublicDetails): Promise<boolean>
  /** False if there is no such pharmacy. Of two people at the same time, the last one counts. */
  abstract setPause(member: Member, pause: Pause): Promise<boolean>
}
