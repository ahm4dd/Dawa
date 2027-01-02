import { Loader } from '@mantine/core'
import { Navigate } from '@tanstack/react-router'

import { ErrorNotice } from '@/components/error-notice'
import { Numbers } from '@/components/numbers/numbers'
import { Page } from '@/components/page'
import { useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useSeesNumbers } from '@/features/pharmacy/hooks/use-sees-numbers'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** How this pharmacy is doing (UC-35). Switched off while the study runs (CR-39). */
export function NumbersPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const { error } = useProfile(id)
  const sees = useSeesNumbers(id)
  const settings = `/pharmacy/${number}/settings`
  if (sees === false) return <Navigate to={settings} replace />
  return (
    <Page title={t('numbers.title')} back={settings}>
      {/* Only the profile says whether the study still runs. */}
      {sees ? <Numbers pharmacyId={id} /> : <ErrorNotice error={error} />}
      {sees || error ? null : <Loader aria-label={t('app.loading')} />}
      <p className="soft">{t('numbers.private')}</p>
    </Page>
  )
}
