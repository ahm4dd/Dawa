/** One line of the national master list, in the words of the agency. */
export interface OfficialMedicine {
  /** The national code. Not unique: the agency uses some codes for several medicines. */
  readonly code: string
  readonly name: string
  readonly strength: string
  /** The agency leaves the route or the form empty for some medicines. */
  readonly route: string
  readonly form: string
}

const COLUMNS = ['code', 'name', 'strength', 'route', 'form'] as const

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

const plain = (html = ''): string =>
  html
    .replaceAll(/<[^>]*>/gu, ' ')
    .replaceAll(/&(?:#x([\da-f]+)|#(\d+)|([a-z]+));/giu, (all, hex, decimal, name) => {
      if (hex) return String.fromCodePoint(Number.parseInt(String(hex), 16))
      if (decimal) return String.fromCodePoint(Number(decimal))
      return ENTITIES[String(name).toLowerCase()] ?? String(all)
    })
    .replaceAll(/\s+/gu, ' ')
    .trim()

/** Quotes around a whole text come from a spreadsheet and mean nothing. */
const unquoted = (text: string): string =>
  text
    .replace(/^"/u, '')
    .replace(/(?:"|'')$/u, '')
    .trim()

/** Reads one page of https://blazor.kmcakrg.org/master-list. */
export function readPage(html: string): OfficialMedicine[] {
  return [...html.matchAll(/<li class="pub-row">(.*?)<\/li>/gsu)].map(([, row = '']) => {
    const part = (pattern: RegExp): string => plain(pattern.exec(row)?.[1])
    const details = part(/<span class="pub-small">(.*?)<\/span>/su)
    const at = details.lastIndexOf(' · ')
    return {
      code: part(/<span class="pub-code">(.*?)<\/span>/su),
      name: unquoted(part(/<b>(.*?)<\/b>/su)),
      strength: unquoted(at === -1 ? details : details.slice(0, at)),
      route: at === -1 ? '' : details.slice(at + 3),
      form: part(/<span class="pub-tag">(.*?)<\/span>/su),
    }
  })
}

/** How many medicines the agency says there are. */
export function readTotal(html: string): number {
  const [, total = ''] = /([\d,]+)\s+approved products/u.exec(plain(html)) ?? []
  return Number(total.replaceAll(',', ''))
}

const key = (medicine: OfficialMedicine): string =>
  COLUMNS.map((column) => medicine[column]).join('\t')

/** Without repetitions and in a fixed order, so that two versions of the file can be compared. */
export function tidy(medicines: readonly OfficialMedicine[]): OfficialMedicine[] {
  return [...new Map(medicines.map((medicine) => [key(medicine), medicine])).entries()]
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([, medicine]) => medicine)
}

export const toFile = (medicines: readonly OfficialMedicine[]): string =>
  `${[COLUMNS.join('\t'), ...medicines.map((medicine) => key(medicine))].join('\n')}\n`

/** Reads the file. Nothing is used if any line is broken (FR-CAT-004). */
export function fromFile(text: string): OfficialMedicine[] {
  const [head, ...lines] = text.replace(/\n$/u, '').split('\n')
  if (head !== COLUMNS.join('\t')) throw new Error(`Unexpected columns: ${head}`)
  return lines.map((line, index) => {
    const [code = '', name = '', strength = '', route = '', form = '', ...more] = line.split('\t')
    if (!code || more.length > 0 || line.split('\t').length < COLUMNS.length) {
      throw new Error(`Line ${index + 2} is broken: ${line}`)
    }
    return { code, name, strength, route, form }
  })
}

/** Whether it can be told apart from others. Without a name or a strength it is not offered. */
export const isUsable = ({ name, strength }: OfficialMedicine): boolean =>
  name !== '' && strength !== ''

export interface Changes {
  readonly added: readonly OfficialMedicine[]
  readonly removed: readonly OfficialMedicine[]
}

export function compare(
  before: readonly OfficialMedicine[],
  after: readonly OfficialMedicine[],
): Changes {
  const old = new Set(before.map((medicine) => key(medicine)))
  const fresh = new Set(after.map((medicine) => key(medicine)))
  return {
    added: after.filter((medicine) => !old.has(key(medicine))),
    removed: before.filter((medicine) => !fresh.has(key(medicine))),
  }
}
