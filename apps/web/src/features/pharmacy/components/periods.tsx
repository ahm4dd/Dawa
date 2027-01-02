import { TextInput } from '@mantine/core'
import { useRef } from 'react'

import { EMPTY, isOvernight } from '@/features/pharmacy/lib/hours'
import { useTexts } from '@/lib/i18n'

import type { OpenPeriod } from '@dawa/contracts'
import type { ReactNode } from 'react'

const field = { input: 'field', label: 'field__label' }

interface PeriodsProps {
  /** What they are, for whoever does not see where they stand. */
  readonly name: string
  readonly periods: readonly OpenPeriod[]
  readonly onChange: (periods: readonly OpenPeriod[]) => void
  /** P-35 */
  readonly most: number
  /** What the button says that adds one more. */
  readonly more: string
  /** The last one can only go away where having none is a possible answer. */
  readonly canBeEmpty?: boolean
}

/** From when until when, once or several times a day. */
export function Periods({
  name,
  periods,
  onChange,
  most,
  more,
  canBeEmpty = false,
}: PeriodsProps): ReactNode {
  const { t } = useTexts()
  const place = useRef<HTMLDivElement>(null)
  const change = (at: number, part: Partial<OpenPeriod>): void =>
    onChange(periods.map((each, index) => (index === at ? { ...each, ...part } : each)))
  return (
    <div ref={place} tabIndex={-1} className="periods" role="group" aria-label={name}>
      {periods.map((period, index) => (
        // The periods of a day have no other name than their place.
        // oxlint-disable-next-line react/no-array-index-key
        <div key={index} className="period" role="group" aria-label={`${name} ${index + 1}`}>
          <TextInput
            size="lg"
            type="time"
            classNames={field}
            label={t('schedule.from')}
            value={period.opensAt}
            onChange={({ currentTarget }) => change(index, { opensAt: currentTarget.value })}
          />
          <TextInput
            size="lg"
            type="time"
            classNames={field}
            label={t('schedule.until')}
            value={period.closesAt}
            onChange={({ currentTarget }) => change(index, { closesAt: currentTarget.value })}
          />
          <div className="period__foot">
            {isOvernight(period) ? <span className="soft">{t('schedule.nextDay')}</span> : null}
            {periods.length > 1 || canBeEmpty ? (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  onChange(periods.filter((_, at) => at !== index))
                  // The button goes away, and the keyboard would begin at the top again.
                  place.current?.focus()
                }}
              >
                {t('schedule.remove')}
              </button>
            ) : null}
          </div>
        </div>
      ))}
      {periods.length < most ? (
        <button type="button" className="text-button" onClick={() => onChange([...periods, EMPTY])}>
          {more}
        </button>
      ) : null}
    </div>
  )
}
