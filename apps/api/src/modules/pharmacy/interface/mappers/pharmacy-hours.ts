import type { Period, Schedule } from '@/modules/pharmacy/domain/policies/hours.js'
import type { PharmacyHours } from '@dawa/contracts'

const toPeriods = (periods: readonly Period[]): PharmacyHours['week'][number] =>
  periods.map(({ opensAt, closesAt }) => ({ opensAt, closesAt }))

export const toPharmacyHours = ({
  week,
  days,
  periodsPerDay,
}: Schedule & { readonly periodsPerDay: number }): PharmacyHours => ({
  week: week.map((periods) => toPeriods(periods)),
  days: days.map(({ day, hours, duty }) => ({
    day,
    hours: hours && toPeriods(hours),
    duty: toPeriods(duty),
  })),
  periodsPerDay,
})
