/** One account is exactly one kind (INV-17). */
export type AccountKind = 'patient' | 'staff' | 'admin' | 'researcher'
export type StaffRole = 'ASSISTANT' | 'PHARMACIST' | 'OWNER'

export interface Membership {
  readonly pharmacyId: string
  readonly pharmacyNumber: number
  readonly role: StaffRole
}

/** The person behind a request, as the database knows them at this moment. */
export interface Actor {
  readonly accountId: string
  readonly kind: AccountKind
  /** Null for patients: nobody asks for their name. */
  readonly name: string | null
  /** Only the pharmacies where this person works now. */
  readonly memberships: readonly Membership[]
  /** Null in the demo, which has no sessions. */
  readonly sessionId: string | null
  /** When this person last used their passkey here (NFR-SEC-13). */
  readonly confirmedAt: Date
}

/** Who acts for which pharmacy: every action of a pharmacy has a person (FR-PHA-036). */
export interface Member {
  readonly accountId: string
  readonly pharmacyId: string
}
