import { toPharmacyDetails } from '@/modules/pharmacy/index.js'

import type { GivenAnswer } from '@/modules/discovery/application/ports/answer.repository.js'
import type {
  BoardEntry,
  PatientRequestView,
} from '@/modules/discovery/application/queries/request-views.js'
import type { LineAnswer, PatientRequest, PharmacyRequest } from '@dawa/contracts'

const STATUS = { available: 'AVAILABLE', unavailable: 'UNAVAILABLE' } as const
const ANSWERS = { AVAILABLE: 'available', UNAVAILABLE: 'unavailable' } as const

/** Maps a patient request read view to the public `@dawa/contracts` DTO. */
export const toPatientRequest = (view: PatientRequestView): PatientRequest => ({
  id: view.id,
  reference: view.publicRef,
  lines: [...view.lines],
  askedAt: view.askedAt.toISOString(),
  progress: { asked: view.asked, answered: view.answered },
  offers: view.offers.map(({ pharmacy, lines }) => ({
    pharmacy: toPharmacyDetails(pharmacy),
    lines: lines.map(({ id, answeredAt }) => ({ id, answeredAt: answeredAt.toISOString() })),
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

/** Converts a validated contract answer into the domain/application answer shape. */
export const toGivenAnswer = ({ lineId, answer }: LineAnswer): GivenAnswer => ({
  lineId,
  status: STATUS[answer],
})
