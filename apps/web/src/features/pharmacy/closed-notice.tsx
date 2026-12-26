import { Notice } from '@/components/notice'
import { openingText } from '@/components/opening'
import { useTexts } from '@/lib/i18n'
import { openingAt } from '@/lib/opening'
import { useNow } from '@/lib/use-now'

import { useProfile } from './use-pharmacy'

import type { ReactNode } from 'react'

/** Why no new requests arrive (INV-01). What has begun before can still be finished. */
export function ClosedNotice({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const now = useNow()
  const profile = useProfile(pharmacyId).data
  if (!profile || openingAt(profile.openings, now).isOpen) return null
  return (
    <Notice>
      {openingText(profile, now, t)}. {t('staff.closedNow')}
    </Notice>
  )
}
