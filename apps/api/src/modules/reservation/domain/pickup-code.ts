import { createReadableCode, READABLE } from '@/shared-kernel/readable-code.js'

/** P-42. */
const LENGTH = 6

/** `randomBelow(n)` must give an unpredictable whole number from 0 to n - 1. */
export const createPickupCode = (randomBelow: (limit: number) => number): string =>
  createReadableCode(LENGTH, randomBelow)

/** Accepts what people type: small letters, spaces and dashes. */
export function readPickupCode(typed: string): string | undefined {
  const code = typed.toUpperCase().replaceAll(/[\s-]/gu, '')
  const valid = code.length === LENGTH && [...code].every((letter) => READABLE.includes(letter))
  return valid ? code : undefined
}
