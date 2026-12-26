import { createHash } from 'node:crypto'

import { kindOf } from './kind.ts'
import { productKey, specialOf, wayOf } from './product.ts'
import { substancesOfLine } from './substances.ts'

import type { MedicineKind } from './kind.ts'
import type { OfficialMedicine } from './official-list.ts'
import type { Product } from './product.ts'

/** For the lines without a route. Creams and drops are used in several places, so they have none. */
const WAY_OF_KIND: Partial<Readonly<Record<MedicineKind, string>>> = {
  tablet: 'swallowed',
  capsule: 'swallowed',
  syrup: 'swallowed',
  sachet: 'swallowed',
  injection: 'injected',
  inhaler: 'inhaled',
}

/** What a line of the national list is, or undefined if any of it is not understood. */
export function productOf(medicine: OfficialMedicine): Product | undefined {
  const { name, strength, route, form } = medicine
  const substances = substancesOfLine(name, strength)
  const way = route ? wayOf(route) : WAY_OF_KIND[kindOf(medicine)]
  if (!substances || !way) return undefined
  return { substances, way, special: specialOf(`${name} ${strength} ${form}`) }
}

/** The lines of the national list by what they are. */
export function linesByProduct(
  official: readonly OfficialMedicine[],
): ReadonlyMap<string, readonly OfficialMedicine[]> {
  const lines = new Map<string, OfficialMedicine[]>()
  for (const medicine of official) {
    const product = productOf(medicine)
    if (!product) continue
    const key = productKey(product)
    lines.set(key, [...(lines.get(key) ?? []), medicine])
  }
  return lines
}

/** Changes as soon as a brand would lead to another line, so that a person looks at it again. */
export const sumOf = (lines: readonly OfficialMedicine[]): string =>
  createHash('sha256')
    .update(
      lines
        .map((line) => JSON.stringify(line))
        .toSorted()
        .join('\n'),
    )
    .digest('hex')
    .slice(0, 8)
