import { createContext, use } from 'react'

import type { Medicine } from '@dawa/contracts'

/** One medicine of the list that the patient is putting together (FR-REQ-001). */
export interface Wanted {
  readonly medicine: Medicine
  readonly packs: number
}

/** The same medicine twice would only be a wrong number (FR-REQ-003). */
export const withWanted = (list: readonly Wanted[], next: Wanted): Wanted[] =>
  list.some(({ medicine }) => medicine.id === next.medicine.id)
    ? list.map((each) => (each.medicine.id === next.medicine.id ? next : each))
    : [...list, next]

interface WantedState {
  readonly list: readonly Wanted[]
  readonly setList: (list: readonly Wanted[]) => void
}

/** Only for this visit, like the medicines that were looked at: nothing is stored on the phone. */
export const WantedContext = createContext<WantedState>({ list: [], setList: () => {} })

export const useWanted = (): WantedState => use(WantedContext)
