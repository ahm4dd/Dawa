import { Button } from '@mantine/core'
import { useState } from 'react'

import { CODE_LENGTH, CodeInput } from '@/components/code-input'
import { ErrorNotice } from '@/components/error-notice'
import { MedicineName } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { Quantity } from '@/components/quantity'
import { useCollect, useLookUp } from '@/features/pharmacy/hooks/use-pharmacy'
import { useTexts } from '@/lib/i18n'

import type { ReactNode } from 'react'

/** The sixth letter checks the code. The medicine and the button then appear in the same place. */
export function Pickup({ pharmacyId }: { readonly pharmacyId: string }): ReactNode {
  const { t } = useTexts()
  const [code, setCode] = useState('')
  const lookUp = useLookUp(pharmacyId)
  const collect = useCollect(pharmacyId)
  const found = lookUp.data

  const startOver = (): void => {
    setCode('')
    lookUp.reset()
  }

  const type = (next: string): void => {
    if (next === code) return
    setCode(next)
    lookUp.reset()
    collect.reset()
    if (next.length === CODE_LENGTH) lookUp.mutate(next)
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
          onClick={() =>
            collect.mutate({ reservationId: found.reservationId, code }, { onSuccess: startOver })
          }
        >
          {t('staff.collected')}
        </Button>
        <Button variant="default" onClick={startOver}>
          {t('app.back')}
        </Button>
      </div>
    )
  }
  return (
    <div className="pickup">
      {collect.isSuccess ? <Notice kind="good">{t('staff.done')}</Notice> : null}
      <p>{t('staff.code')}</p>
      <CodeInput
        label={t('staff.code')}
        value={code}
        wrong={lookUp.isError}
        busy={lookUp.isPending}
        onChange={type}
      />
      {lookUp.isError ? (
        <ErrorNotice error={lookUp.error} />
      ) : (
        <p className="soft">{t('staff.codeHint')}</p>
      )}
    </div>
  )
}
