import { useLayoutEffect, useRef } from 'react'

import { wantsRest } from '@/lib/rest'

import type { RefObject } from 'react'

const DURATION_MS = 520
/** What floats has its own movement, and a list of forty medicines moves while people type. */
const MOVING = ':scope > :not(.glass, header), .rows > :not(.medicine, .result)'

const topOf = (element: HTMLElement, page: HTMLElement): number => {
  const { parentElement: parent } = element
  // Inside a list only the place in the list counts, because the list itself moves too.
  // While the list is animated, the browser already counts from the list.
  const isInList = parent !== null && parent !== page
  return element.offsetTop - (isInList && element.offsetParent !== parent ? parent.offsetTop : 0)
}

/** When something appears or leaves, everything below glides to its new place. */
export function useGlide(): RefObject<HTMLElement | null> {
  const page = useRef<HTMLElement>(null)
  const places = useRef(new Map<HTMLElement, number>())
  // Without a list of dependencies on purpose: every render can move something.
  useLayoutEffect(() => {
    if (!page.current) return
    const root = page.current
    const now = new Map<HTMLElement, number>()
    for (const element of root.querySelectorAll<HTMLElement>(MOVING)) {
      const top = topOf(element, root)
      now.set(element, top)
      const way = (places.current.get(element) ?? top) - top
      if (Math.abs(way) < 2 || wantsRest()) continue
      element.animate([{ transform: `translateY(${way}px)` }, { transform: 'none' }], {
        duration: DURATION_MS,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      })
    }
    places.current = now
  })
  return page
}
