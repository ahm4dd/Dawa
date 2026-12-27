import { describe, expect, it } from 'vitest'

import { languages, messages } from './messages.ts'

/** A number before one of these words, outside of a plural: "1 pharmacies". */
const FIXED_PLURAL = /\{\w+\} (?:pharmacies|packs|medicines|minutes|requests|reservations)\b/u

const placeholders = (text: string): string[] =>
  [...new Set([...text.matchAll(/\{(\w+)/gu)].map(([, name]) => name ?? ''))].toSorted()

describe.each(Object.entries(messages))('%s', (_key, texts) => {
  it('NFR-LOC-01 exists in every language', () => {
    for (const language of languages) expect(texts[language].trim()).not.toBe('')
  })

  it('uses the same {parts} in every language', () => {
    expect(placeholders(texts.ckb)).toEqual(placeholders(texts.en))
    expect(placeholders(texts.ar)).toEqual(placeholders(texts.en))
  })

  it('NFR-LOC-01 has a singular where it counts something', () => {
    const fixed = FIXED_PLURAL.test(texts.en) && !texts.en.includes('plural')
    expect(fixed).toBe(false)
  })

  it('is really translated', () => {
    expect(texts.ckb).toMatch(/\p{Script=Arabic}/u)
    expect(texts.ar).toMatch(/\p{Script=Arabic}/u)
  })
})
