import { useEffectEvent, useLayoutEffect, useRef } from 'react'

import { useSecondTap } from '@/hooks/use-second-tap'

interface NextCard {
  /** A card has just left, and another one may have moved to its place. */
  readonly isTooSoon: boolean
  /** The person has decided about this card, so it will leave. */
  readonly decide: (id: string) => void
  /** It has not left. If it does later, nobody waits for the next one. */
  readonly undecide: (id: string) => void
}

/** When a card leaves the list, the keyboard goes on with the next one, or with the page's title. */
export function useNextCard(cards: readonly { readonly id: string }[]): NextCard {
  const { isTooSoon, begin } = useSecondTap()
  const decided = useRef<string>(undefined)
  const before = useRef<readonly string[]>([])
  const ids = cards.map(({ id }) => id)
  const goOn = useEffectEvent(() => {
    const shown = before.current
    before.current = ids
    if (shown.every((id) => ids.includes(id))) return
    begin()
    const { current: left } = decided
    if (left === undefined || ids.includes(left)) return
    decided.current = undefined
    // Whoever is somewhere else by now stays there.
    if (document.activeElement !== document.body) return
    const next = ids[Math.min(shown.indexOf(left), ids.length - 1)]
    const place = next === undefined ? 'main h1' : `[data-news="${CSS.escape(next)}"]`
    // It takes the place of the one that has left, so the page must not move.
    document.querySelector<HTMLElement>(place)?.focus({ preventScroll: true })
  })
  // Without a list of dependencies on purpose: it does nothing while the cards stay the same.
  useLayoutEffect(() => goOn())
  return {
    isTooSoon,
    decide: (id) => {
      decided.current = id
    },
    undecide: (id) => {
      if (decided.current === id) decided.current = undefined
    },
  }
}
