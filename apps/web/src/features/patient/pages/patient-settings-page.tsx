import { Page } from '@/components/page'
import { Settings } from '@/components/settings'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

export function PatientSettingsPage(): ReactNode {
  const { t } = useTexts()
  return (
    <Page title={t('settings.title')}>
      <Settings
        steps={['how.patient1', 'how.patient2', 'how.patient3']}
        soundHint="sound.patient"
      />
    </Page>
  )
}
