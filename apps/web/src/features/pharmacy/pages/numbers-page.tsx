import { Loader, SegmentedControl } from '@mantine/core'
import { Navigate } from '@tanstack/react-router'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { RequestNumbers } from '@/features/pharmacy/components/request-numbers'
import { ReservationNumbers } from '@/features/pharmacy/components/reservation-numbers'
import { useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useSeesNumbers } from '@/features/pharmacy/hooks/use-sees-numbers'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { PERIODS } from '@/features/pharmacy/lib/period'
import { useTexts } from '@/lib/i18n'

import type { Period } from '@/features/pharmacy/lib/period'
import type { ReactNode } from 'react'

/** How this pharmacy is doing (UC-35). Switched off while the study runs (CR-39). */
export function NumbersPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const [period, setPeriod] = useState<Period>('week')
  const { error } = useProfile(id)
  const sees = useSeesNumbers(id)
  const settings = `/pharmacy/${number}/settings`
  if (sees === false) return <Navigate to={settings} replace />
  return (
    <Page title={t('numbers.title')} back={settings}>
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
      {/* Only the profile says whether the study still runs. */}
      {sees ? null : <ErrorNotice error={error} />}
      {sees || error ? null : <Loader aria-label={t('app.loading')} />}
      {/* Two halves: if one cannot be loaded, the other is still there. */}
      {sees ? (
        <>
          <RequestNumbers pharmacyId={id} period={period} />
          <ReservationNumbers pharmacyId={id} period={period} />
        </>
      ) : null}
      <p className="soft">{t('numbers.private')}</p>
    </Page>
  )
}
