import { DomainError } from '@/shared-kernel/domain-error.js'

/** The digits of Arabic and Kurdish keyboards, each from 0 to 9. */
const KEYBOARDS = ['٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹']
const FORMAT = /^[A-Z0-9][A-Z0-9 ./_-]{0,29}$/u

/** The number of a batch, always written the same way, so that it is found on the pack (FR-ADM-040). */
export class BatchNumber {
  readonly #value: string

  private constructor(value: string) {
    this.#value = value
  }

  static fromTyped(typed: string): BatchNumber {
    const value = typed
      .replaceAll(/[٠-٩۰-۹]/gu, (digit) =>
        String(Math.max(...KEYBOARDS.map((digits) => digits.indexOf(digit)))),
      )
      .trim()
      .replaceAll(/\s+/gu, ' ')
      .toUpperCase()
    if (!FORMAT.test(value)) {
      throw new DomainError('request-invalid', 'This is not the number of a batch')
    }
    return new BatchNumber(value)
  }

  toString(): string {
    return this.#value
  }
}
