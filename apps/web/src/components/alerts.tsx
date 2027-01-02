import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { useTexts } from '@/lib/i18n'
import { isInView, scrollToNews } from '@/lib/news-place'
import { scrollToTop } from '@/lib/rest'
import { play } from '@/lib/sound'

import { Icon } from './icon'
import { Lens } from './lens'
import { ShortNames } from './medicine-list'
import { MedicinePicture } from './medicine-picture'

import type { Shown as ShownMedicine } from './line-name'
import type { Tune } from '@/lib/sound'
import type { CSSProperties, ReactNode } from 'react'

const SHOWN_MS = 8000
/** Whoever unfolds the notices wants to read them. */
const UNFOLDED_MS = 20_000
/** More would cover a small phone. Older ones stand on the pages, like all the others. */
const MOST = 5
/** In a folded deck, the first card and the edges of this many others are seen. */
const EDGES = 2

export interface Alert {
  /** What it is about. A newer notice about the same thing takes the place of the older one. */
  readonly key: string
  readonly tune: Tune
  readonly title: string
  /** With the packs, where the news is about a known number of them. */
  readonly medicines: readonly (ShownMedicine & { readonly packs?: number | undefined })[]
  /** The page that says more. */
  readonly to: string
  /** That page has a card for it, with `data-news`. Otherwise the news is at its top. */
  readonly hasCard?: boolean
  /** Pages that show the news by themselves, wherever one has scrolled to. */
  readonly plainOn?: readonly string[]
  /** Too important to leave by itself. Only a person or its page takes it away. */
  readonly stays?: boolean
}

interface Shown extends Alert {
  readonly id: number
  /** The page on which it appeared. */
  readonly shownOn: string
  /** Its place in the deck when it began to leave. */
  readonly leftFrom?: number
}

interface Alerts {
  readonly shown: readonly Shown[]
  /** Rings once, and shows the notices unless the person can see it already. */
  readonly tell: (alerts: readonly Alert[]) => void
  readonly leave: (does: (alert: Shown) => boolean) => void
  readonly remove: (id: number) => void
}

const isStaying = ({ leftFrom }: Shown): boolean => leftFrom === undefined

const letGo = (all: readonly Shown[], does: (alert: Shown, place: number) => boolean): Shown[] => {
  const staying = all.filter((each) => isStaying(each))
  return all.map((each) => {
    const place = staying.indexOf(each)
    return place >= 0 && does(each, place) ? { ...each, leftFrom: place } : each
  })
}

/** The only notice that can be read while the deck is folded. */
export const frontOf = (shown: Alerts['shown']): Alert | undefined =>
  shown.find((each) => isStaying(each))

export function useAlerts(): Alerts {
  const [shown, setShown] = useState<readonly Shown[]>([])
  const next = useRef(0)
  return {
    shown,
    tell: (alerts) => {
      const [first] = alerts
      if (!first) return
      play(first.tune)
      const { pathname } = location
      const fresh = alerts
        .filter(
          ({ key, to, plainOn }) =>
            !plainOn?.includes(pathname) && !(pathname === to && isInView(key)),
        )
        .slice(0, MOST)
        .map((alert) => {
          next.current += 1
          return { ...alert, id: next.current, shownOn: pathname }
        })
      if (fresh.length === 0) return
      setShown((all) => [
        ...fresh,
        ...letGo(
          all,
          ({ key, stays }, place) =>
            (place + fresh.length >= MOST && !stays) || fresh.some((alert) => alert.key === key),
        ),
      ])
    },
    leave: (does) => setShown((all) => letGo(all, does)),
    remove: (id) => setShown((all) => all.filter((each) => each.id !== id)),
  }
}

type AlertStackProps = Omit<Alerts, 'tell'>

/** Glass notices that drop from the upper edge into a deck. All they say also stands on the pages. */
export function AlertStack({ shown, leave, remove }: AlertStackProps): ReactNode {
  const { pathname } = useLocation()
  const [isUnfolded, setIsUnfolded] = useState(false)
  const staying = shown.filter((each) => isStaying(each))
  if (isUnfolded && staying.length < 2) setIsUnfolded(false)

  // Somebody who has gone to such a page has seen it.
  const leaveSeen = useEffectEvent((page: string) =>
    leave(
      ({ to, plainOn, shownOn }) =>
        shownOn !== page && (page === to || plainOn?.includes(page) === true),
    ),
  )
  useEffect(() => leaveSeen(pathname), [pathname])

  // They leave together, some time after the last one has come.
  const newest = staying.find(({ stays }) => !stays)?.id
  const leaveAll = useEffectEvent(() => leave(({ stays }) => !stays))
  useEffect(() => {
    if (newest === undefined) return
    const timer = setTimeout(leaveAll, isUnfolded ? UNFOLDED_MS : SHOWN_MS)
    return () => clearTimeout(timer)
  }, [newest, isUnfolded])

  return (
    <div className="alerts" role="status" data-unfolded={isUnfolded}>
      {shown.map((alert) => {
        const place = alert.leftFrom ?? staying.indexOf(alert)
        return (
          <OneAlert
            key={alert.id}
            alert={alert}
            place={place}
            isBehind={place > 0 && !isUnfolded}
            others={place === 0 && isStaying(alert) ? staying.length - 1 : 0}
            isUnfolded={isUnfolded}
            onFold={() => setIsUnfolded(!isUnfolded)}
            onLeave={() => leave(({ id }) => id === alert.id)}
            onFollow={() => {
              // The others would cover what it opens.
              setIsUnfolded(false)
              leave(({ id }) => id === alert.id)
            }}
            onGone={() => remove(alert.id)}
          />
        )
      })}
    </div>
  )
}

interface OneAlertProps {
  readonly alert: Shown
  readonly place: number
  readonly isBehind: boolean
  /** How many lie behind the first one. */
  readonly others: number
  readonly isUnfolded: boolean
  readonly onFold: () => void
  readonly onLeave: () => void
  /** The person goes to what it is about. */
  readonly onFollow: () => void
  readonly onGone: () => void
}

function OneAlert({
  alert,
  place,
  isBehind,
  others,
  isUnfolded,
  onFold,
  onLeave,
  onFollow,
  onGone,
}: OneAlertProps): ReactNode {
  const { t } = useTexts()
  const isLeaving = !isStaying(alert)
  const [first] = alert.medicines
  const style: CSSProperties & Record<`--${string}`, number> = {
    '--place': place,
    '--edge-at': Math.min(place, EDGES),
  }
  return (
    <div
      className="glass alert"
      style={style}
      data-kind={alert.tune}
      data-behind={isBehind}
      data-deep={isBehind && place > EDGES}
      data-leaving={isLeaving}
      inert={isBehind || isLeaving}
      onAnimationEnd={({ target, currentTarget }) => {
        if (isLeaving && target === currentTarget) onGone()
      }}
    >
      <Lens />
      <Link
        to={alert.to}
        // The router would go to the top again, away from the card.
        resetScroll={!alert.hasCard}
        className="alert__about"
        onClick={() => {
          onFollow()
          if (alert.hasCard) scrollToNews(alert.key)
          else scrollToTop()
        }}
      >
        {first ? <MedicinePicture medicine={first} size={44} /> : null}
        <span className="alert__text">
          <strong>{alert.title}</strong>
          <ShortNames medicines={alert.medicines} />
        </span>
      </Link>
      {others > 0 ? (
        <button
          type="button"
          className="alert__more"
          aria-label={t('news.all')}
          aria-expanded={isUnfolded}
          onClick={onFold}
        >
          <span dir="ltr">+{others}</span>
          <Icon name="down" size={16} />
        </button>
      ) : null}
      <button
        type="button"
        className="round round--clear"
        aria-label={t('app.close')}
        onClick={onLeave}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  )
}
