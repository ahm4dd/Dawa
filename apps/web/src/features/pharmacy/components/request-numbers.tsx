import { Loader } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Section } from '@/components/section'
import { useRequestNumbers } from '@/features/pharmacy/hooks/use-pharmacy'
import { useTexts } from '@/lib/i18n'

import { NumberRow } from './number-row'
import { Share } from './share'

import type { Period } from '@/features/pharmacy/lib/period'
import type { ReactNode } from 'react'

interface RequestNumbersProps {
  readonly pharmacyId: string
  readonly period: Period
}

/** How the pharmacy answers (FR-PHA-040). */
export function RequestNumbers({ pharmacyId, period }: RequestNumbersProps): ReactNode {
  const { t } = useTexts()
  const { data, error } = useRequestNumbers(pharmacyId)
  const numbers = data?.[period]
  const usual = (seconds: number): string =>
    seconds < 60
      ? t('numbers.underMinute')
      : t('numbers.minutes', { minutes: Math.round(seconds / 60) })
  return (
    <Section title={t('numbers.requests')}>
      <ErrorNotice error={error} />
      {!numbers && !error ? <Loader aria-label={t('app.loading')} /> : null}
      {numbers?.received === 0 ? <p className="soft">{t('numbers.noRequests')}</p> : null}
      {numbers && numbers.received > 0 ? (
        <>
          <Share
            part={numbers.answered}
            all={numbers.received - numbers.waiting}
            label={t('numbers.answered')}
            note={numbers.waiting > 0 ? t('numbers.stillWait', { count: numbers.waiting }) : null}
          />
          {numbers.answered + numbers.waiting < numbers.received ? (
            <p className="soft">{t('numbers.unanswered')}</p>
          ) : null}
          {numbers.secondsToAnswer === null ? null : (
            <dl className="rows numbers">
              <NumberRow label={t('numbers.time')} value={usual(numbers.secondsToAnswer)} />
              <NumberRow
                label={t('numbers.yes')}
                value={t('numbers.ofAll', { part: numbers.positive, all: numbers.answers })}
              />
            </dl>
          )}
        </>
      ) : null}
    </Section>
  )
}
