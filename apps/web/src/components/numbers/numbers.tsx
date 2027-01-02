import { SegmentedControl } from '@mantine/core'
import { useState } from 'react'

import { useTexts } from '@/lib/i18n'
import { PERIODS } from '@/lib/period'

import { RequestNumbers } from './request-numbers'
import { ReservationNumbers } from './reservation-numbers'

import type { Period } from '@/lib/period'
import type { ReactNode } from 'react'

/** How a pharmacy is doing, the same for its own people and for administrators (FR-PHA-041). */
export function Numbers({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const [period, setPeriod] = useState<Period>('week')
  return (
    <>
      <SegmentedControl
        fullWidth
        radius="xl"
        aria-label={t('numbers.period')}
        classNames={{ root: 'segments', indicator: 'segments__drop', label: 'segments__label' }}
        transitionDuration={420}
        transitionTimingFunction="var(--spring)"
        value={period}
        onChange={setPeriod}
        data={Object.entries(PERIODS).map(([value, days]) => ({
          value: value as Period,
          label: t('numbers.days', { days }),
        }))}
      />
      {/* Two halves: if one cannot be loaded, the other is still there. */}
      <RequestNumbers pharmacyId={pharmacyId} period={period} />
      <ReservationNumbers pharmacyId={pharmacyId} period={period} />
    </>
  )
}
