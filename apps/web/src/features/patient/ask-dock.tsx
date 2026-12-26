import { Button } from '@mantine/core'
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

import { ErrorNotice } from '@/components/error-notice'
import { Icon } from '@/components/icon'
import { Lens } from '@/components/lens'
import { ExactForm } from '@/components/medicine-name'
import { Quantity } from '@/components/quantity'
import { useTexts } from '@/lib/i18n'
import { wantsRest } from '@/lib/rest'

import { useAsk, useMostPacks } from './use-patient'

import type { Medicine } from '@dawa/contracts'
import type { ReactNode, RefObject } from 'react'

/** More would be too thin to see on a small phone. The number is above them anyway. */
const MOST_CELLS = 15

const OPEN_MS = 560
const CLOSE_MS = 380

interface AskDockProps {
  readonly medicine: Medicine | null
  readonly onClose: () => void
  readonly onAsked: (requestId: string) => void
}

/** Grows out of the tabs when a medicine is chosen, and shrinks back into them. */
export function AskDock({ medicine, ...others }: AskDockProps): ReactNode {
  const [kept, setKept] = useState(medicine)
  if (medicine && medicine !== kept) setKept(medicine)
  if (!kept) return null
  return (
    <Dock {...others} medicine={kept} isOpen={medicine !== null} onGone={() => setKept(null)} />
  )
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
  readonly medicine: Medicine
  readonly isOpen: boolean
  readonly onGone: () => void
}

/** How many packs, and the question. */
function Dock({ medicine, isOpen, onClose, onAsked, onGone }: DockProps): ReactNode {
  const { t } = useTexts()
  const ask = useAsk()
  const most = useMostPacks()
  const [wanted, setWanted] = useState(1)
  // The limit may become lower while somebody counts.
  const packs = Math.min(wanted, most)
  const glass = useGrowth(isOpen, onGone)
  return (
    <div ref={glass} className="glass dock" data-open={isOpen} inert={!isOpen}>
      <Lens />
      <div className="dock__content">
        {/* Many names on the list are nearly the same, so the question repeats the exact one. */}
        <p className="dock__name">
          <bdi>{[medicine.name, medicine.strength].filter(Boolean).join(' · ')}</bdi>
          <small>
            <ExactForm medicine={medicine} />
          </small>
        </p>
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
              onClick={() => setWanted(packs - 1)}
            >
              <Icon name="minus" />
            </button>
            <button
              type="button"
              className="round"
              aria-label={t('patient.more')}
              disabled={packs === most}
              onClick={() => setWanted(packs + 1)}
            >
              <Icon name="plus" />
            </button>
          </div>
        </div>
        {most > MOST_CELLS ? null : (
          <div className="cells" aria-hidden="true">
            {Array.from({ length: most }, (_, index) => (
              // Cells have no identity of their own, only a place.
              // oxlint-disable-next-line react/no-array-index-key
              <i key={index} data-on={index < packs} />
            ))}
          </div>
        )}
        <ErrorNotice error={ask.error} />
        <Button
          size="xl"
          fullWidth
          loading={ask.isPending}
          onClick={() =>
            ask.mutate({ medicineId: medicine.id, packs }, { onSuccess: ({ id }) => onAsked(id) })
          }
        >
          {t('patient.ask')}
        </Button>
      </div>
    </div>
  )
}
