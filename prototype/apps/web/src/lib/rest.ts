/** People who asked for fewer effects, here or in their system, get no movement at all. */
export const wantsRest = (): boolean =>
  'calm' in document.documentElement.dataset ||
  matchMedia('(prefers-reduced-motion: reduce)').matches

export const scrollToTop = (): void =>
  scrollTo({ top: 0, behavior: wantsRest() ? 'instant' : 'smooth' })
