import { randomInt } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { createInvitationCode, readInvitationCode, showInvitationCode } from './invitation-code.js'

describe('invitation codes', () => {
  it('can be read back however a person types them', () => {
    const code = createInvitationCode(randomInt)
    const shown = showInvitationCode(code)
    expect(shown).toMatch(/^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){2}$/u)
    const typed = [code, shown, shown.toLowerCase(), ` ${shown.replaceAll('-', ' – ')}\n`]
    for (const text of typed) expect(readInvitationCode(text)).toBe(code)
  })

  it('uses every letter, and only letters that do not look alike', () => {
    let next = 0
    const count = (limit: number): number => next++ % limit
    const all = Array.from({ length: 31 }, () => createInvitationCode(count)).join('')
    expect(new Set(all).size).toBe(31)
    expect(all).not.toMatch(/[01OIL]/u)
  })

  it.each(['', 'ABCD', 'ABCD-EFGH-JKM0', 'ABCD-EFGH-JKMNP', 'ABCD_EFGH_JKMN', '٢٣٤٥٦٧٨٩٢٣٤٥'])(
    '%j is not a code',
    (typed) => {
      expect(readInvitationCode(typed)).toBeUndefined()
    },
  )
})
