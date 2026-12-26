import { createContext, use } from 'react'

import type { Medicine } from '@dawa/contracts'

interface Chosen {
  readonly medicine: Medicine | null
  readonly choose: (medicine: Medicine | null) => void
}

/** The list chooses a medicine, and the bar at the bottom asks how many packs. */
export const ChosenMedicine = createContext<Chosen>({ medicine: null, choose: () => {} })

export const useChosen = (): Chosen => use(ChosenMedicine)
