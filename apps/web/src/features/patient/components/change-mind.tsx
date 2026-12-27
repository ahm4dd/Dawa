import { useState } from 'react'

import { ConfirmSheet } from '@/components/confirm-sheet'
import { useCancel, useClose } from '@/features/patient/hooks/use-patient'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** Cancelling a reservation (FR-RES-017). */
export function CancelReservation({
  reservationId,
}: {
  readonly reservationId: string
}): ReactNode {
  const { t } = useTexts()
  const cancel = useCancel(reservationId)
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button type="button" className="quiet-link danger-link" onClick={() => setIsOpen(true)}>
        {t('patient.cancel')}
      </button>
      <ConfirmSheet
        title={t('patient.cancelAsk')}
        text={t('patient.cancelText')}
        yes={t('patient.cancelYes')}
        opened={isOpen}
        busy={cancel.isPending}
        error={cancel.error}
        onYes={() => cancel.mutate()}
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}

interface CloseRequestProps {
  readonly requestId: string
  /** Some medicines are reserved, and stay so. */
  readonly keeps: boolean
}

/** Closing a request while a medicine is not reserved yet (FR-REQ-040). */
export function CloseRequest({ requestId, keeps }: CloseRequestProps): ReactNode {
  const { t } = useTexts()
  const close = useClose(requestId)
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button type="button" className="quiet-link danger-link" onClick={() => setIsOpen(true)}>
        {t('patient.close')}
      </button>
      <ConfirmSheet
        title={t('patient.closeAsk')}
        text={[t('patient.closeText'), keeps ? t('patient.closeKeeps') : ''].join(' ').trim()}
        yes={t('patient.closeYes')}
        opened={isOpen}
        busy={close.isPending}
        error={close.error}
        onYes={() => close.mutate()}
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}
