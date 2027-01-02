import { Notice } from '@/components/notice'
import { openingText } from '@/components/opening'
import { useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { useNow } from '@/hooks/use-now'
import { useTexts } from '@/lib/i18n'
import { openingAt } from '@/lib/opening'

import type { ReactNode } from 'react'

/** Why no new requests arrive (INV-01). What has begun before can still be finished. */
export function ClosedNotice({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const now = useNow()
  const profile = useProfile(pharmacyId).data
  if (!profile || openingAt(profile.openings, now).isOpen) return null
  return (
    <Notice>
      {profile.openings.length === 0
        ? t('staff.noHours')
        : `${openingText(profile, now, t)}. ${t('staff.closedNow')}`}
    </Notice>
  )
}
