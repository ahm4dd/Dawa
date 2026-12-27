import { substancesOf } from './substances.ts'

import type { SubstanceName } from './names.ts'

interface Answer {
  readonly results: {
    readonly bindings: readonly Readonly<
      Record<'item' | 'en' | 'name', { readonly value: string }>
    >[]
  }
}

/** Labels that are plainly wrong. Q7168154 (perampanel) was called "the products". */
const WRONG = new Set(['المنتجات'])

/** Only letters of the script, so that a wrong label such as "HIV-1" is left out. */
const isWord = (name: string): boolean =>
  !WRONG.has(name.trim()) && /^[\p{Script=Arabic}\p{M}\u200C\s-]{3,60}$/u.test(name)

/** Arabic and Kurdish names of single substances, from two answers of the Wikidata query. */
export function readNames(arabic: string, kurdish: string): SubstanceName[] {
  const found = new Map<string, { ar: Set<string>; ckb: Set<string>; items: Set<string> }>()
  for (const [language, json] of [
    ['ar', arabic],
    ['ckb', kurdish],
  ] as const) {
    for (const { item, en, name } of (JSON.parse(json) as Answer).results.bindings) {
      const substance = substancesOf(en.value)
      if (!substance || substance.includes(' + ') || !isWord(name.value)) continue
      const entry = found.get(substance) ?? { ar: new Set(), ckb: new Set(), items: new Set() }
      entry[language].add(name.value.trim())
      entry.items.add(item.value.split('/').at(-1) ?? '')
      found.set(substance, entry)
    }
  }
  return [...found]
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([substance, { ar, ckb, items }]) => ({
      substance,
      ckb: [...ckb].toSorted(),
      ar: [...ar].toSorted(),
      source: [...items].toSorted().join('|'),
      checked: '',
    }))
}
