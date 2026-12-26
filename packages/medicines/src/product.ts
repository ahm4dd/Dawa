import type { Substances } from './substances.ts'

/** How a medicine gets into the body. A brand of one way never leads to another way. */
const WAYS: readonly (readonly [RegExp, string])[] = [
  [/intravitre|intraocul|intracamer/u, 'inside the eye'],
  [/ocul|ophthal|conjunctiv/u, 'eye'],
  [/auric/u, 'ear'],
  [/nasal/u, 'nose'],
  [/inhal/u, 'inhaled'],
  [/transderm/u, 'through the skin'],
  [/^(?:cutaneous|topical|skin)/u, 'skin'],
  [/oromucos|sublingu|buccal|dental/u, 'mouth'],
  [/^oral/u, 'swallowed'],
  [/vagin/u, 'vagina'],
  [/intrauter/u, 'womb'],
  [/rectal/u, 'rectum'],
  [/^inject|intraven|intramusc|subcutan|intraderm/u, 'injected'],
]

export const wayOf = (route: string): string | undefined =>
  WAYS.find(([pattern]) => pattern.test(route.trim().toLowerCase()))?.[1]

/** Release and carriers that must not be confused: fungizone and AmBisome differ in dose. */
const SPECIAL: readonly (readonly [RegExp, string])[] = [
  [/liposom|lipid complex|pegylated/iu, 'liposomal'],
  [
    /prolonged|modified|extended|sustained|controlled|slow|depot|microspher|\b(?:retard|chrono|consta|lar|oros|xr|sr|xl|la|mr|cr|er|pr)\b/iu,
    'slow',
  ],
  // The same substance, but in another strength or for another place.
  [/lozenge/iu, 'lozenge'],
  [/plaster/iu, 'plaster'],
  [/\bnail|lacquer/iu, 'nail'],
  [/oral gel/iu, 'oral gel'],
  [/albumin.bound|dispersion for inf/iu, 'with albumin'],
  // Insulin lispro works for hours, its mixture with protamine for a day. Registers call both
  // "insulin lispro", so only the name and the form tell.
  [
    /novomix|\bmix(?:\s?\d|\b)|\bnpl\b|protamin|isophan|biphasic|(?<!powder for )suspension for inj/iu,
    'mixed',
  ],
]

/** Empty for an ordinary one. */
export const specialOf = (text: string): string =>
  SPECIAL.find(([pattern]) => pattern.test(text))?.[1] ?? ''

/** What a brand must have in common with a line of the national list. */
export interface Product {
  readonly substances: Substances
  readonly way: string
  readonly special: string
}

export const productKey = ({ substances, way, special }: Product): string =>
  [substances, way, special].join('\t')
