import { useNow } from '@/hooks/use-now'
import { dateKey, dayAndMonth, time, weekdayOf } from '@/lib/format'
import { useTexts } from '@/lib/i18n'
import { openingAt, weekFrom } from '@/lib/opening'

import { Icon } from './icon'

import type { Texts } from '@/lib/i18n'
import type { DayPart } from '@/lib/opening'
import type { PharmacyDetails } from '@dawa/contracts'
import type { ReactNode } from 'react'

type Props = Pick<PharmacyDetails, 'openings'>

const DAY_MS = 24 * 60 * 60_000
const NEXT_DAYS = 6

/** "Open until 22:00", or "Closed, opens Sunday 08:00". */
export function openingText({ openings }: Props, now: Date, t: Texts['t']): string {
  const { isOpen, changesAt } = openingAt(openings, now)
  if (changesAt === null) return t(isOpen ? 'pharmacy.openAlways' : 'pharmacy.closedNow')
  const change = new Date(changesAt)
  const days = (change.getTime() - now.getTime()) / DAY_MS
  // At 23:00, "until 02:00" is clear, but "opens at 08:00" could be today.
  const isClear = dateKey(change) === dateKey(now) || (isOpen && days < 1)
  if (isClear) {
    return t(isOpen ? 'pharmacy.openUntil' : 'pharmacy.opensAt', { time: time(changesAt) })
  }
  return t(isOpen ? 'pharmacy.openUntilDay' : 'pharmacy.opensOnDay', {
    day: days < NEXT_DAYS ? t(`day.${weekdayOf(change)}`) : dayAndMonth(change),
    time: time(changesAt),
  })
}

export function OpeningState({ openings }: Props): ReactNode {
  const { t } = useTexts()
  const now = useNow()
  return (
    <span className="opening" data-open={openingAt(openings, now).isOpen}>
      {openingText({ openings }, now, t)}
    </span>
  )
}

export function HoursPart({ from, until }: DayPart): ReactNode {
  const { t } = useTexts()
  if (from && until) {
    return (
      <bdi dir="ltr">
        {from} – {until}
      </bdi>
    )
  }
  if (from) return t('hours.from', { time: from })
  return until ? t('hours.until', { time: until }) : t('hours.wholeDay')
}

/** Today's hours, and the coming week when it is touched. Holidays and night duty are in it. */
export function OpeningWeek({ openings }: Props): ReactNode {
  const { t } = useTexts()
  const week = weekFrom(openings, useNow()).map(({ day, parts }) => ({
    day,
    name: t(`day.${weekdayOf(new Date(day))}`),
    hours:
      parts.length > 0
        ? parts.map((part, index) => (
            // The parts of a day have no other name than their place.
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index}>
              <HoursPart {...part} />
            </span>
          ))
        : t('hours.closed'),
  }))
  const [today] = week
  return (
    <details className="week">
      <summary className="row">
        <span className="soft">{t('pharmacy.hours')}</span>
        <span className="week__hours">{today?.hours}</span>
        <Icon name="down" size={18} />
      </summary>
      <dl>
        {week.map(({ day, name, hours }, index) => (
          <div key={day} data-today={index === 0}>
            <dt>{index === 0 ? t('day.today') : name}</dt>
            <dd className="week__hours">{hours}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
