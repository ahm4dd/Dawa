/** Longer than the time between the two halves of a double tap. */
export const PAUSE_MS = 600

interface Tap {
  readonly clientX: number
  readonly clientY: number
  /** How many clicks of a pointer. The keyboard has none. */
  readonly detail: number
}

/**
 * What was tapped goes away at once, and something else may lie below it. So the same place, as large
 * as a thumb, takes no other tap for a moment. It stays when the part of the page that asked is gone.
 */
export function shieldFrom({ clientX, clientY, detail }: Tap): void {
  if (detail === 0) return
  const shield = document.createElement('div')
  shield.className = 'shield'
  shield.style.translate = `${clientX}px ${clientY}px`
  // The keyboard stays where it is, such as in a question that has just opened.
  shield.addEventListener('mousedown', (event) => event.preventDefault())
  document.body.append(shield)
  setTimeout(() => shield.remove(), PAUSE_MS)
}
