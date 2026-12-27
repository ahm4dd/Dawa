import { createContext, use } from 'react'

import type { AskBody, Medicine, TypedName } from '@dawa/contracts'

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

export const questionOf = (list: readonly Wanted[]): AskBody => ({
  lines: list.map(({ medicine, typed, packs }) =>
    medicine ? { medicineId: medicine.id, packs } : { typed, packs },
  ),
})

interface WantedState {
  readonly list: readonly Wanted[]
  readonly setList: (list: readonly Wanted[]) => void
}

/** Only for this visit, like the medicines that were looked at: nothing is stored on the phone. */
export const WantedContext = createContext<WantedState>({ list: [], setList: () => {} })

export const useWanted = (): WantedState => use(WantedContext)
