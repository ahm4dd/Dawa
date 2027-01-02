interface Recallable {
  readonly recalls?: readonly { readonly brand: string | null; readonly batch: string | null }[]
}

/**
 * All packs of every brand are recalled, so nobody can ask for it, offer it or reserve it
 * (FR-ADM-042). With only some packs, pharmacies are warned (DR-18).
 */
export const isRecalled = ({ recalls = [] }: Recallable): boolean =>
  recalls.some(({ brand, batch }) => brand === null && batch === null)
