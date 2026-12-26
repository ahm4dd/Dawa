import { Page } from '@/components/page'
import { Settings } from '@/components/settings'
import { useTexts } from '@/lib/i18n'

import { useCurrentPharmacy } from './current-pharmacy'

import type { ReactNode } from 'react'

export function PharmacySettingsPage(): ReactNode {
  const { t } = useTexts()
  const { number } = useCurrentPharmacy()
  return (
    <Page title={t('pharmacy.name', { number })}>
      <Settings steps={['how.staff1', 'how.staff2', 'how.staff3']} />
    </Page>
  )
}
