import { createContext, use } from 'react'

interface Chosen {
  /** Empty while nothing is chosen. */
  readonly medicineId: string
  readonly choose: (medicineId: string) => void
}

/** The list chooses a medicine, and the bar at the bottom asks how many packs. */
export const ChosenMedicine = createContext<Chosen>({ medicineId: '', choose: () => {} })

export const useChosen = (): Chosen => use(ChosenMedicine)
