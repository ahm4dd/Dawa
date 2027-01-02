import { Button, Checkbox } from '@mantine/core'
import { useState } from 'react'

import { CODE_LENGTH, CodeInput } from '@/components/code-input'
import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { Quantity } from '@/components/quantity'
import { RecallWarning } from '@/components/recall-warning'
import { canScan, ScanCode } from '@/features/pharmacy/components/scan-code'
import { useCollect, useLookUp, useNotHandedOver } from '@/features/pharmacy/hooks/use-pharmacy'
import { COUNTER_REASONS } from '@/features/pharmacy/lib/reasons'
import { useSecondTap } from '@/hooks/use-second-tap'
import { ApiError } from '@/lib/api'
import { useTexts } from '@/lib/i18n'
import { isRecalled } from '@/lib/recalls'

import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

/** Always the same function, so it runs only when the text appears and never takes the focus back. */
const focusOn = (text: HTMLElement | null): void => text?.focus()

const recallsOf = (medicine: Medicine): string[] => (medicine.recalls ?? []).map(({ id }) => id)

/** The sixth letter checks the code. The medicine and the button then appear in the same place. */
export function Pickup({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const [code, setCode] = useState('')
  const lookUp = useLookUp(pharmacyId)
  const collect = useCollect(pharmacyId)
  const notHandedOver = useNotHandedOver(pharmacyId)
  const isBusy = collect.isPending || notHandedOver.isPending
  const [isRefusing, setIsRefusing] = useState(false)
  /** The recalls for which somebody has checked the packs (FR-ADM-044). */
  const [checked, setChecked] = useState<readonly string[]>([])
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
    setChecked([])
    setIsRefusing(false)
    setIsTypingNext(false)
    lookUp.reset()
  }

  const type = (next: string): void => {
    if (next === code) return
    setCode(next)
    setChecked([])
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
    const recalls = found.medicines.flatMap(({ medicine }) => recallsOf(medicine))
    const mustCheck = recalls.some((id) => !checked.includes(id))
    // Then there is nothing to hand over, and nothing to confirm (CR-40).
    const isNothingLeft = found.medicines.every(({ medicine }) => isRecalled(medicine))
    return (
      <div className="pickup">
        <p role="status">
          {t(
            isNothingLeft
              ? 'staff.allRecalled'
              : recalls.length > 0
                ? 'staff.readRecall'
                : 'staff.handOver',
          )}
        </p>
        {found.medicines.map(({ medicine, packs }, index) => (
          // Two names can mean the same medicine, so the place is the key.
          // oxlint-disable-next-line react/no-array-index-key
          <div key={index} className="card card--line enter">
            <MedicineName medicine={medicine} />
            <Quantity packs={packs} size={34} />
            {recallsOf(medicine).length > 0 ? (
              <div className="pickup__recall">
                <RecallWarning
                  medicine={medicine}
                  all="recall.counterAll"
                  some="recall.counterSome"
                />
                {isNothingLeft ? null : (
                  <Checkbox
                    size="md"
                    label={t(isRecalled(medicine) ? 'recall.stays' : 'recall.checked')}
                    checked={recallsOf(medicine).every((id) => checked.includes(id))}
                    disabled={isBusy}
                    onChange={({ currentTarget }) => {
                      const these = recallsOf(medicine)
                      const others = checked.filter((id) => !these.includes(id))
                      setChecked(currentTarget.checked ? [...others, ...these] : others)
                    }}
                  />
                )}
              </div>
            ) : null}
          </div>
        ))}
        <ErrorNotice error={collect.error} />
        {isNothingLeft ? null : (
          <Button
            className="pickup__done"
            size="xl"
            fullWidth
            autoFocus={recalls.length === 0}
            loading={collect.isPending}
            disabled={isBusy || isTooSoon || mustCheck}
            onClick={() =>
              collect.mutate(
                { reservationId: found.reservationId, code, checkedRecalls: recalls },
                {
                  onSuccess: startOver,
                  // It was recalled while the patient was standing here. Now the page shows it.
                  onError: (error) => {
                    if (error instanceof ApiError && error.code === 'recall-unchecked') {
                      // A tick was about the recalls of before, and may now mean something else.
                      setChecked([])
                      lookUp.mutate(code)
                    }
                  },
                },
              )
            }
          >
            {t('staff.collected')}
          </Button>
        )}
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
