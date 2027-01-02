import { Outlet } from '@tanstack/react-router'

import { Frame } from '@/components/frame'
import { TabBar } from '@/components/tab-bar'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** For the research team: who may take part. */
export function AdminApp(): ReactNode {
  const { t } = useTexts()
  return (
    <Frame>
      <Outlet />
      <TabBar
        label={t('account.kind.admin')}
        tabs={[
          {
            to: '/admin/overview',
            label: t('overview.title'),
            icon: 'activity',
            also: '/admin/people',
          },
          { to: '/admin/pharmacies', label: t('admin.pharmacies'), icon: 'pharmacy' },
          { to: '/admin/medicines', label: t('admin.medicines'), icon: 'prescription' },
          { to: '/admin/settings', label: t('settings.title'), icon: 'settings' },
        ]}
      />
    </Frame>
  )
}
