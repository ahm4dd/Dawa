import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { AuditLog } from '@/app/audit/audit-log.js'
import { AuditTrail } from '@/modules/audit/application/audit-trail.js'
import { csvLine } from '@/modules/audit/domain/csv.js'
import { PeopleService } from '@/modules/identity/index.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { AuditEntry, AuditSearch } from '@/modules/audit/application/audit-trail.js'

const COLUMNS = [
  'seq',
  'recordedAt',
  'actorType',
  'actorId',
  'pharmacyId',
  'channel',
  'action',
  'entityType',
  'entityId',
  'before',
  'after',
  'correlationId',
] as const satisfies (keyof AuditEntry)[]

/** These lead to an account, and the ID of a patient's account must never be on record. */
const PEOPLE = new Set(['account', 'passkey', 'staff'])

/** Searching and exporting the audit record (FR-AUD-005). */
@Injectable()
export class AuditService {
  constructor(
    private readonly trail: AuditTrail,
    private readonly people: PeopleService,
    private readonly log: AuditLog,
    private readonly context: ActingContext,
    private readonly transactions: Transactions,
  ) {}

  /** The parts of a CSV file. The search is on record before anybody sees the first line. */
  async *export(administrator: string, search: AuditSearch): AsyncGenerator<string> {
    const { person, from, until, ...rest } = search
    const { entityType, entityId } = rest
    if (entityId !== undefined && (entityType === undefined || PEOPLE.has(entityType))) {
      throw new Error('Give --id together with --entity, and use --person to find people.')
    }
    const accountId = await this.#find(administrator)
    // Nobody has proved this name with a passkey, so it is a detail and not who has acted.
    const conditions = {
      claimedBy: accountId,
      from: from?.toISOString(),
      until: until?.toISOString(),
      ...rest,
    }
    const given = Object.entries(conditions).flatMap(([name, value]) =>
      value === undefined ? [] : [[name, value] as const],
    )
    await this.context.asOperator(async () =>
      this.transactions.run(async () => {
        // Whom the search is about is not one of the details: it may be a patient.
        await this.log.searched(Object.fromEntries(given), person)
      }),
    )
    yield csvLine(COLUMNS)
    for await (const entries of this.trail.search(search)) {
      yield entries.map((entry) => csvLine(COLUMNS.map((column) => entry[column]))).join('')
    }
  }

  async #find(name: string): Promise<string> {
    const found = (await this.people.administrators()).filter((each) => each.name === name)
    const [only] = found
    if (!only || found.length > 1) {
      throw new Error(`${found.length} administrators have the name "${name}", and not one.`)
    }
    return only.accountId
  }
}
