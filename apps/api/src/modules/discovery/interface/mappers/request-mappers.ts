import { toPharmacyDetails } from '@/modules/pharmacy/index.js'

import type { GivenAnswer } from '@/modules/discovery/application/ports/answer.repository.js'
import type {
  BoardEntry,
  EarlierView,
  PatientRequestView,
} from '@/modules/discovery/application/queries/request-views.js'
import type { AnswerStatus, GoodNews } from '@/modules/discovery/domain/policies/answers.js'
import type {
  Answer,
  EarlierRequests,
  LineAnswer,
  PatientRequest,
  PharmacyRequest,
} from '@dawa/contracts'

const ANSWERS = {
  AVAILABLE: 'available',
  PARTIAL: 'partial',
  ALTERNATIVE: 'alternative',
  UNLISTED: 'unlisted',
  UNAVAILABLE: 'unavailable',
  NOT_ASKABLE: 'not-askable',
} as const satisfies Record<AnswerStatus, Answer>

const STATUS = {
  'available': 'AVAILABLE',
  'unlisted': 'UNLISTED',
  'unavailable': 'UNAVAILABLE',
  'not-askable': 'NOT_ASKABLE',
} as const satisfies Record<Exclude<Answer, 'partial' | 'alternative'>, AnswerStatus>

/** The answers that a patient sees one by one. The others are only counted (FR-RSP-009). */
const GOOD_NEWS = {
  AVAILABLE: 'available',
  PARTIAL: 'partial',
  ALTERNATIVE: 'alternative',
  UNLISTED: 'unlisted',
} as const satisfies Record<GoodNews, Answer>

/** Maps a patient request read view to the public `@dawa/contracts` DTO. */
export const toPatientRequest = (view: PatientRequestView): PatientRequest => ({
  id: view.id,
  reference: view.publicRef,
  lines: [...view.lines],
  askedAt: view.askedAt.toISOString(),
  progress: { asked: view.asked, answered: view.answered },
  offers: view.offers.map(({ pharmacy, lines }) => ({
    pharmacy: toPharmacyDetails(pharmacy),
    lines: lines.map(({ id, answeredAt, status, offered }) => ({
      id,
      answeredAt: answeredAt.toISOString(),
      answer: GOOD_NEWS[status],
      offered,
    })),
  })),
  earlierOffers: view.earlierOffers.map(({ pharmacy, lineId, answeredAt, withdrawnAt }) => ({
    pharmacy,
    lineId,
    answeredAt: answeredAt.toISOString(),
    withdrawnAt: withdrawnAt?.toISOString() ?? null,
  })),
  answersUntil: view.answersUntil.toISOString(),
  expiresAt: view.expiresAt.toISOString(),
  closed: view.closed,
  ended: view.ended,
})

/** Maps a pharmacy board entry to the patient-anonymous `@dawa/contracts` DTO (INV-03). */
export const toPharmacyRequest = ({
  id,
  publicRef,
  lines,
  askedAt,
  answerUntil,
  closed,
}: BoardEntry): PharmacyRequest => ({
  id,
  reference: publicRef,
  lines: lines.map(({ answer, ...line }) => ({ ...line, answer: answer && ANSWERS[answer] })),
  askedAt: askedAt.toISOString(),
  answerUntil: answerUntil.toISOString(),
  closed,
})

export const toEarlierRequests = ({ entries, ...view }: EarlierView): EarlierRequests => ({
  ...view,
  requests: entries.map((entry) => toPharmacyRequest(entry)),
})

/** Converts a validated contract answer into the domain/application answer shape. */
export function toGivenAnswer(given: LineAnswer): GivenAnswer {
  const { lineId } = given
  if (given.answer === 'partial') return { lineId, status: 'PARTIAL', packs: given.packs }
  if (given.answer === 'alternative') {
    return { lineId, status: 'ALTERNATIVE', medicineId: given.medicineId, packs: given.packs }
  }
  return { lineId, status: STATUS[given.answer] }
}
