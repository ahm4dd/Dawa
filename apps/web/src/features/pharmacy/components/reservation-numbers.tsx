import { Loader } from '@mantine/core'

import { ErrorNotice } from '@/components/error-notice'
import { Section } from '@/components/section'
import { useReservationNumbers } from '@/features/pharmacy/hooks/use-pharmacy'
import { decided } from '@/features/pharmacy/lib/decided'
import { useTexts } from '@/lib/i18n'

import { NumberRow } from './number-row'
import { Share } from './share'

import type { Period } from '@/features/pharmacy/lib/period'
import type { ReactNode } from 'react'

const ENDS = ['collected', 'held', 'declined', 'lapsed', 'calledOff', 'otherwise'] as const

interface ReservationNumbersProps {
  readonly pharmacyId: string
  readonly period: Period
}

/** What became of the reservations (FR-PHA-040). Together, the lines are all that were made. */
export function ReservationNumbers({ pharmacyId, period }: ReservationNumbersProps): ReactNode {
  const { t } = useTexts()
  const { data, error } = useReservationNumbers(pharmacyId)
  const numbers = data?.[period]
  return (
    <Section title={t('numbers.reservations')}>
      <ErrorNotice error={error} />
      {!numbers && !error ? <Loader aria-label={t('app.loading')} /> : null}
      {numbers?.made === 0 ? <p className="soft">{t('numbers.noReservations')}</p> : null}
      {numbers && numbers.made > 0 ? (
        <>
          <Share
            part={numbers.setAside}
            all={decided(numbers)}
            label={t('numbers.setAside')}
            note={
              numbers.waiting > 0 ? t('staff.waitingToSetAside', { count: numbers.waiting }) : null
            }
          />
          <dl className="rows numbers">
            {ENDS.map((end) => (
              <NumberRow key={end} label={t(`numbers.${end}`)} value={String(numbers[end])} />
            ))}
          </dl>
        </>
      ) : null}
    </Section>
  )
}
