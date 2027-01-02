import { Button, TextInput } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Notice } from '@/components/notice'
import { Sheet } from '@/components/sheet'
import { HoursChoice } from '@/features/pharmacy/components/hours-choice'
import { Periods } from '@/features/pharmacy/components/periods'
import { useChangeHours } from '@/features/pharmacy/hooks/use-hours'
import { problemOf, sameHours } from '@/features/pharmacy/lib/hours'
import { useLast } from '@/hooks/use-last'
import { useNow } from '@/hooks/use-now'
import { dateKey, day as written, weekdayOf } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { Hours } from '@/features/pharmacy/lib/hours'
import type { PharmacyHours } from '@dawa/contracts'
import type { ReactNode } from 'react'

const DAY_MS = 24 * 60 * 60_000
/** So far ahead does the server take a date. */
const DAYS_AHEAD = 366

interface DateSheetProps {
  readonly pharmacyId: string
  readonly schedule: PharmacyHours
  /** `YYYY-MM-DD`, or empty for a date that is still to be chosen. */
  readonly date: string | undefined
  readonly onClose: () => void
}

/** One date that is not as usual: a holiday, other hours, or a night duty (FR-PHA-016). */
export function DateSheet({ date, onClose, ...rest }: DateSheetProps): ReactNode {
  const { t } = useTexts()
  // While the sheet leaves, it still says which date it was.
  const shown = useLast(date)
  const title = shown
    ? `${t(`day.${weekdayOf(new Date(shown))}`)} ${written(shown)}`
    : t('schedule.addDate')
  return (
    <Sheet title={title} opened={date !== undefined} onClose={onClose}>
      {shown === undefined ? null : (
        <DateForm key={shown} {...rest} date={shown} onDone={onClose} />
      )}
    </Sheet>
  )
}

interface DateFormProps extends Pick<DateSheetProps, 'pharmacyId' | 'schedule'> {
  readonly date: string
  readonly onDone: () => void
}

function DateForm({ pharmacyId, schedule, date, onDone }: DateFormProps): ReactNode {
  const { t } = useTexts()
  const now = useNow()
  const change = useChangeHours(pharmacyId)
  const [chosen, setChosen] = useState(date)
  // Until somebody touches them, both follow the server, also for another date.
  const [typed, setTyped] = useState<{ hours?: Hours; duty?: NonNullable<Hours> }>({})
  const stored = schedule.days.find(({ day }) => day === chosen)
  const usual = stored?.hours ?? null
  const hours = typed.hours === undefined ? usual : typed.hours
  const duty = typed.duty ?? stored?.duty ?? []
  const problems = [problemOf(hours), problemOf(duty)]
  const isOtherHours = !sameHours(usual, hours)
  const isOtherDuty = !sameHours(stored?.duty ?? [], duty)
  const isReady = chosen !== '' && problems.every((each) => each === null)
  const [first, last] = [now, new Date(now.getTime() + DAYS_AHEAD * DAY_MS)].map((moment) =>
    dateKey(moment),
  )
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (!isReady) return
        change.mutate(
          {
            day: chosen,
            ...(isOtherHours && { hours: hours && [...hours] }),
            ...(isOtherDuty && { duty: [...duty] }),
          },
          { onSuccess: onDone },
        )
      }}
    >
      {date ? null : (
        <TextInput
          size="lg"
          type="date"
          min={first}
          max={last}
          classNames={{ input: 'field', label: 'field__label' }}
          label={t('schedule.date')}
          value={chosen}
          onChange={({ currentTarget }) => setChosen(currentTarget.value)}
        />
      )}
      <HoursChoice
        label={t('pharmacy.hours')}
        choices={['usual', 'closed', 'wholeDay', 'times']}
        hours={hours}
        onChange={(wanted) => setTyped({ ...typed, hours: wanted })}
        most={schedule.periodsPerDay}
      />
      <p className="field__label">{t('schedule.duty')}</p>
      <p className="soft">{t('schedule.dutyHint')}</p>
      <Periods
        periods={duty}
        onChange={(wanted) => setTyped({ ...typed, duty: wanted })}
        most={schedule.periodsPerDay}
        more={t('schedule.addDuty')}
        canBeEmpty
      />
      {problems.includes('overlap') ? (
        <Notice kind="problem">{t('schedule.overlap')}</Notice>
      ) : null}
      <ErrorNotice error={change.error} />
      <Button
        size="lg"
        type="submit"
        loading={change.isPending}
        disabled={!isReady || !(isOtherHours || isOtherDuty)}
      >
        {t('details.save')}
      </Button>
    </form>
  )
}
