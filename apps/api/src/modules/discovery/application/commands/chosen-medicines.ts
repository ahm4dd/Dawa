import type { LineAnswer } from '@/modules/discovery/domain/policies/answers.js'

/**
 * The medicines of the list that a pharmacist takes typed names for. They are locked before the
 * request is (SAD §10.5), so that none is blocked while somebody offers it (INV-09).
 */
export const chosenIn = (answers: readonly LineAnswer[]): string[] => [
  ...new Set(
    answers.flatMap((answer) => (answer.status === 'ALTERNATIVE' ? [answer.medicineId] : [])),
  ),
]
