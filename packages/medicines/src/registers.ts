import { amountsOf } from './amounts.ts'
import { brandOf } from './brand.ts'
import { specialOf, wayOf } from './product.ts'
import { allSubstances, substancesOf } from './substances.ts'

import type { Amount } from './amounts.ts'
import type { Product } from './product.ts'
import type { Purchase } from './purchase-table.ts'
import type { Substances } from './substances.ts'

/** A brand, as one source has it. */
export interface BrandFound {
  readonly brand: string
  /** The words of the source, for the comparison with controlled substances. */
  readonly said: string
  /** Empty if anything about it is not understood. */
  readonly products: readonly Product[]
  /** What it contains, also if it fits no line of our list. */
  readonly substances?: Substances | undefined
  /** The strengths that the source names. */
  readonly amounts: readonly Amount[]
}

const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
}
const all = (xml: string, tag: string): string[] =>
  [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'gu'))].map(([, text = '']) =>
    text.replaceAll(/&\w+;/gu, (entity) => ENTITIES[entity] ?? entity).trim(),
  )

/** Ireland, HPRA: https://assets.hpra.ie/products/xml/latestHumanlist.xml */
export function brandsInIreland(xml: string): BrandFound[] {
  return xml
    .split('<Product>')
    .slice(1)
    .flatMap((product) => {
      const [name = ''] = all(product, 'ProductName')
      const names = all(product, 'ActiveSubstance')
      const brand = brandOf(name, names)
      if (!brand) return []
      const substances = allSubstances(names)
      const special = specialOf([name, ...names, ...all(product, 'DosageForm')].join(' '))
      const ways = new Set(all(product, 'RoutesOfAdministration').map((route) => wayOf(route)))
      const products = [...ways].flatMap((way) =>
        substances && way ? [{ substances, way, special }] : [],
      )
      return [{ brand, said: names.join(' + '), products, substances, amounts: amountsOf(name) }]
    })
}

/** Iraq, KIMADIA. `official` has the lines of our list for a national code. */
export function brandsInIraq(
  purchases: readonly Purchase[],
  official: ReadonlyMap<string, readonly Product[]>,
): BrandFound[] {
  return purchases.flatMap(({ code, generic, trade }) => {
    const brand = brandOf(trade, [generic])
    if (!brand) return []
    const substances = substancesOf(generic)
    const special = specialOf(`${generic} ${trade}`)
    // The code and the name must both say the same.
    const products = (official.get(code) ?? []).filter(
      (product) => product.substances === substances && product.special === special,
    )
    return [{ brand, said: generic, products, substances, amounts: amountsOf(generic) }]
  })
}
