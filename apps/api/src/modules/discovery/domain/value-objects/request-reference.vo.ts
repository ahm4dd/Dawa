import { createReadableCode, READABLE } from '@/shared-kernel/readable-code.js'

const REFERENCE_LENGTH = 5
const STORED_REFERENCE = new RegExp(`^R-[${READABLE}]{${REFERENCE_LENGTH}}$`, 'u')

/**
 * Opaque public request reference such as `R-7KQ2M` (FR-REQ-011). Reveals neither sequence nor
 * creation time and excludes visually ambiguous characters (`0`, `O`, `1`, `I`, `L`).
 */
export class RequestReference {
  readonly #value: string

  private constructor(value: string) {
    this.#value = value
  }

  /** Creates a fresh random reference from an unpredictable `randomBelow(limit)` generator. */
  static create(randomBelow: (limit: number) => number): RequestReference {
    return new RequestReference(`R-${createReadableCode(REFERENCE_LENGTH, randomBelow)}`)
  }

  /**
   * Reconstitutes a stored reference from persistence. Throws `RangeError` (without echoing raw
   * data) if persisted storage is corrupted.
   */
  static fromStored(raw: string): RequestReference {
    if (!STORED_REFERENCE.test(raw)) {
      throw new RangeError('Stored request reference is malformed')
    }
    return new RequestReference(raw)
  }

  /** What somebody has typed, with or without `R-`. Undefined if it cannot be a whole reference. */
  static fromTyped(text: string): RequestReference | undefined {
    const typed = `R-${text
      .trim()
      .toUpperCase()
      .replace(/^R\s*-\s*/u, '')}`
    return STORED_REFERENCE.test(typed) ? new RequestReference(typed) : undefined
  }

  equals(other: RequestReference): boolean {
    return this.#value === other.#value
  }

  toString(): string {
    return this.#value
  }
}
