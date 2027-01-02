import type { PharmacyState } from './licence.js'

/** Kurdish and Arabic write these two letters differently, and nobody sees it. */
const SAME_LETTERS: Readonly<Record<string, string>> = { ي: 'ی', ى: 'ی', ك: 'ک' }

/** Two names that people would take for the same one. */
const simple = (name: string): string =>
  [...name.normalize('NFKC').toLowerCase()]
    .map((letter) => SAME_LETTERS[letter] ?? letter)
    .join('')
    .replaceAll(/[\p{M}\u0640\u200C\u200D]/gu, '')
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Patients know a pharmacy only by its name, also in a warning not to go there (FR-PHA-001). */
export function soundsLike(
  one: Readonly<Record<string, string>>,
  other: Readonly<Record<string, string>>,
): boolean {
  const names = new Set(Object.values(one).map((name) => simple(name)))
  return Object.values(other).some((name) => names.has(simple(name)))
}

interface Named {
  readonly id: string
  readonly name: { readonly ckb: string; readonly ar: string; readonly en: string }
  readonly state: PharmacyState
}

/** Others that patients could take for this one. Those that do not come back count no more. */
export const namesakesOf = <One extends Named>({ id, name }: Named, all: readonly One[]): One[] =>
  all
    .filter((other) => other.id !== id)
    .filter(({ state }) => state !== 'REJECTED' && state !== 'DEACTIVATED')
    .filter((other) => soundsLike({ ...name }, { ...other.name }))
