/** All lines with the same typed name, however it was written. Names nobody (FR-CAT-021). */
export interface TypedNameGroup {
  readonly key: string
  readonly name: string
  readonly strength: string | null
  readonly form: string | null
  readonly times: number
  /** A pharmacy has answered `NOT_ASKABLE` since somebody has looked at it (FR-RSP-014). */
  readonly isReported: boolean
}

/** What the page has shown to the person who decides. */
export type SeenTypedName = Pick<TypedNameGroup, 'key' | 'isReported'>

/** The typed names that an administrator still has to look at. */
export abstract class TypedNameReview {
  /** Reported ones first, then the most frequent. Without what is blocked by now. */
  abstract waiting(): Promise<TypedNameGroup[]>
  /** False if it does not wait any more, or a pharmacy has reported it and the person did not see. */
  abstract markChecked(seen: SeenTypedName, by: string, at: Date): Promise<boolean>
}
