import { VisuallyHidden } from '@mantine/core'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { useRef, useState } from 'react'

import { Icon } from './icon'
import { Lens } from './lens'

import type { IconName } from './icon'
import type { CSSProperties, PointerEvent, ReactNode } from 'react'

export interface Tab {
  readonly to: string
  readonly label: string
  readonly icon: IconName
  /** Another address that belongs to this tab. */
  readonly also?: string
  /** How many things wait there. */
  readonly waiting?: number
}

interface TabBarProps {
  readonly label: string
  readonly tabs: readonly Tab[]
  /** One large button beside the tabs. */
  readonly action?: ReactNode
}

/** A finger that moves less than this, in pixels, is a tap. */
const TAP = 8

/** The menu of a role. A drop of glass marks the open tab, and can be dragged to another one. */
export function TabBar({ label, tabs, action }: TabBarProps): ReactNode {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // The last one, because the address of a home tab is the beginning of all others.
  const open = Math.max(
    0,
    tabs.findLastIndex(({ to, also = to }) => [to, also].some((path) => pathname.startsWith(path))),
  )
  const start = useRef<number>(null)
  const dragged = useRef(false)
  const [place, setPlace] = useState<number>()

  /** The place of the finger, counted in tabs from the first one. */
  const placeOf = ({ clientX, currentTarget }: PointerEvent): number => {
    const box = currentTarget.getBoundingClientRect()
    const fromLeft = ((clientX - box.left) / box.width) * tabs.length - 0.5
    const isRtl = document.documentElement.dir === 'rtl'
    return Math.min(tabs.length - 1, Math.max(0, isRtl ? tabs.length - 1 - fromLeft : fromLeft))
  }

  const style: CSSProperties & Record<`--${string}`, number> = {
    '--at': place ?? open,
    '--tabs': tabs.length,
  }
  return (
    <nav className="tabs" aria-label={label}>
      <div
        className="glass tabs__pill"
        style={style}
        data-dragged={place !== undefined}
        onPointerDown={(event) => {
          dragged.current = false
          // On a wide screen the tabs stand below each other, and there is nothing to drag.
          const box = event.currentTarget.getBoundingClientRect()
          start.current = box.width > box.height ? event.clientX : null
        }}
        onPointerMove={(event) => {
          if (start.current === null) return
          if (!dragged.current && Math.abs(event.clientX - start.current) < TAP) return
          if (!dragged.current) event.currentTarget.setPointerCapture(event.pointerId)
          dragged.current = true
          setPlace(placeOf(event))
        }}
        onPointerUp={(event) => {
          start.current = null
          if (!dragged.current) return
          const tab = tabs[Math.round(placeOf(event))]
          setPlace(undefined)
          if (tab) void navigate({ to: tab.to })
        }}
        onPointerCancel={() => {
          start.current = null
          setPlace(undefined)
        }}
        onClickCapture={(event) => {
          if (!dragged.current) return
          dragged.current = false
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        <Lens />
        <span className="tabs__drop" aria-hidden="true">
          <i key={open} />
        </span>
        {tabs.map(({ to, label: name, icon, waiting = 0 }, index) => (
          <Link
            key={to}
            to={to}
            className="tabs__tab"
            draggable={false}
            // Otherwise the link decides itself which tab is open, and a home tab always is.
            activeOptions={{ exact: true }}
            aria-current={index === open ? 'page' : undefined}
          >
            <span className="tabs__icon">
              <Icon name={icon} />
              {waiting > 0 ? (
                <span key={waiting} className="badge">
                  <VisuallyHidden>, </VisuallyHidden>
                  {waiting}
                </span>
              ) : null}
            </span>
            <span className="tabs__label">{name}</span>
          </Link>
        ))}
      </div>
      {action}
    </nav>
  )
}
