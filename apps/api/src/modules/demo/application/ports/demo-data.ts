import type { NamedPharmacy } from '@/modules/pharmacy/index.js'
import type { Actor } from '@/shared-kernel/actor.js'

/** Whom a page of the demo pretends to be. */
export type DemoRole =
  | { readonly kind: 'patient'; readonly id: string }
  | { readonly kind: 'pharmacy'; readonly number: number }
  | { readonly kind: 'admin' }

export abstract class DemoData {
  /** Adds the sample pharmacies, or fills in what an older version did not have. */
  abstract addSamples(): Promise<void>
  /** Adds an owner for each sample pharmacy, and an administrator. */
  abstract addPeople(): Promise<void>
  abstract listPharmacies(): Promise<NamedPharmacy[]>
  /** The invented person. A patient that nobody has seen before gets an account. */
  abstract findPerson(role: DemoRole): Promise<Actor | undefined>
  /** Deletes every request, answer, reservation, pause and change of hours or details. Medicines and pharmacies stay. */
  abstract deleteActivity(): Promise<void>
}
