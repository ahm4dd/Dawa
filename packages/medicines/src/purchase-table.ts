/** A word on a page, with its place in points from the top left corner. */
export interface Word {
  readonly text: string
  readonly x: number
  readonly y: number
}

/** A drawn line. It is upright if both x are the same. */
interface Line {
  readonly from: number
  readonly to: number
  readonly at: number
}

export interface Page {
  readonly words: readonly Word[]
  readonly upright: readonly Line[]
  readonly level: readonly Line[]
}

/** One line of a published purchase, in the words of the state company. */
export interface Purchase {
  /** The national code. */
  readonly code: string
  readonly generic: string
  readonly trade: string
}

const NATIONAL_CODE = /^\d{2}-[A-Z\d]{3}-\d{3}$/u
/** Lines are drawn as thin boxes. */
const THIN = 1.6
/** Ends of lines that meet may be this far apart. */
const NEAR = 2.5

const numbers = (text: string): number[] => (text.match(/-?\d+(?:\.\d+)?/gu) ?? []).map(Number)

/** Reads the output of `pdftotext -bbox`: one list of words per page. */
export function readWords(html: string): Word[][] {
  return html
    .split('<page ')
    .slice(1)
    .map((page) =>
      [
        ...page.matchAll(
          /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)<\/word>/gsu,
        ),
      ].map(([, x1, y1, x2, y2, text = '']) => ({
        text: text
          .replaceAll('&lt;', '<')
          .replaceAll('&gt;', '>')
          .replaceAll('&quot;', '"')
          .replaceAll('&apos;', "'")
          .replaceAll('&amp;', '&')
          .replaceAll(/[\u200E\u200F\u202A-\u202E]/gu, ''),
        x: (Number(x1) + Number(x2)) / 2,
        y: (Number(y1) + Number(y2)) / 2,
      })),
    )
}

/** Reads the lines of a table from the output of `pdftocairo -svg` for one page. */
export function readLines(svg: string): Pick<Page, 'upright' | 'level'> {
  const upright: Line[] = []
  const level: Line[] = []
  for (const [, tag = ''] of svg.matchAll(/<path ([^>]*)>/gu)) {
    const isDrawn = /fill="rgb|stroke="rgb/u.test(tag)
    const path = / d="([^"]*)"/u.exec(` ${tag}`)?.[1] ?? ''
    if (!isDrawn || path.includes('C')) continue
    const move = /transform="matrix\(([^)]*)\)"/u.exec(tag)?.[1]
    const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = move ? numbers(move) : []
    for (const part of path.split('M').slice(1)) {
      const all = numbers(part)
      const xs: number[] = []
      const ys: number[] = []
      for (let i = 0; i + 1 < all.length; i += 2) {
        const [x = 0, y = 0] = [all[i], all[i + 1]]
        xs.push(a * x + c * y + e)
        ys.push(b * x + d * y + f)
      }
      const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      if (x2 - x1 <= THIN && y2 - y1 > THIN) upright.push({ from: y1, to: y2, at: (x1 + x2) / 2 })
      if (y2 - y1 <= THIN && x2 - x1 > THIN) level.push({ from: x1, to: x2, at: (y1 + y2) / 2 })
    }
  }
  return { upright, level }
}

interface Cell {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

const crosses = (line: Line, at: number): boolean => line.from - NEAR <= at && at <= line.to + NEAR

/** The smallest box of drawn lines around a point. Without a line on each side there is none. */
function cellAt(page: Page, { x, y }: Pick<Word, 'x' | 'y'>): Cell | undefined {
  const sides = page.upright.filter((line) => crosses(line, y)).map(({ at }) => at)
  const ends = page.level.filter((line) => crosses(line, x)).map(({ at }) => at)
  const cell = {
    left: Math.max(...sides.filter((at) => at < x)),
    right: Math.min(...sides.filter((at) => at > x)),
    top: Math.max(...ends.filter((at) => at < y)),
    bottom: Math.min(...ends.filter((at) => at > y)),
  }
  return Object.values(cell).every((side) => Number.isFinite(side)) ? cell : undefined
}

function textIn(page: Page, cell: Cell): string {
  const inside = page.words.filter(
    ({ x, y }) => cell.left < x && x < cell.right && cell.top < y && y < cell.bottom,
  )
  // Words of one line of text are not always at exactly the same height.
  const lines: Word[][] = []
  for (const word of inside.toSorted((a, b) => a.y - b.y)) {
    const last = lines.at(-1)
    if (last?.[0] && word.y - last[0].y < 3) last.push(word)
    else lines.push([word])
  }
  return lines
    .flatMap((line) => line.toSorted((a, b) => a.x - b.x).map(({ text }) => text))
    .join(' ')
}

const centre = ({ left, right, top, bottom }: Cell): Pick<Word, 'x' | 'y'> => ({
  x: (left + right) / 2,
  y: (top + bottom) / 2,
})

/** The middle of the column under a heading. */
function columnOf(page: Page, heading: RegExp): number | undefined {
  for (const word of page.words) {
    const cell = cellAt(page, word)
    if (cell && heading.test(textIn(page, cell))) return centre(cell).x
  }
  return undefined
}

export interface Reading {
  readonly purchases: readonly Purchase[]
  /** Codes on the pages whose line could not be read. They are reported, never guessed. */
  readonly unread: readonly string[]
}

/** Reads a whole table. The headings may stand on the first page only. */
export function readTable(pages: readonly Page[]): Reading {
  const purchases: Purchase[] = []
  const unread: string[] = []
  let generic: number | undefined
  let trade: number | undefined
  for (const page of pages) {
    generic = columnOf(page, /^(?:generic|scientific) name$/iu) ?? generic
    trade = columnOf(page, /^(?:trade|brand) name$/iu) ?? trade
    for (const word of page.words) {
      if (!NATIONAL_CODE.test(word.text)) continue
      const found =
        generic !== undefined && trade !== undefined && lineOf(page, word, generic, trade)
      if (found) purchases.push(found)
      else unread.push(word.text)
    }
  }
  return { purchases, unread }
}

function lineOf(page: Page, code: Word, generic: number, trade: number): Purchase | undefined {
  const own = cellAt(page, code)
  const [scientific, brand] = [generic, trade].map((x) => cellAt(page, { x, y: code.y }))
  if (!own || !scientific || !brand) return undefined
  // The three cells of a line begin and end together. Otherwise a cell belongs to several lines.
  const isOneLine = [scientific, brand].every(
    ({ top, bottom }) => Math.abs(top - own.top) < NEAR && Math.abs(bottom - own.bottom) < NEAR,
  )
  const purchase = {
    code: code.text,
    generic: textIn(page, scientific),
    trade: textIn(page, brand),
  }
  return isOneLine && textIn(page, own) === code.text && purchase.generic && purchase.trade
    ? purchase
    : undefined
}
