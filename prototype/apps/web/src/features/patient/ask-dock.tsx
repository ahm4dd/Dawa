import { Button } from '@mantine/core'
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Lens } from '@/components/lens'
import { Quantity } from '@/components/quantity'
import { useTexts } from '@/lib/i18n'
import { wantsRest } from '@/lib/rest'

import { useAsk } from './use-patient'

import type { ReactNode, RefObject } from 'react'

/** P-23. */
const MAX_PACKS = 10

const OPEN_MS = 560
const CLOSE_MS = 380

interface AskDockProps {
  /** Empty while nothing is chosen. */
  readonly medicineId: string
  readonly onClose: () => void
  readonly onAsked: (requestId: string) => void
}

/** Grows out of the tabs when a medicine is chosen, and shrinks back into them. */
export function AskDock({ medicineId, ...others }: AskDockProps): ReactNode {
  const [kept, setKept] = useState(medicineId)
  if (medicineId && medicineId !== kept) setKept(medicineId)
  if (!kept) return null
  const isOpen = medicineId !== ''
  return <Dock {...others} medicineId={kept} isOpen={isOpen} onGone={() => setKept('')} />
}

/** One piece of glass changes its height, so the bar and the counter are the same thing. */
function useGrowth(isOpen: boolean, onGone: () => void): RefObject<HTMLDivElement | null> {
  const glass = useRef<HTMLDivElement>(null)
  const running = useRef<Animation>(undefined)
  const gone = useEffectEvent(onGone)
  useLayoutEffect(() => {
    const element = glass.current
    if (!element) return
    const css = getComputedStyle(element)
    const bar = Number(css.getPropertyValue('--bar').replace('px', ''))
    const small = { height: `${bar}px`, borderRadius: `${bar / 2}px` }
    // Somebody may change their mind halfway.
    const now = running.current
      ? { height: `${element.offsetHeight}px`, borderRadius: css.borderRadius }
      : small
    running.current?.cancel()
    const full = { height: `${element.offsetHeight}px`, borderRadius: css.borderRadius }
    const growth = element.animate(isOpen ? [now, full] : [now, small], {
      duration: wantsRest() ? 0 : isOpen ? OPEN_MS : CLOSE_MS,
      easing: isOpen ? 'cubic-bezier(0.22, 1.12, 0.36, 1)' : 'cubic-bezier(0.5, 0, 0.2, 1)',
      fill: isOpen ? 'none' : 'forwards',
    })
    running.current = growth
    growth.addEventListener('finish', () => {
      if (!isOpen) gone()
    })
  }, [isOpen])
  return glass
}

interface DockProps extends AskDockProps {
  readonly isOpen: boolean
  readonly onGone: () => void
}

/** How many packs, and the question. */
function Dock({ medicineId, isOpen, onClose, onAsked, onGone }: DockProps): ReactNode {
  const { t } = useTexts()
  const ask = useAsk()
  const [packs, setPacks] = useState(1)
  const glass = useGrowth(isOpen, onGone)
  return (
    <div ref={glass} className="glass dock" data-open={isOpen} inert={!isOpen}>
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
