export interface KnownPharmacy {
  readonly id: string
  readonly number: number
}

/** What everybody calls it (FR-PHA-001). */
export type TradeName = Readonly<Record<'ckb' | 'ar' | 'en', string>>

export interface NamedPharmacy extends KnownPharmacy {
  readonly name: TradeName
}

/** What a patient may see of a pharmacy (FR-RSP-021). */
export interface PharmacyCard extends NamedPharmacy {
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

/** A pharmacy that takes part and is open at this moment. Periods that touch are one. */
export interface OpenPharmacy extends KnownPharmacy {
  /** Null: more than three days ago, so it never closes. */
  readonly since: Date | null
  /** At most three days from now. */
  readonly until: Date
}

export type OpenCard = PharmacyCard & { readonly openings: readonly Opening[] }

/** What other modules may know of pharmacies. It changes nothing. */
export abstract class PharmacyDirectory {
  /** Every pharmacy, without its details or its pause. */
  abstract list(): Promise<NamedPharmacy[]>
  /**
   * The pharmacies that get a new request (INV-01): they take part, are open and are not paused
   * (FR-PHA-022). Distance does not count yet (SRS Appendix F.3). None of it can change before the
   * transaction ends.
   */
  abstract listAskable(now: Date): Promise<KnownPharmacy[]>
  /** Whether this pharmacy would get a new request now. It can change at any moment. */
  abstract isAskable(pharmacyId: string, now: Date): Promise<boolean>
  /**
   * Whether the pharmacy takes part (INV-21). If so, that cannot change before the transaction ends.
   * Comes after every other lock and before the first change (SAD §10.5).
   */
  abstract lockActive(pharmacyId: string): Promise<boolean>
  /** At this moment. After `lockActive`, that cannot change before the transaction ends (INV-28). */
  abstract isOpen(pharmacyId: string): Promise<boolean>
  /** Those that are open now, also if they are paused. Or only this one. */
  abstract listOpen(pharmacyId?: string): Promise<OpenPharmacy[]>
  /** With the current period and those of the coming week, and whether it takes part (INV-21). */
  abstract cards(
    pharmacyIds: readonly string[],
  ): Promise<ReadonlyMap<string, OpenCard & { readonly isActive: boolean }>>
}
