import { scrollToTop } from './rest'

/** At the top of a page, in pixels, what is new can be seen without a notice. */
const TOP = 120
/** So much of a card says what it is about. */
const ENOUGH = 200
/** About a second, for a page that has to load first. */
const MOST_FRAMES = 60

/** A card says with `data-news` what it is about. Only in the page, not in a column beside it.
 * What has just ended can stand in two lists for a moment, and the lower one is the new one. */
const cardOf = (key: string): Element | null =>
  [...document.querySelectorAll(`main [data-news="${CSS.escape(key)}"]`)].at(-1) ?? null

/** Whether the person can already see the news on this page. */
export function isInView(key: string): boolean {
  const card = cardOf(key)
  if (!card) return scrollY < TOP
  const { top, height } = card.getBoundingClientRect()
  const { scrollPaddingBottom } = getComputedStyle(document.documentElement)
  // Below this, the tabs float over the page.
  const edge = Number(scrollPaddingBottom.replace('px', '')) || 0
  return top >= 0 && top + Math.min(height, ENOUGH) <= innerHeight - edge
}

/** The room that the other notices need at the upper edge, with the edges of those behind. */
function coveredByNotices(): number {
  const front = document.querySelector<HTMLElement>('.alert[data-leaving="false"]')
  const deck = front?.offsetParent
  return front && deck ? deck.getBoundingClientRect().top + front.offsetHeight + 32 : 0
}

/** Shows the card, also on a page that is only being opened. Without a card, the top of the page. */
export function scrollToNews(key: string): void {
  let frames = 0
  const look = (): void => {
    const card = cardOf(key)
    if (card) {
      // A high card would hide its first medicine with 'center'.
      card.scrollIntoView({ block: 'start' })
      const covered = coveredByNotices() - card.getBoundingClientRect().top
      if (covered > 0) scrollBy(0, -covered)
    } else if (frames < MOST_FRAMES) {
      frames += 1
      requestAnimationFrame(look)
    }
  }
  if (!cardOf(key)) scrollToTop()
  // By then the notice that was tapped counts as leaving.
  requestAnimationFrame(look)
}
