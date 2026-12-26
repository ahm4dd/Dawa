import { Button } from '@mantine/core'
import { useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Lens } from '@/components/lens'
import { Quantity } from '@/components/quantity'
import { useTexts } from '@/lib/i18n'

import { useAsk } from './use-patient'

import type { ReactNode } from 'react'

/** P-23. */
const MAX_PACKS = 10

interface AskDockProps {
  readonly medicineId: string
  readonly onClose: () => void
  readonly onAsked: (requestId: string) => void
}

/** Takes the place of the tabs while a medicine is chosen: how many packs, and the question. */
export function AskDock({ medicineId, onClose, onAsked }: AskDockProps): ReactNode {
  const { t } = useTexts()
  const ask = useAsk()
  const [packs, setPacks] = useState(1)
  return (
    <div className="glass dock">
      <Lens />
      <div className="dock__content">
        <div className="dock__counter" role="group" aria-label={t('patient.packs')}>
          <button
            type="button"
            className="round round--plain"
            aria-label={t('app.close')}
            onClick={onClose}
          >
            <Icon name="close" size={20} />
          </button>
          <div role="status">
            <Quantity packs={packs} size={52} />
          </div>
          <div className="stepper">
            <button
              type="button"
              className="round"
              aria-label={t('patient.fewer')}
              disabled={packs === 1}
              onClick={() => setPacks(packs - 1)}
            >
              <Icon name="minus" />
            </button>
            <button
              type="button"
              className="round"
              aria-label={t('patient.more')}
              disabled={packs === MAX_PACKS}
              onClick={() => setPacks(packs + 1)}
            >
              <Icon name="plus" />
            </button>
          </div>
        </div>
        <div className="cells" aria-hidden="true">
          {Array.from({ length: MAX_PACKS }, (_, index) => (
            // Cells have no identity of their own, only a place.
            // oxlint-disable-next-line react/no-array-index-key
            <i key={index} data-on={index < packs} />
          ))}
        </div>
        <ErrorNotice error={ask.error} />
        <Button
          size="xl"
          fullWidth
          loading={ask.isPending}
          onClick={() => ask.mutate({ medicineId, packs }, { onSuccess: ({ id }) => onAsked(id) })}
        >
          {t('patient.ask')}
        </Button>
      </div>
    </div>
  )
}
