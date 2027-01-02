import { ErrorNotice } from '@/components/error-notice'
import { Page } from '@/components/page'
import { AlertDeviceList } from '@/features/pharmacy/components/alert-device-list'
import { AlertsHere } from '@/features/pharmacy/components/alerts-here'
import { useAlertDevices } from '@/features/pharmacy/hooks/use-alert-devices'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** On which devices the person gets alerts, for every pharmacy at which they work (CR-37). */
export function AlertDevicesPage(): ReactNode {
  const { t } = useTexts()
  const { number } = useCurrentPharmacy()
  const { data, error } = useAlertDevices()
  return (
    <Page title={t('push.title')} back={`/pharmacy/${number}/settings`}>
      <ErrorNotice error={error} />
      {data ? (
        <>
          <AlertsHere serverKey={data.serverKey} here={data.here} />
          <p className="soft">{t('push.rings')}</p>
          <p className="soft">{t('push.private')}</p>
          {data.devices.length > 0 ? (
            <AlertDeviceList devices={data.devices} hereId={data.here?.id} />
          ) : null}
        </>
      ) : null}
    </Page>
  )
}
