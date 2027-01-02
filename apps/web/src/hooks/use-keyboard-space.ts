import { useEffect } from 'react'

/** Writes the height of the phone's keyboard to `--keyboard`, so that a sheet can stand on top of it. */
export function useKeyboardSpace(): void {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const measure = (): void => {
      // Zooming in also makes the visible part smaller, but that is not a keyboard.
      const hidden = view.scale > 1.01 ? 0 : window.innerHeight - view.height - view.offsetTop
      document.documentElement.style.setProperty(
        '--keyboard',
        `${Math.max(0, Math.round(hidden))}px`,
      )
    }
    measure()
    view.addEventListener('resize', measure)
    view.addEventListener('scroll', measure)
    return () => {
      view.removeEventListener('resize', measure)
      view.removeEventListener('scroll', measure)
    }
  }, [])
}
