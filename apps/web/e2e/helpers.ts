// The functions inside `page.evaluate` run in the browser, so they cannot use anything from outside.
/* oxlint-disable unicorn/consistent-function-scoping */
import { messagesIn } from '@dawa/i18n'
import { expect, test as base } from '@playwright/test'
import { IntlMessageFormat } from 'intl-messageformat'

import type { Language, MessageKey } from '@dawa/i18n'
import type { Browser, BrowserContextOptions, FrameLocator, Locator, Page } from '@playwright/test'

export const SCREENSHOTS = 'test-results/screens'

/**
 * Closes every page that the test has opened. Each keeps its live connection, so pages of earlier
 * tests would slow down all later ones. Not for the accounts, whose tests continue one story.
 */
export const test = base.extend<{ closesPages: null }>({
  closesPages: [
    async ({ browser }, use) => {
      await use(null)
      await Promise.all(browser.contexts().map(async (context) => context.close()))
    },
    { auto: true },
  ],
})

/** Opens a page as its own person, in one language. */
export async function open(
  browser: Browser,
  path: string,
  language: Language,
  options: BrowserContextOptions = {},
): Promise<Page> {
  const context = await browser.newContext(options)
  await context.addInitScript((value) => localStorage.setItem('dawa.language', value), language)
  const page = await context.newPage()
  await page.goto(path)
  return page
}

/** Waits until every movement that ends has ended. */
export async function atRest(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    // Soft scrolling is no animation for the browser, so the place is compared.
    const rest = globalThis as unknown as { place?: number; still?: number }
    rest.still = rest.place === scrollY ? (rest.still ?? 0) + 1 : 0
    rest.place = scrollY
    const isStill = document
      .getAnimations()
      .every(({ effect }) => effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY)
    if (!isStill || rest.still < 6) return false
    rest.still = 0
    return true
  })
}

/**
 * Clicks, and returns the size of what moves then, at exact moments from start to end.
 * Counting drawn pictures instead would depend on the speed of the computer.
 */
export async function sizesAfterClick(
  page: Page,
  click: string,
  moving: string,
  side: 'width' | 'height',
): Promise<number[]> {
  return page.evaluate(
    async ([button, target, measured]) => {
      document.querySelector<HTMLElement>(button)?.click()
      for (let count = 0; count < 120; count += 1) {
        await new Promise(requestAnimationFrame)
        const element = document.querySelector(target)
        const movement = element?.getAnimations().find(({ playState }) => playState === 'running')
        if (!element || !movement) continue
        movement.pause()
        const end = Number(movement.effect?.getComputedTiming().endTime)
        const sizes = [0, 0.2, 0.4, 0.6, 0.8, 0.9, 0.99].map((part) => {
          movement.currentTime = end * part
          return element.getBoundingClientRect()[measured]
        })
        movement.play()
        return sizes
      }
      return []
    },
    [click, moving, side] as const,
  )
}

/** Searches as a patient does, and opens the first medicine with this name. */
export async function find(page: Page | FrameLocator, name: string): Promise<void> {
  await page.locator('.finder input').fill(name)
  const first = page.locator('.result').first()
  // The list follows a moment after the last letter.
  await expect(first).toContainText(name, { ignoreCase: true })
  await first.click()
  await expect(page.getByRole('radio').first()).toBeVisible()
}

/** Finds a medicine, and chooses its first strength. */
export async function pick(page: Page | FrameLocator, name: string): Promise<Locator> {
  await find(page, name)
  const first = page.getByRole('radio', { name: startsWith(name) }).first()
  await first.click()
  return first
}

const startsWith = (name: string): RegExp =>
  new RegExp(`^${name.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`)}`, 'iu')

/** A tab, and never a notice: those are links too, and may say the same word. */
export function tab(page: Page, name: string): Locator {
  return page.locator('.tabs').getByRole('link', { name })
}

/** While a menu grows, its items move away from under a click. */
export async function menuAtRest(page: Page): Promise<void> {
  await expect(page.getByRole('menu')).toBeVisible()
  await atRest(page)
}

/** Nothing scrolls sideways, is cut off, lies on something else, or is broken inside a word. */
export async function expectToFit(page: Page): Promise<void> {
  const faults = await page.evaluate(() => {
    const found: string[] = []
    const { scrollWidth, clientWidth } = document.documentElement
    if (scrollWidth > clientWidth)
      found.push(`the page is ${scrollWidth - clientWidth} px too wide`)

    for (const label of document.querySelectorAll('.mantine-Button-label')) {
      // Kurdish and Arabic letters have marks far below the line.
      const clipped = getComputedStyle(label).overflowY !== 'visible'
      const room = (clipped ? label : label.closest('button, a'))?.clientHeight ?? 0
      if (label.scrollWidth > label.clientWidth || label.scrollHeight > room) {
        found.push(`cut off: ${label.textContent}`)
      }
    }
    // A list hides what reaches over its edge: it was the last letter of a pickup code. What nobody
    // sees, such as the real checkbox below a switch, may be larger.
    for (const list of document.querySelectorAll('.rows, .card')) {
      const edge = list.getBoundingClientRect()
      for (const part of list.querySelectorAll('*:not(svg *)')) {
        if (!part.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        // A <wbr> has no place of its own.
        if (part.getClientRects().length === 0) continue
        const { left, right } = part.getBoundingClientRect()
        const over = Math.round(Math.max(edge.left - left, right - edge.right))
        if (over > 1)
          found.push(
            `${over} px over the edge: <${part.getAttribute('class')}> ${part.textContent}`,
          )
      }
    }
    for (const label of document.querySelectorAll('.tabs__label')) {
      if (label.scrollWidth > label.clientWidth) found.push(`shortened: ${label.textContent}`)
    }

    // What floats lies on the content on purpose, wherever the page has been scrolled to.
    const isFloating = (element: Element): boolean =>
      element.closest('.tabs, .dock, .running, .toast, .alerts, .sheet, .menu, .finder') !== null
    const pieces: { text: string; box: DOMRect; parent: Element }[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const { data = '', parentElement: parent } = walker.currentNode as Text
      if (!parent || parent.closest('script, style, .sr, .mantine-VisuallyHidden-root')) continue
      // What is folded away keeps its measures, but nobody sees it.
      if (!parent.checkVisibility()) continue
      const range = document.createRange()
      // After a hyphen a line may end: "Prolonged-" and "release".
      for (const { 0: word, index } of data.matchAll(/[^\s-]+-?/gu)) {
        range.setStart(walker.currentNode, index)
        range.setEnd(walker.currentNode, index + word.length)
        const tops = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)))
        if (tops.size > 1) found.push(`broken word: ${word}`)
      }
      range.selectNodeContents(walker.currentNode)
      const box = range.getBoundingClientRect()
      // Letters can also stick out of their own element, whose box then still fits.
      const list = parent.closest('.rows, .card')?.getBoundingClientRect()
      const over =
        list && box.width > 0 ? Math.max(list.left - box.left, box.right - list.right) : 0
      if (over > 1) found.push(`${Math.round(over)} px over the edge: ${data}`)
      if (box.width > 0 && !isFloating(parent)) pieces.push({ text: data, box, parent })
    }
    // Pictures and signs count too: the fault was a green square on top of its own label.
    for (const mark of document.querySelectorAll('.page .icon, .page .picture, .page .mark')) {
      if (isFloating(mark) || !mark.checkVisibility()) continue
      pieces.push({
        text: `<${mark.classList[0]}>`,
        box: mark.getBoundingClientRect(),
        parent: mark,
      })
    }
    for (const [index, one] of pieces.entries()) {
      for (const two of pieces.slice(index + 1)) {
        if (one.parent.contains(two.parent) || two.parent.contains(one.parent)) continue
        const x = Math.min(one.box.right, two.box.right) - Math.max(one.box.left, two.box.left)
        const y = Math.min(one.box.bottom, two.box.bottom) - Math.max(one.box.top, two.box.top)
        // Line boxes are higher than letters, so neighbouring lines may touch a little.
        if (x > 2 && y > 6) found.push(`overlap: ${one.text} / ${two.text}`)
      }
    }
    return found
  })
  expect(faults).toEqual([])
}

/** Every visible text is readable against the pixels that are really behind it (NFR-ACC-01). */
export async function expectContrast(page: Page): Promise<void> {
  await atRest(page)
  const texts = await page.evaluate(() => {
    const found = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const { data = '', parentElement: parent } = walker.currentNode as Text
      if (!data.trim() || !parent || parent.closest('script, style, :disabled')) continue
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      const { x, y, width, height, top, bottom } = range.getBoundingClientRect()
      if (width < 3 || height < 3 || top < 0 || bottom > innerHeight) continue
      // Text of the page that passes behind a floating control is not read there.
      const isOnTop = [0.02, 0.5, 0.98].every((part) => {
        const there = document.elementFromPoint(x + width / 2, y + height * part)
        return there !== null && (there.contains(parent) || parent.contains(there))
      })
      if (!isOnTop) continue
      const { color, fontSize, fontWeight } = getComputedStyle(parent)
      const size = Number(fontSize.replace('px', ''))
      const isLarge = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700)
      found.push({ text: data.trim(), x, y, width, height, color, least: isLarge ? 3 : 4.5 })
    }
    return found
  })
  const photograph = async (style = ''): Promise<string> =>
    (await page.screenshot({ scale: 'css', animations: 'disabled', style })).toString('base64')
  const shown = await photograph()
  const hidden = await photograph('* { color: transparent !important }')
  const faults = await page.evaluate(
    async ([found, before, after]) => {
      const load = async (picture: string): Promise<OffscreenCanvasRenderingContext2D> => {
        const bytes = Uint8Array.from(atob(picture), (each) => each.codePointAt(0) ?? 0)
        const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
        if (!context) throw new Error('no canvas')
        context.drawImage(image, 0, 0)
        return context
      }
      const light = (rgb: readonly number[]): number => {
        const [red = 0, green = 0, blue = 0] = rgb.map((value) => {
          const part = value / 255
          return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue
      }
      const [withText, without] = await Promise.all([load(before), load(after)])
      return found.flatMap(({ text, x, y, width, height, color, least }) => {
        const letters = withText.getImageData(x, y, width, height).data
        const behind = without.getImageData(x, y, width, height).data
        const ink = (color.match(/[\d.]+/gu) ?? []).slice(0, 3).map(Number)
        const far = (one: readonly number[], two: readonly number[]): number =>
          one.reduce((sum, value, index) => sum + Math.abs(value - (two[index] ?? 0)), 0)
        const ratios: number[] = []
        for (let at = 0; at < letters.length; at += 4) {
          const letter = [...letters.subarray(at, at + 3)]
          const ground = [...behind.subarray(at, at + 3)]
          // Only the inside of the letters: there the text colour is really visible.
          if (far(letter, ink) > 90) continue
          const [low = 0, high = 0] = [light(ink), light(ground)].toSorted((a, b) => a - b)
          ratios.push((high + 0.05) / (low + 0.05))
        }
        const worst = ratios.toSorted((a, b) => a - b)[Math.floor(ratios.length * 0.03)] ?? 99
        return worst < least ? [`${text}: ${worst.toFixed(1)}`] : []
      })
    },
    [texts, shown, hidden] as const,
  )
  expect(faults, 'texts with too little contrast').toEqual([])
}

const SAMPLE_NAMES = {
  en: 'Demo Pharmacy',
  ckb: 'دەرمانخانەی نموونەیی',
  ar: 'الصيدلية التجريبية',
} as const satisfies Record<Language, string>

/** The trade name of an invented pharmacy of the demo. */
export const sampleName = (language: Language, number: number): string =>
  `${SAMPLE_NAMES[language]} ${number}`

/** The texts of the app with their values filled in, as the app does it: also "1 pack, 2 packs". */
export const textsIn =
  (language: Language) =>
  (key: MessageKey, values: Record<string, string | number> = {}): string =>
    String(new IntlMessageFormat(messagesIn(language)[key], language).format(values))
