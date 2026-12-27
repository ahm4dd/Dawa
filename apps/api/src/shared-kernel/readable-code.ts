/** Without 0, O, 1, I and L, which are easy to confuse when read aloud or typed (FR-RES-005). */
export const READABLE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** `randomBelow(n)` must give an unpredictable whole number from 0 to n - 1. */
export const createReadableCode = (
  length: number,
  randomBelow: (limit: number) => number,
): string => Array.from({ length }, () => READABLE.charAt(randomBelow(READABLE.length))).join('')
