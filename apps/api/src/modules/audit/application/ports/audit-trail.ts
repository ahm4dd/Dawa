/** What somebody looks for in the audit record. Every condition that is given must fit. */
export interface AuditSearch {
  readonly from?: Date | undefined
  /** Not included. */
  readonly until?: Date | undefined
  /** An account: what this person did, and what was done to their account. */
  readonly person?: string | undefined
  /** For example `request` or `reservation`. */
  readonly entityType?: string | undefined
  readonly entityId?: string | undefined
  readonly action?: string | undefined
}

export interface AuditEntry {
  readonly seq: number
  readonly recordedAt: Date
  readonly actorType: string
  readonly actorId: string | null
  readonly pharmacyId: string | null
  readonly channel: string
  readonly action: string
  readonly entityType: string
  readonly entityId: string | null
  readonly before: unknown
  readonly after: unknown
  readonly correlationId: string
}

export abstract class AuditTrail {
  /** The oldest first, in parts, because two years of records do not fit into memory. */
  abstract search(search: AuditSearch): AsyncIterable<AuditEntry[]>
}
