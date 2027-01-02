import { z } from './zod.ts'

/** Signs that only say in which direction to read. Nobody sees them, and pasted text has them. */
const DIRECTIONS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu

/** What a person has typed or pasted. */
export const typedText = () =>
  z.string().overwrite((text) => text.replaceAll(DIRECTIONS, '').trim())

/** One line for other people to read, with at least one sign that they can see. */
export const typedLine = (most: number) =>
  typedText()
    .overwrite((text) => text.replaceAll(/[\s\p{Cc}]+/gu, ' ').trim())
    .min(1)
    .max(most)
    .regex(/[\p{L}\p{N}]/u)

/** The digits of Arabic and Kurdish keyboards, both beginning with zero. */
const DIGITS = /[٠-٩۰-۹]/gu
export const withPlainDigits = (text: string): string =>
  text.replaceAll(DIGITS, (digit) => String((digit.codePointAt(0) ?? 0) % 16))
