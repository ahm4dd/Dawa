import { Menu } from '@mantine/core'
import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { GlassMenu } from '@/components/glass-menu'
import { useCallOff } from '@/features/pharmacy/hooks/use-pharmacy'
import { HOLD_REASONS } from '@/features/pharmacy/lib/reasons'
import { useTexts } from '@/lib/i18n'

import type { DeclineBody } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface CallOffProps {
  readonly pharmacyId: string
  readonly reservationId: string
}

/** It is set aside, and the pharmacy cannot keep it after all (FR-RES-020). */
export function CallOff({ pharmacyId, reservationId }: CallOffProps): ReactNode {
  const { t } = useTexts()
  const callOff = useCallOff(pharmacyId, reservationId)
  const [reason, setReason] = useState<DeclineBody['reason']>()
  return (
    <>
      <GlassMenu
        target={
          <button type="button" className="quiet-link danger-link">
            {t('staff.cannotKeep')}
          </button>
        }
      >
        {HOLD_REASONS.map(({ reason: each, text }) => (
          <Menu.Item key={each} onClick={() => setReason(each)}>
            {t(text)}
          </Menu.Item>
        ))}
      </GlassMenu>
      <ConfirmSheet
        title={t('staff.callOffAsk')}
        text={t('staff.callOffText')}
        yes={t('staff.callOffYes')}
        opened={reason !== undefined}
        busy={callOff.isPending}
        error={callOff.error}
        onYes={() => reason && callOff.mutate(reason)}
        onClose={() => setReason(undefined)}
      />
    </>
  )
}
