import { Navigate } from '@tanstack/react-router'

import { Page } from '@/components/page'
import { Team } from '@/components/people/team'
import { useTexts } from '@/lib/i18n'

import { useCurrentPharmacy, useMay } from './current-pharmacy'

import type { ReactNode } from 'react'

/** Only for the owner. The server checks it again for every step. */
export function StaffPage(): ReactNode {
  const { t } = useTexts()
  const pharmacy = useCurrentPharmacy()
  const settings = `/pharmacy/${pharmacy.number}/settings`
  if (!useMay('staff.manage')) return <Navigate to={settings} replace />
  return (
    <Page title={t('team.title')} back={settings}>
      <Team pharmacy={pharmacy} />
    </Page>
  )
}
