import { Button } from '@mantine/core'
import { useState } from 'react'

import { CODE_LENGTH, CodeInput } from '@/components/code-input'
import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { Quantity } from '@/components/quantity'
import { canScan, ScanCode } from '@/features/pharmacy/components/scan-code'
import { useCollect, useLookUp, useNotHandedOver } from '@/features/pharmacy/hooks/use-pharmacy'
import { COUNTER_REASONS } from '@/features/pharmacy/lib/reasons'
import { useSecondTap } from '@/hooks/use-second-tap'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** Always the same function, so it runs only when the text appears and never takes the focus back. */
const focusOn = (text: HTMLElement | null): void => text?.focus()

/** The sixth letter checks the code. The medicine and the button then appear in the same place. */
export function Pickup({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const [code, setCode] = useState('')
  const lookUp = useLookUp(pharmacyId)
  const collect = useCollect(pharmacyId)
  const notHandedOver = useNotHandedOver(pharmacyId)
  const isBusy = collect.isPending || notHandedOver.isPending
  const [isRefusing, setIsRefusing] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  /** After a tap in the scanner, the next thing is typing. */
  const [isTypingNext, setIsTypingNext] = useState(false)
  // One tap on a reason ends it for good, and the reasons come where the other buttons were.
  const { isTooSoon, begin } = useSecondTap()
  const turnTo = (refusing: boolean): void => {
    begin()
    setIsRefusing(refusing)
  }
  const found = lookUp.data

  const startOver = (): void => {
    setCode('')
    setIsRefusing(false)
    setIsTypingNext(false)
    lookUp.reset()
  }

  const type = (next: string): void => {
    if (next === code) return
    setCode(next)
    lookUp.reset()
    collect.reset()
    notHandedOver.reset()
    if (next.length === CODE_LENGTH) lookUp.mutate(next)
  }

  // In the place of the other buttons: a menu would be glass on glass.
  if (found && isRefusing) {
    return (
      <div className="pickup">
        <p role="status" tabIndex={-1} ref={focusOn}>
          {t('staff.whyNot')}
        </p>
        <ErrorNotice error={notHandedOver.error} />
        {COUNTER_REASONS.map(({ reason, text }) => (
          <Button
            key={reason}
            size="lg"
            variant="default"
            disabled={isBusy || isTooSoon}
            onClick={() =>
              notHandedOver.mutate(
                { reservationId: found.reservationId, code, reason },
                { onSuccess: startOver },
              )
            }
          >
            {t(text)}
          </Button>
        ))}
        <Button variant="default" disabled={isBusy || isTooSoon} onClick={() => turnTo(false)}>
          {t('app.back')}
        </Button>
      </div>
    )
  }
  if (found) {
    return (
      <div className="pickup">
        <p role="status">{t('staff.handOver')}</p>
        {found.medicines.map(({ medicine, packs }) => (
          <div key={medicine.id} className="card card--line enter">
            <MedicineName medicine={medicine} />
            <Quantity packs={packs} size={34} />
          </div>
        ))}
        <ErrorNotice error={collect.error} />
        <Button
          className="pickup__done"
          size="xl"
          fullWidth
          autoFocus
          loading={collect.isPending}
          disabled={isBusy || isTooSoon}
          onClick={() =>
            collect.mutate({ reservationId: found.reservationId, code }, { onSuccess: startOver })
          }
        >
          {t('staff.collected')}
        </Button>
        <Button size="lg" variant="default" disabled={isBusy} onClick={() => turnTo(true)}>
          {t('staff.notHandedOver')}
        </Button>
        <Button variant="default" disabled={isBusy} onClick={startOver}>
          {t('app.back')}
        </Button>
      </div>
    )
  }
  // In the place of the field, because the pickup can already be in a sheet.
  if (isScanning) {
    return (
      <div className="pickup">
        <ScanCode
          onCode={(scanned) => {
            setIsScanning(false)
            setIsTypingNext(true)
            type(scanned)
          }}
          onType={() => {
            setIsScanning(false)
            setIsTypingNext(true)
          }}
          onIdle={() => setIsScanning(false)}
        />
      </div>
    )
  }
  return (
    <div className="pickup">
      {collect.isSuccess ? <Notice kind="good">{t('staff.done')}</Notice> : null}
      {notHandedOver.isSuccess ? <Notice>{t('staff.putBack')}</Notice> : null}
      <p>{t('staff.code')}</p>
      <CodeInput
        label={t('staff.code')}
        value={code}
        wrong={lookUp.isError}
        busy={lookUp.isPending}
        autoFocus={isTypingNext}
        onChange={type}
      />
      {lookUp.isError ? (
        <ErrorNotice error={lookUp.error} />
      ) : (
        <p className="soft">{t('staff.codeHint')}</p>
      )}
      {canScan() ? (
        <Button
          size="lg"
          variant="default"
          disabled={lookUp.isPending}
          onClick={() => {
            startOver()
            setIsScanning(true)
          }}
        >
          {t('staff.scan')}
        </Button>
      ) : null}
    </div>
  )
}
