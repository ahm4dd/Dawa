import { useRef, useState } from 'react'

/** Longer than the time between the two halves of a double tap. */
const PAUSE_MS = 600

/**
 * When a button takes the place of another one, the second half of a double tap must not hit it.
 * Call `begin` with the change, and keep the new button off while `isTooSoon`.
 */
export function useSecondTap(): { readonly isTooSoon: boolean; readonly begin: () => void } {
  const [isTooSoon, setIsTooSoon] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  return {
    isTooSoon,
    begin: () => {
      setIsTooSoon(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setIsTooSoon(false), PAUSE_MS)
    },
  }
}
