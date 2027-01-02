const SYSTEMS = [
  ['Android', /Android/u],
  ['iPhone', /iPhone/u],
  ['iPad', /iPad/u],
  ['Windows', /Windows/u],
  ['Mac', /Macintosh/u],
  ['Linux', /Linux/u],
] as const
/** The order counts: most browsers also claim to be Chrome or Safari. */
const BROWSERS = [
  ['Edge', /Edg/u],
  ['Opera', /OPR\//u],
  ['Samsung Internet', /SamsungBrowser/u],
  ['Firefox', /Firefox|FxiOS/u],
  ['Chrome', /Chrome|CriOS/u],
  ['Safari', /Safari/u],
] as const

/** Only as much as a person needs to recognise their own phone. The rest is not stored. */
export function describeDevice(userAgent: string | undefined): string | undefined {
  if (!userAgent) return undefined
  const known = [BROWSERS, SYSTEMS].map(
    (list) => list.find(([, sign]) => sign.test(userAgent))?.[0],
  )
  return known.filter(Boolean).join(', ') || undefined
}
