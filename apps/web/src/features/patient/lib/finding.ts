import { createContext, use } from 'react'

import { NOTHING_SEARCHED } from './earlier'

import type { EarlierSearch } from './earlier'
import type { MedicineForm } from '@dawa/contracts'

/** A medicine that was looked at, as the person knows it. */
export interface Opened {
  readonly id: string
  readonly title: string
  /** If it was found by its brand. */
  readonly brand?: string
  readonly form: MedicineForm
}

export interface Finding {
  readonly text: string
  readonly form: MedicineForm | 'all'
  /**
   * The newest first. Only for this visit: a phone may belong to a family, and a medicine says a
   * lot about a person, so nothing is stored.
   */
  readonly opened: readonly Opened[]
  /** What is searched among the earlier requests, for the same reason only for this visit. */
  readonly earlier: EarlierSearch
}

export const NOTHING_TYPED: Finding = {
  text: '',
  form: 'all',
  opened: [],
  earlier: NOTHING_SEARCHED,
}

const MOST_OPENED = 5

/** Each name once. Another search may open another line of the same medicine. */
export const withOpened = (opened: readonly Opened[], next: Opened): Opened[] =>
  [
    next,
    ...opened.filter(({ title, brand }) => title !== next.title || brand !== next.brand),
  ].slice(0, MOST_OPENED)

interface FindingState extends Finding {
  readonly change: (next: Partial<Finding>) => void
}

/** What was typed stays while a medicine is open, and when the connection comes back. */
export const FindingContext = createContext<FindingState>({ ...NOTHING_TYPED, change: () => {} })

export const useFinding = (): FindingState => use(FindingContext)
