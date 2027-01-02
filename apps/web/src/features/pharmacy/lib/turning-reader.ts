import { BrowserQRCodeReader } from '@zxing/browser'

import type { Result } from '@zxing/library'

/** In radians: 30 degrees. */
const TURN = Math.PI / 6

/**
 * Turns every second picture before it reads it. At any one angle the reader fails on one or two of
 * 100 codes, and a phone that is held quietly stays at one. Of 236 such codes, none was left after
 * this turn (issue 215).
 */
export class TurningReader extends BrowserQRCodeReader {
  #isTurned = true

  override decodeFromCanvas(canvas: HTMLCanvasElement): Result {
    this.#isTurned = !this.#isTurned
    const context = this.#isTurned ? canvas.getContext('2d') : null
    if (context) {
      const { width, height } = canvas
      context.save()
      // Nothing of the picture before stays in the corners.
      context.globalCompositeOperation = 'copy'
      context.translate(width / 2, height / 2)
      context.rotate(TURN)
      context.drawImage(canvas, -width / 2, -height / 2)
      context.restore()
    }
    return super.decodeFromCanvas(canvas)
  }
}
