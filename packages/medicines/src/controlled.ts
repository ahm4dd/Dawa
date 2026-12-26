import type { OfficialMedicine } from './official-list.ts'

/**
 * Parts of the national code that hold only such medicines: 04-A sleeping pills and
 * tranquillisers, 04-H strong painkillers.
 */
const GROUPS = /^04-[AH]/u

/** Contains the letters of "morphine", but is a medicine for Parkinson's disease. */
const NOT_CONTROLLED = /apomorphine/gu

const simple = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll(/[^a-z]+/gu, ' ')
    .trim()

/**
 * Finds medicines that may not be offered (INV-09, DR-04). The agency's list does not mark them,
 * so this errs on the side of blocking until a pharmacist has confirmed the national list (TBD-09).
 * A name also counts inside a longer word: "dexamphetamine" contains "amphetamine".
 */
export function controlledCheck(
  names: readonly string[],
): (medicine: Pick<OfficialMedicine, 'code' | 'name' | 'strength'>) => boolean {
  const controlled = names.map((name) => simple(name)).filter(Boolean)
  return ({ code, name, strength }) => {
    if (GROUPS.test(code)) return true
    const text = simple(`${name} ${strength}`).replaceAll(NOT_CONTROLLED, '')
    return controlled.some((each) => text.includes(each))
  }
}
