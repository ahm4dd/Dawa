export interface KnownPharmacy {
  readonly id: string
  readonly number: number
}

export abstract class PharmacyDirectory {
  /** The prototype asks every pharmacy: no opening hours, no distance (SRS Appendix F.1). */
  abstract list(): Promise<KnownPharmacy[]>
}
