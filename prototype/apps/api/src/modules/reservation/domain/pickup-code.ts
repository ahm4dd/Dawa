/** Without 0, O, 1, I and L, which are easy to confuse when read aloud or typed (FR-RES-005). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
/** P-42. */
const LENGTH = 6

/** `randomBelow(n)` must give an unpredictable whole number from 0 to n - 1. */
export function createPickupCode(randomBelow: (limit: number) => number): string {
  return Array.from({ length: LENGTH }, () => ALPHABET.charAt(randomBelow(ALPHABET.length))).join(
    '',
  )
}

/** Accepts what people type: small letters, spaces and dashes. */
export function readPickupCode(typed: string): string | undefined {
  const code = typed.toUpperCase().replaceAll(/[\s-]/gu, '')
  const valid = code.length === LENGTH && [...code].every((letter) => ALPHABET.includes(letter))
  return valid ? code : undefined
}
