/** Without 0, O, 1, I and L, which look alike. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const GROUPS = 3
const GROUP = 4
const SHAPE = new RegExp(`^[${LETTERS}]{${GROUPS * GROUP}}$`, 'u')

/**
 * 31^12 codes, about 59 bits. Even somebody who has stolen the database needs months to find a
 * code from its hash, and it lasts 72 hours.
 */
export function createInvitationCode(random: (limit: number) => number): string {
  return Array.from({ length: GROUPS * GROUP }, () => LETTERS[random(LETTERS.length)]).join('')
}

/** `ABCD-EFGH-JKMN`, for reading aloud and typing. */
export const showInvitationCode = (code: string): string =>
  (code.match(new RegExp(`.{${GROUP}}`, 'gu')) ?? []).join('-')

/** Undefined for what can never be a code. */
export function readInvitationCode(typed: string): string | undefined {
  const code = typed.replaceAll(/[\s\-–—]/gu, '').toUpperCase()
  return SHAPE.test(code) ? code : undefined
}
