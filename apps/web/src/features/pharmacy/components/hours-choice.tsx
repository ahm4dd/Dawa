import { useState } from 'react'

import { Periods } from '@/features/pharmacy/components/periods'
import { choiceOf, startOf } from '@/features/pharmacy/lib/hours'
import { useTexts } from '@/lib/i18n'

import type { Choice, Hours } from '@/features/pharmacy/lib/hours'
import type { ReactNode } from 'react'

interface HoursChoiceProps {
  readonly label: string
  readonly choices: readonly Choice[]
  readonly hours: Hours
  readonly onChange: (hours: Hours) => void
  /** P-35 */
  readonly most: number
}

/** Closed, 24 hours, or from when until when. */
export function HoursChoice({
  label,
  choices,
  hours,
  onChange,
  most,
}: HoursChoiceProps): ReactNode {
  const { t } = useTexts()
  // Whoever types midnight twice still wants to type: the fields must not go away under them.
  const [picked, setPicked] = useState<Choice>()
  const chosen = picked ?? choiceOf(hours)
  return (
    <>
      <div className="kinds" role="group" aria-label={label}>
        {choices.map((choice) => (
          <button
            key={choice}
            type="button"
            className="kind"
            aria-pressed={choice === chosen}
            onClick={() => {
              if (choice === chosen) return
              setPicked(choice)
              onChange(startOf(choice))
            }}
          >
            {t(`schedule.${choice}`)}
          </button>
        ))}
      </div>
      {chosen === 'times' ? (
        <Periods
          name={label}
          periods={hours ?? []}
          onChange={onChange}
          most={most}
          more={t('schedule.more')}
        />
      ) : null}
    </>
  )
}
