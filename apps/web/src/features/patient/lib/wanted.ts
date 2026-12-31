import { createContext, use } from 'react'

import type { AskBody, Medicine, RequestLine, TypedName } from '@dawa/contracts'

/** One medicine of the list that the patient is putting together (FR-REQ-001), or a typed name. */
export type Wanted =
  | { readonly medicine: Medicine; readonly typed?: null; readonly packs: number }
  | { readonly medicine: null; readonly typed: TypedName; readonly packs: number }

/** The server compares typed names more strictly. This only keeps one row for one name. */
export const keyOf = ({ medicine, typed }: Wanted): string =>
  medicine
    ? medicine.id
    : [typed.name, typed.strength, typed.form].map((part) => part?.toLowerCase()).join('\n')

/** The same medicine twice would only be a wrong number (FR-REQ-003). */
export const withWanted = (list: readonly Wanted[], next: Wanted): Wanted[] =>
  list.some((each) => keyOf(each) === keyOf(next))
    ? list.map((each) => (keyOf(each) === keyOf(next) ? next : each))
    : [...list, next]

export const without = (list: readonly Wanted[], gone: Wanted): Wanted[] =>
  list.filter((each) => keyOf(each) !== keyOf(gone))

/**
 * The medicines of an earlier request (FR-REQ-015). Not those whose typed name was deleted, and not
 * those that are not offered any more. What is in the list already stays, with its number.
 */
export function withEarlier(
  list: readonly Wanted[],
  lines: readonly RequestLine[],
  offered: ReadonlySet<string>,
): { readonly list: Wanted[]; readonly leftOut: number } {
  const known = new Set(list.map((each) => keyOf(each)))
  const again = lines.flatMap(({ medicine, typed, packs }): Wanted[] => {
    if (medicine) return offered.has(medicine.id) ? [{ medicine, packs }] : []
    return typed ? [{ medicine, typed, packs }] : []
  })
  return {
    list: [...list, ...again.filter((each) => !known.has(keyOf(each)))],
    leftOut: lines.length - again.length,
  }
}

export const questionOf = (list: readonly Wanted[]): AskBody => ({
  lines: list.map(({ medicine, typed, packs }) =>
    medicine ? { medicineId: medicine.id, packs } : { typed, packs },
  ),
})

/** What stood at that place of a question. Null if it is not in the list any more. */
export function stillWanted(
  list: readonly Wanted[],
  question: AskBody | undefined,
  place: number | undefined,
): Wanted | null | undefined {
  const asked = place === undefined ? undefined : question?.lines[place]
  if (!asked) return undefined
  const key = 'typed' in asked ? keyOf({ medicine: null, ...asked }) : asked.medicineId
  return list.find((each) => keyOf(each) === key) ?? null
}

interface WantedState {
  readonly list: readonly Wanted[]
  readonly setList: (list: readonly Wanted[]) => void
}

/** Only for this visit, like the medicines that were looked at: nothing is stored on the phone. */
export const WantedContext = createContext<WantedState>({ list: [], setList: () => {} })

export const useWanted = (): WantedState => use(WantedContext)
