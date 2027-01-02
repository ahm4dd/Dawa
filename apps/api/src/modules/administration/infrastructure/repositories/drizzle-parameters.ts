import { Database } from '@dawa/database'
import { parameter, parameterSet } from '@dawa/database/administration'
import { Injectable } from '@nestjs/common'
import { desc, eq, sql } from 'drizzle-orm'

import { ParameterRepository } from '@/modules/administration/application/ports/parameter.repository.js'
import { PARAMETER_IDS } from '@/shared-kernel/parameters.js'

import type {
  NewParameterSet,
  ParametersNow,
  StoredChange,
} from '@/modules/administration/application/ports/parameter.repository.js'
import type { ParameterSet, Parameters, ParameterValues } from '@/shared-kernel/parameters.js'

type Stored = Pick<typeof parameterSet.$inferSelect, 'version' | 'values'>

/**
 * Reads one short row each time, inside the transaction of whoever asks. A copy in memory would save
 * little and could be old, or come from a change that was undone.
 */
@Injectable()
export class DrizzleParameters implements ParameterRepository, Parameters {
  constructor(private readonly database: Database) {}

  async current(): Promise<ParameterSet> {
    return this.#named(await this.#newest())
  }

  async at(version: number): Promise<ParameterSet> {
    const [found] = await this.database.current
      .select({ version: parameterSet.version, values: parameterSet.values })
      .from(parameterSet)
      .where(eq(parameterSet.version, version))
    if (!found) throw new Error(`There is no version ${version} of the parameters`)
    return this.#named(found)
  }

  async now(): Promise<ParametersNow> {
    const { version, values } = await this.#newest()
    const rows = await this.database.current.select().from(parameter).orderBy(parameter.id)
    return {
      version,
      rows: rows.map((row) => ({ ...row, value: values[row.id] ?? row.standard })),
    }
  }

  async history(most: number): Promise<StoredChange[]> {
    const sets = await this.database.current
      .select({
        version: parameterSet.version,
        at: parameterSet.createdAt,
        changedBy: parameterSet.changedBy,
        reason: parameterSet.reason,
        changes: parameterSet.changes,
      })
      .from(parameterSet)
      .orderBy(desc(parameterSet.version))
      .limit(most)
    return sets.map(({ changes, ...set }) => ({
      ...set,
      changes: Object.entries(changes)
        .map(([id, change]) => ({ id, ...change }))
        .toSorted((one, two) => one.id.localeCompare(two.id, 'en')),
    }))
  }

  async lock(): Promise<void> {
    await this.database.current.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('admin.parameter_set'))`,
    )
  }

  async addSet({ changes, changedBy, reason }: NewParameterSet): Promise<number> {
    const newest = await this.#newest()
    const version = newest.version + 1
    await this.database.current.insert(parameterSet).values({
      version,
      values: { ...newest.values, ...changes },
      // The database writes what has really changed.
      changes: {},
      changedBy,
      reason,
    })
    return version
  }

  async #newest(): Promise<Stored> {
    const [newest] = await this.database.current
      .select({ version: parameterSet.version, values: parameterSet.values })
      .from(parameterSet)
      .orderBy(desc(parameterSet.version))
      .limit(1)
    if (!newest) throw new Error('The database has no parameters')
    return newest
  }

  async #named({ version, values }: Stored): Promise<ParameterSet> {
    const names = Object.entries(PARAMETER_IDS)
    // A version from before a parameter existed takes its standard, which never changes.
    const isComplete = names.every(([, id]) => values[id] !== undefined)
    const all = isComplete ? values : { ...(await this.#standards()), ...values }
    const named = names.map(([name, id]) => {
      const value = all[id]
      if (value === undefined) throw new Error(`The database does not know ${id}`)
      return [name, value]
    })
    return { ...(Object.fromEntries(named) as ParameterValues), version }
  }

  async #standards(): Promise<Record<string, number>> {
    const rows = await this.database.current
      .select({ id: parameter.id, standard: parameter.standard })
      .from(parameter)
    return Object.fromEntries(rows.map(({ id, standard }) => [id, standard]))
  }
}
