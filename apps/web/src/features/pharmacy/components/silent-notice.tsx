import { pharmacyAlerts } from '@dawa/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import { Icon } from '@/components/icon'
import { useCurrentPharmacy } from '@/features/pharmacy/lib/current-pharmacy'
import { get } from '@/lib/api'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** Whoever reads this sees the requests. The next one comes when nobody looks (FR-PHA-037). */
export function SilentNotice(): ReactNode {
  const { t } = useTexts()
  const { id, number } = useCurrentPharmacy()
  // Without an answer there is nothing to say: the requests on the page have an error of their own.
  const { data } = useQuery({
    queryKey: ['pharmacy', id, 'alerts'],
    queryFn: async () => get(`/v1/pharmacies/${id}/alerts`, pharmacyAlerts),
  })
  if (data?.reach !== 'silent' && data?.reach !== 'none') return null
  const isSilent = data.reach === 'silent'
  return (
    <div role="status">
      <Link
        to="/pharmacy/$number/settings/alerts"
        params={{ number: String(number) }}
        className="notice enter"
        data-kind={isSilent ? 'problem' : 'plain'}
      >
        {isSilent ? <Icon name="warning" /> : null}
        <p>{t(isSilent ? 'staff.silent' : 'staff.noDevices')}</p>
        <Icon name="next" size={20} />
      </Link>
    </div>
  )
}
