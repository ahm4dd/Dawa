import { isPositive } from '@/modules/discovery/domain/policies/answers.js'

import type {
  AskedRequest,
  GivenAnswer,
} from '@/modules/discovery/application/ports/answer.repository.js'
import type { LineAnswer } from '@/modules/discovery/domain/policies/answers.js'

/** The medicines of the list that a pharmacist takes typed names for. */
export const chosenIn = (answers: readonly LineAnswer[]): string[] =>
  answers.flatMap((answer) => (answer.status === 'ALTERNATIVE' ? [answer.medicineId] : []))

/**
 * The medicines that the patient named and this pharmacy offers. Read before the request is locked,
 * because medicines come first in the order of the locks (SAD §10.5): the lines of a request never
 * change (INV-25).
 */
export const offeredIn = (
  { lines }: Pick<AskedRequest, 'lines'>,
  answers: readonly GivenAnswer[],
): string[] => {
  const offered = new Set(
    answers.flatMap(({ lineId, status }) => (isPositive(status) ? [lineId] : [])),
  )
  return lines.flatMap(({ id, medicineId }) => (medicineId && offered.has(id) ? [medicineId] : []))
}
