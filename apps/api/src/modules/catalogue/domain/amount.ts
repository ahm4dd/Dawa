/** In milligrams or millilitres, so that 1 g comes after 500 mg. */
const FACTORS: Readonly<Record<string, number>> = {
  g: 1000,
  gm: 1000,
  mcg: 0.001,
  µg: 0.001,
  microgram: 0.001,
}

/** The first amount of a strength, only for the order of a list. */
export function firstAmount(strength: string): number {
  const [, number = '', unit = ''] =
    /(\d+(?:\.\d+)?)\s*(microgram|mcg|µg|gm?\b)?/iu.exec(strength) ?? []
  return number === '' ? Infinity : Number(number) * (FACTORS[unit.toLowerCase()] ?? 1)
}
