import type { Licence } from '@/modules/pharmacy/domain/licence.js'
import type { Pause } from '@/modules/pharmacy/domain/pause.js'
import type { Pharmacy } from '@/modules/pharmacy/domain/pharmacy.js'
import type { Member } from '@/shared-kernel/actor.js'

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

/** `load`, `loadById` and `save` refuse to run outside a transaction, and belong in the same one. */
export abstract class PharmacyRepository {
  /** Waits for its check. Returns the number that everybody calls it by. */
  abstract register(pharmacy: NewPharmacy, decidedBy: string): Promise<number>
  /**
   * Does not lock it: its requests and reservations come first in the lock order (SAD §10.5). So
   * somebody else may be faster, and `save` has to look.
   */
  abstract load(number: number): Promise<Pharmacy | undefined>
  abstract loadById(pharmacyId: string): Promise<Pharmacy | undefined>
  /** False if its state, its reason or its licence are not what was loaded. Then nothing is written. */
  abstract save(pharmacy: Pharmacy): Promise<boolean>
  /** False if there is no such pharmacy. Of two people at the same time, the last one counts. */
  abstract setPause(member: Member, pause: Pause): Promise<boolean>
}
