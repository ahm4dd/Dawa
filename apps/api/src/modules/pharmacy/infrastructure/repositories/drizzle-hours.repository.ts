import { Database } from '@dawa/database'
import { openingInterval, pharmacy, scheduleException } from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm'

import type { HoursRepository } from '@/modules/pharmacy/application/ports/hours.repository.js'
import type {
  HoursChange,
  Period,
  Schedule,
  SpecialDay,
} from '@/modules/pharmacy/domain/policies/hours.js'

type Kind = 'CLOSED' | 'SPECIAL' | 'DUTY'

interface Row {
  readonly opensAt: string | null
  readonly closesAt: string | null
}

const HOURS_AND_MINUTES = 5
const short = (time: string | null): string => (time ?? '').slice(0, HOURS_AND_MINUTES)
const toPeriod = ({ opensAt, closesAt }: Row): Period => ({
  opensAt: short(opensAt),
  closesAt: short(closesAt),
})

/** What is there but not wanted, and what is wanted but not there. */
function difference<Old, New>(
  old: readonly Old[],
  wanted: readonly New[],
  same: (one: Old, two: New) => boolean,
): { gone: Old[]; added: New[] } {
  return {
    gone: old.filter((one) => !wanted.some((two) => same(one, two))),
    added: wanted.filter((two) => !old.some((one) => same(one, two))),
  }
}

const sameTimes = (one: Row, two: Row): boolean =>
  short(one.opensAt) === short(two.opensAt) && short(one.closesAt) === short(two.closesAt)

@Injectable()
export class DrizzleHoursRepository implements HoursRepository {
  constructor(private readonly database: Database) {}

  async find(pharmacyId: string): Promise<Schedule> {
    const db = this.database.current
    const [weekly, special] = [
      await db
        .select()
        .from(openingInterval)
        .where(eq(openingInterval.pharmacyId, pharmacyId))
        .orderBy(asc(openingInterval.weekday), asc(openingInterval.opensAt)),
      await db
        .select()
        .from(scheduleException)
        .where(
          and(
            eq(scheduleException.pharmacyId, pharmacyId),
            gte(scheduleException.day, sql`pharmacy.today() - 1`),
          ),
        )
        .orderBy(asc(scheduleException.day), asc(scheduleException.opensAt)),
    ]
    const days = [...new Set(special.map(({ day }) => day))]
    return {
      week: [1, 2, 3, 4, 5, 6, 7].map((weekday) =>
        weekly.filter((row) => row.weekday === weekday).map((row) => toPeriod(row)),
      ),
      days: days.map((day): SpecialDay => {
        const rows = special.filter((row) => row.day === day)
        const of = (kind: Kind): Period[] =>
          rows.filter((row) => row.kind === kind).map((row) => toPeriod(row))
        const isUsual = rows.every(({ kind }) => kind === 'DUTY')
        return { day, hours: isUsual ? null : of('SPECIAL'), duty: of('DUTY') }
      }),
    }
  }

  async change(pharmacyId: string, change: HoursChange, changedBy: string): Promise<boolean> {
    // Before reading, so that two changes at the same time do not both build on the same hours.
    await this.database.current
      .select({ id: pharmacy.id })
      .from(pharmacy)
      .where(eq(pharmacy.id, pharmacyId))
      .for('no key update')
    const changed = await ('day' in change
      ? this.#changeDay(pharmacyId, change)
      : this.#changeWeek(pharmacyId, change.weekdays, change.hours))
    if (changed) {
      await this.database.current
        .update(pharmacy)
        .set({ hoursChangedBy: changedBy, hoursChangedAt: sql`now()` })
        .where(eq(pharmacy.id, pharmacyId))
    }
    return changed
  }

  async #changeWeek(
    pharmacyId: string,
    weekdays: readonly number[],
    hours: readonly Period[],
  ): Promise<boolean> {
    const db = this.database.current
    const old = await db
      .select()
      .from(openingInterval)
      .where(
        and(
          eq(openingInterval.pharmacyId, pharmacyId),
          inArray(openingInterval.weekday, [...weekdays]),
        ),
      )
    const wanted = [...new Set(weekdays)].flatMap((weekday) =>
      hours.map((period) => ({ pharmacyId, weekday, ...period })),
    )
    const { gone, added } = difference(
      old,
      wanted,
      (one, two) => one.weekday === two.weekday && sameTimes(one, two),
    )
    if (gone.length > 0) {
      const ids = gone.map(({ id }) => id)
      await db.delete(openingInterval).where(inArray(openingInterval.id, ids))
    }
    if (added.length > 0) await db.insert(openingInterval).values(added)
    return gone.length + added.length > 0
  }

  async #changeDay(
    pharmacyId: string,
    { day, hours, duty }: Pick<SpecialDay, 'day'> & Partial<SpecialDay>,
  ): Promise<boolean> {
    const db = this.database.current
    const kinds: Kind[] = [
      ...(hours === undefined ? [] : (['CLOSED', 'SPECIAL'] as const)),
      ...(duty === undefined ? [] : (['DUTY'] as const)),
    ]
    const old = await db
      .select()
      .from(scheduleException)
      .where(
        and(
          eq(scheduleException.pharmacyId, pharmacyId),
          eq(scheduleException.day, day),
          inArray(scheduleException.kind, kinds),
        ),
      )
    const wanted: { kind: Kind; opensAt: string | null; closesAt: string | null }[] = [
      ...(hours?.length === 0 ? [{ kind: 'CLOSED' as const, opensAt: null, closesAt: null }] : []),
      ...(hours ?? []).map((period) => ({ kind: 'SPECIAL' as const, ...period })),
      ...(duty ?? []).map((period) => ({ kind: 'DUTY' as const, ...period })),
    ]
    const { gone, added } = difference(
      old,
      wanted,
      (one, two) => one.kind === two.kind && sameTimes(one, two),
    )
    if (gone.length > 0) {
      const ids = gone.map(({ id }) => id)
      await db.delete(scheduleException).where(inArray(scheduleException.id, ids))
    }
    if (added.length > 0) {
      await db.insert(scheduleException).values(added.map((row) => ({ pharmacyId, day, ...row })))
    }
    return gone.length + added.length > 0
  }
}
