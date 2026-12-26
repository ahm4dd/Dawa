import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import { useTexts } from '@/lib/i18n'
import { scrollToTop } from '@/lib/rest'
import { play } from '@/lib/sound'

import { Icon } from './icon'
import { Lens } from './lens'
import { MedicinePicture } from './medicine-picture'

import type { Tune } from '@/lib/sound'
import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

const SHOWN_MS = 8000
/** At the top of a page, in pixels, what is new can be seen without a notice. */
const TOP = 120

export interface Alert {
  /** A newer notice takes the place of an older one of the same kind. */
  readonly kind: string
  readonly tune: Tune
  readonly title: string
  readonly medicine: Medicine
  /** The page that says more. */
  readonly to: string
  /** Pages that show the news by themselves, wherever one has scrolled to. */
  readonly plainOn?: readonly string[]
}

interface Shown extends Alert {
  readonly id: number
  /** The page on which it appeared. */
  readonly shownOn: string
}

interface Alerts {
  readonly shown: readonly Shown[]
  /** Rings, and shows a notice unless the person already looks at the place. */
  readonly tell: (alert: Alert) => void
  readonly close: (id: number) => void
}

export function useAlerts(): Alerts {
  const [shown, setShown] = useState<readonly Shown[]>([])
  const next = useRef(0)
  return {
    shown,
    tell: (alert) => {
      play(alert.tune)
      const { pathname } = location
      if (alert.plainOn?.includes(pathname) || (pathname === alert.to && scrollY < TOP)) return
      next.current += 1
      const id = next.current
      setShown((all) => [
        { ...alert, id, shownOn: pathname },
        ...all.filter(({ kind }) => kind !== alert.kind),
      ])
    },
    close: (id) => setShown((all) => all.filter((each) => each.id !== id)),
  }
}

/** Glass notices from the upper edge. All they say also stands on the pages. */
export function AlertStack({ shown, close }: Pick<Alerts, 'shown' | 'close'>): ReactNode {
  return (
    <div className="alerts" role="status">
      {shown.map((alert) => (
        <OneAlert key={alert.id} alert={alert} onGone={() => close(alert.id)} />
      ))}
    </div>
  )
}

interface OneAlertProps {
  readonly alert: Shown
  readonly onGone: () => void
}

function OneAlert({ alert, onGone }: OneAlertProps): ReactNode {
  const { t } = useTexts()
  const [isLeaving, setIsLeaving] = useState(false)
  const { pathname } = useLocation()
  // Somebody who has gone to such a page has seen it.
  const saysIt = pathname === alert.to || alert.plainOn?.includes(pathname)
  if (saysIt && alert.shownOn !== pathname && !isLeaving) setIsLeaving(true)
  useEffect(() => {
    const timer = setTimeout(() => setIsLeaving(true), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div
      className="glass alert"
      data-kind={alert.tune}
      data-leaving={isLeaving}
      onAnimationEnd={({ target, currentTarget }) => {
        if (isLeaving && target === currentTarget) onGone()
      }}
    >
      <Lens />
      <Link
        to={alert.to}
        className="alert__about"
        onClick={() => {
          setIsLeaving(true)
          scrollToTop()
        }}
      >
        <MedicinePicture medicine={alert.medicine} size={44} />
        <span className="alert__text">
          <strong>{alert.title}</strong>
          <bdi>{alert.medicine.name}</bdi>
        </span>
      </Link>
      <button
        type="button"
        className="round round--clear"
        aria-label={t('app.close')}
        onClick={() => setIsLeaving(true)}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  )
}
