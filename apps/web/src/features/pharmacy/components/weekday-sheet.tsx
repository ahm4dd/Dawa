import { Button } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Sheet } from '@/components/sheet'
import { HoursChoice } from '@/features/pharmacy/components/hours-choice'
import { HoursProblem } from '@/features/pharmacy/components/hours-problem'
import { useChangeHours } from '@/features/pharmacy/hooks/use-hours'
import { problemOf, sameHours, WEEK } from '@/features/pharmacy/lib/hours'
import { useLast } from '@/hooks/use-last'
import { useTexts } from '@/lib/i18n'

import type { Hours, Weekday } from '@/features/pharmacy/lib/hours'
import type { PharmacyHours } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface WeekdaySheetProps {
  readonly pharmacyId: string
  readonly schedule: PharmacyHours
  readonly weekday: Weekday | undefined
  readonly onClose: () => void
}

/** The usual hours of a weekday, and of others that are the same (FR-PHA-015). */
export function WeekdaySheet({ weekday, onClose, ...rest }: WeekdaySheetProps): ReactNode {
  const { t } = useTexts()
  // While the sheet leaves, it still says which day it was.
  const shown = useLast(weekday)
  return (
    <Sheet title={shown ? t(`day.${shown}`) : ''} opened={weekday !== undefined} onClose={onClose}>
      {shown ? <WeekdayForm key={shown} {...rest} weekday={shown} onDone={onClose} /> : null}
    </Sheet>
  )
}

interface WeekdayFormProps extends Pick<WeekdaySheetProps, 'pharmacyId' | 'schedule'> {
  readonly weekday: Weekday
  readonly onDone: () => void
}

function WeekdayForm({ pharmacyId, schedule, weekday, onDone }: WeekdayFormProps): ReactNode {
  const { t } = useTexts()
  const change = useChangeHours(pharmacyId)
  // Until somebody touches it, it follows the server.
  const [typed, setTyped] = useState<Hours>()
  const [others, setOthers] = useState<readonly Weekday[]>([])
  const now = (day: Weekday): Hours => schedule.week[day - 1] ?? []
  const hours = typed ?? now(weekday)
  const problem = problemOf(hours, schedule.periodsPerDay)
  const weekdays = [weekday, ...others]
  const isNew = weekdays.some((day) => !sameHours(now(day), hours))
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (problem === null && isNew) {
          change.mutate({ weekdays, hours: [...(hours ?? [])] }, { onSuccess: onDone })
        }
      }}
    >
      <HoursChoice
        label={t('pharmacy.hours')}
        choices={['times', 'wholeDay', 'closed']}
        hours={hours}
        onChange={setTyped}
        most={schedule.periodsPerDay}
      />
      <p className="field__label">{t('schedule.also')}</p>
      <div className="kinds" role="group" aria-label={t('schedule.also')}>
        {WEEK.filter((day) => day !== weekday).map((day) => (
          <button
            key={day}
            type="button"
            className="kind"
            aria-pressed={others.includes(day)}
            onClick={() =>
              setOthers(
                others.includes(day) ? others.filter((each) => each !== day) : [...others, day],
              )
            }
          >
            {t(`day.${day}`)}
          </button>
        ))}
      </div>
      <HoursProblem problem={problem} most={schedule.periodsPerDay} />
      <ErrorNotice error={change.error} />
      <Button
        size="lg"
        type="submit"
        loading={change.isPending}
        disabled={problem !== null || !isNew}
      >
        {t('details.save')}
      </Button>
    </form>
  )
}
