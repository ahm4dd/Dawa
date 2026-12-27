/**
 * Whether a brand is made for children. The data know the substance of a brand, but not all its
 * strengths, so such a name must never stand above the strengths for adults (H-01).
 */
export const isForChildren = (brand: string): boolean =>
  /\b(?:baby|child(?:ren)?|infants?|junior|kids?|pa?ediatric|calpol)\b/iu.test(brand)
