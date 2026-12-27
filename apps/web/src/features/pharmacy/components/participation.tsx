import { Notice } from '@/components/notice'
import { useProfile } from '@/features/pharmacy/hooks/use-pharmacy'
import { day } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { PharmacyProfile } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'
import type { ReactNode } from 'react'

const STANDINGS = {
  'waiting': 'standing.waiting',
  'refused': 'standing.refused',
  'licence-ended': 'standing.licenceEnded',
  'suspended': 'standing.suspended',
  'left': 'standing.left',
} as const satisfies Record<Exclude<PharmacyProfile['participation'], 'active'>, MessageKey>

const REASONS = {
  'licence-problem': 'reason.licenceProblem',
  'owner-request': 'reason.ownerRequest',
  'safety': 'reason.safety',
  'other': 'reason.other',
} as const satisfies Record<
  Exclude<NonNullable<PharmacyProfile['reason']>, 'licence-ended'>,
  MessageKey
>

/** Whether the pharmacy is asked and can answer. The server decides; until it has answered, yes. */
export const useTakesPart = (pharmacyId: string): boolean =>
  (useProfile(pharmacyId).data?.participation ?? 'active') === 'active'

/** Why no requests arrive (FR-PHA-006), or that they will soon stop arriving (FR-PHA-009). */
export function ParticipationNotice({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const profile = useProfile(pharmacyId).data
  if (!profile) return null
  const { participation, reason, licenceEndsOn } = profile
  if (participation === 'active') {
    return licenceEndsOn ? (
      <Notice kind="problem">{t('standing.licenceEnds', { date: day(licenceEndsOn) })}</Notice>
    ) : null
  }
  return (
    <Notice kind={participation === 'waiting' ? 'plain' : 'problem'}>
      {t(STANDINGS[participation])}
      {reason && reason !== 'licence-ended' ? ` ${t(REASONS[reason])}` : null}
    </Notice>
  )
}
