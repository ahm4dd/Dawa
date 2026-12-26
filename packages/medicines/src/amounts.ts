/** One strength, for example 5 mg or 5 mg in each ml. */
export interface Amount {
  readonly unit: 'mg' | 'mg/ml' | 'iu' | 'iu/ml'
  readonly value: number
}

const IN_MG: Readonly<Record<string, number>> = {
  g: 1000,
  gm: 1000,
  gram: 1000,
  grams: 1000,
  mg: 1,
  milligram: 1,
  milligrams: 1,
  mcg: 0.001,
  ug: 0.001,
  µg: 0.001,
  μg: 0.001,
  microgram: 0.001,
  micrograms: 0.001,
}
const UNITS = [...Object.keys(IN_MG), 'iu', 'units?'].toSorted((a, b) => b.length - a.length)
const NUMBER = String.raw`\d+(?:[.,]\d+)*`
const AMOUNT = new RegExp(
  String.raw`(${NUMBER})\s*(?:(%)|(${UNITS.join('|')})(?![a-z])(?:\s*(?:\/|per|in)\s*(${NUMBER})?\s*(ml|g|gm)(?![a-z]))?)`,
  'gu',
)

/** "1,000" is a thousand, "0,5" is a half. */
const numberOf = (text: string): number =>
  Number(text.replaceAll(/,(?=\d{3}(?!\d))/gu, '').replaceAll(',', '.'))

/** All strengths that a text names. "100 mg/10 ml" is both 100 mg and 10 mg in each ml. */
export function amountsOf(text: string): Amount[] {
  const plain = text
    .toLowerCase()
    .replaceAll('\\', '/')
    .replaceAll('i.u', 'iu')
    // "120mg or 125mg /5ml"
    .replaceAll(/(\d\s*m?g) or ([\d.]+\s*m?g)(\s*\/\s*\d*\s*ml)/gu, '$1$3 or $2$3')
  return [...plain.matchAll(AMOUNT)].flatMap(
    ([, number = '', percent, unit = '', much, per]): Amount[] => {
      const value = numberOf(number)
      // 1% is 10 mg in each ml or gram.
      if (percent) return [{ unit: 'mg/ml', value: value * 10 }]
      const factor = IN_MG[unit]
      const [whole, part] = factor ? (['mg', 'mg/ml'] as const) : (['iu', 'iu/ml'] as const)
      const total = { unit: whole, value: value * (factor ?? 1) }
      if (!per) return [total]
      const size = much ? numberOf(much) : 1
      const inEach = { unit: part, value: total.value / size }
      return much ? [total, inEach] : [inEach]
    },
  )
}

/** For another salt or a rounded number. */
const SAME_WITHIN = 0.12

/** Whether a strength is in both lists. Undefined if they name nothing that can be compared. */
export function shareStrength(a: readonly Amount[], b: readonly Amount[]): boolean | undefined {
  const pairs = a.flatMap((one) =>
    b.filter(({ unit }) => unit === one.unit).map(({ value }) => [one.value, value] as const),
  )
  if (pairs.length === 0) return undefined
  return pairs.some(([one, other]) => Math.abs(one - other) <= SAME_WITHIN * Math.max(one, other))
}
