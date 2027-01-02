import { Button } from '@mantine/core'
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

import { Icon } from '@/components/icon'
import { Lens } from '@/components/lens'
import { ExactForm } from '@/components/medicine-name'
import { Notice } from '@/components/notice'
import { Quantity } from '@/components/quantity'
import { Stepper } from '@/components/stepper'
import { AskError } from '@/features/patient/components/ask-error'
import { BEFORE_ASKING, BeforeAsking } from '@/features/patient/components/before-asking'
import { useAsk, useLimits } from '@/features/patient/hooks/use-patient'
import { questionOf, useWanted, withWanted } from '@/features/patient/lib/wanted'
import { useTexts } from '@/lib/i18n'
import { wantsRest } from '@/lib/rest'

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
  /** It is on the list now. `isFirst`: the patient still has to choose the others. */
  readonly onListed: (isFirst: boolean) => void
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

/** How many packs, and the question, or one more medicine for the same question (FR-REQ-001). */
function Dock({ medicine, isOpen, onClose, onAsked, onListed, onGone }: DockProps): ReactNode {
  const { t } = useTexts()
  const ask = useAsk()
  const { mostPacks: most, mostLines } = useLimits()
  const { list, setList } = useWanted()
  const listed = list.find((each) => each.medicine?.id === medicine.id)
  // It belongs to one medicine. Nobody has chosen a number yet for the next one.
  const [counted, setCounted] = useState<{ readonly id: string; readonly packs: number }>()
  const wanted = counted?.id === medicine.id ? counted.packs : undefined
  // The limit may become lower while somebody counts.
  const packs = Math.min(wanted ?? listed?.packs ?? 1, most)
  // The same is true for an error: the question before may have been for another medicine.
  const isAsked = ask.variables?.lines.some(
    (line) => 'medicineId' in line && line.medicineId === medicine.id,
  )
  const isList = list.length > 0
  const isFull = !listed && list.length >= mostLines
  const addToList = (): void => {
    setList(withWanted(list, { medicine, packs }))
    onListed(!isList)
  }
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
          <Stepper
            packs={packs}
            most={most}
            onChange={(next) => setCounted({ id: medicine.id, packs: next })}
          />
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
        {isList ? null : <BeforeAsking />}
        <AskError error={isAsked ? ask.error : null} />
        {isFull ? <Notice>{t('list.full', { most: mostLines })}</Notice> : null}
        {isList ? (
          <Button size="xl" fullWidth disabled={isFull} onClick={addToList}>
            {t(listed ? 'list.change' : 'list.add')}
          </Button>
        ) : (
          <Button
            size="xl"
            fullWidth
            loading={ask.isPending}
            aria-describedby={BEFORE_ASKING}
            onClick={() =>
              ask.mutate(questionOf([{ medicine, packs }]), { onSuccess: ({ id }) => onAsked(id) })
            }
          >
            {t('patient.ask')}
          </Button>
        )}
        {isList || mostLines < 2 ? null : (
          <button
            type="button"
            className="text-button"
            disabled={ask.isPending}
            onClick={addToList}
          >
            {t('list.another')}
          </button>
        )}
      </div>
    </div>
  )
}
