import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { PharmacyFacts } from '@/components/pharmacy-facts'
import { Settings } from '@/components/settings'
import { useTexts } from '@/lib/i18n'

import { useCurrentPharmacy } from './current-pharmacy'
import { PauseSettings } from './pause'
import { useProfile } from './use-pharmacy'

import type { ReactNode } from 'react'

export function PharmacySettingsPage(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  const profile = useProfile(id)
  return (
    <Page title={t('pharmacy.name', { number })}>
      <ErrorNotice error={profile.error} />
      {profile.data ? (
        <>
          <PauseSettings pharmacyId={id} />
          <PharmacyFacts pharmacy={profile.data} />
        </>
      ) : null}
      <Settings steps={['how.staff1', 'how.staff2', 'how.staff3']} soundHint="sound.staff" />
    </Page>
  )
}
