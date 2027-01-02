import { DomainError } from '@/shared-kernel/domain-error.js'

/**
 * A medicine that is not in the list, in the words of the patient (FR-REQ-017). It does not say
 * which medicine it is: only the answer of a pharmacist does (DR-13).
 */
export interface TypedName {
  readonly name: string
  /** Null if the patient does not know it. */
  readonly strength: string | null
  readonly form: string | null
}

/** Everything that was typed, as one text. */
export const wholeText = ({ name, strength, form }: TypedName): string =>
  [name, strength, form].filter(Boolean).join(' ')

/** What the list says about it. */
type Known = 'controlled' | 'nearly-controlled' | 'listed' | 'recalled' | 'free'

/**
 * The database refuses the first one too, and what is not the name of a medicine at all. `line` says
 * where in the question it stands.
 */
export function assertCanBeTyped(kind: Known, line: number): void {
  // No detail says which name it was: details are for developers, and may be written down.
  if (kind === 'controlled') {
    throw new DomainError('name-controlled', 'This medicine cannot be asked for here', { line })
  }
  if (kind === 'nearly-controlled') {
    throw new DomainError('name-nearly-controlled', 'Nearly the name of a controlled medicine', {
      line,
    })
  }
  if (kind === 'listed') {
    throw new DomainError('name-listed', 'A medicine of the list has this name', { line })
  }
  if (kind === 'recalled') {
    throw new DomainError('name-recalled', 'All packs of this medicine are recalled', { line })
  }
}
