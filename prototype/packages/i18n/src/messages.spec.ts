import { describe, expect, it } from 'vitest'

import { languages, messages } from './messages.ts'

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

  it('is really translated', () => {
    expect(texts.ckb).toMatch(/\p{Script=Arabic}/u)
    expect(texts.ar).toMatch(/\p{Script=Arabic}/u)
  })
})
