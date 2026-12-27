import { Injectable } from '@nestjs/common'

import { CatalogueService } from '@/modules/catalogue/index.js'
import { RequestRepository } from '@/modules/discovery/application/request.repository.js'
import { bestOffers } from '@/modules/discovery/domain/offers.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { known } from '@/shared-kernel/known.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { MedicineCard } from '@/modules/catalogue/index.js'
import type {
  AnswerRow,
  BoardRow,
  LineRow,
  PatientRow,
} from '@/modules/discovery/application/request.repository.js'
import type { KnownPharmacy, OpenCard } from '@/modules/pharmacy/index.js'

type WithMedicine<Line extends LineRow> = Omit<Line, 'medicineId'> & {
  readonly medicine: MedicineCard
}

export interface PatientRequestView extends Omit<
  PatientRow,
  'lines' | 'askedPharmacies' | 'answers'
> {
  readonly lines: readonly WithMedicine<LineRow>[]
  readonly asked: number
  readonly answered: number
  readonly offers: readonly {
    readonly pharmacy: OpenCard
    readonly lines: readonly { readonly id: string; readonly answeredAt: Date }[]
  }[]
  readonly earlierOffers: readonly {
    readonly pharmacy: KnownPharmacy
    readonly lineId: string
    readonly answeredAt: Date
    readonly withdrawnAt: Date | null
  }[]
}

export interface BoardEntry extends Omit<BoardRow, 'lines'> {
  readonly lines: readonly WithMedicine<BoardRow['lines'][number]>[]
}

type Pharmacies = Awaited<ReturnType<PharmacyDirectory['cards']>>

const isOpenAt = ({ openings: [first] }: OpenCard, now: Date): boolean =>
  first !== undefined &&
  (first.from === null || first.from <= now) &&
  (first.until === null || first.until > now)

const isNew = ({ shownAt }: AnswerRow): boolean => shownAt === null

/** What people see of requests. Names and addresses come from the modules that own them. */
@Injectable()
export class RequestViews {
  constructor(
    private readonly requests: RequestRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly parameters: Parameters,
  ) {}

  /** Also writes down which offers the patient sees here for the first time. */
  async listForPatient(patientId: string): Promise<PatientRequestView[]> {
    const rows = await this.requests.listForPatient(patientId)
    const [medicines, pharmacies, { visibleAnswers }] = await Promise.all([
      this.catalogue.cards(rows.flatMap(({ lines }) => lines.map(({ medicineId }) => medicineId))),
      this.directory.cards(rows.flatMap(({ askedPharmacies }) => askedPharmacies)),
      this.parameters.current(),
    ])
    const now = new Date()
    const chosen = rows.map((row) => offersOf(row, pharmacies, visibleAnswers, now))
    const shownNow = await this.requests.markShown(
      chosen
        .flat()
        .flatMap(({ answers }) => answers.filter((answer) => isNew(answer)).map(({ id }) => id)),
    )
    return rows.map(({ lines, askedPharmacies, answers, ...row }, index) => {
      const own = answers.filter(({ withdrawnAt }) => withdrawnAt === null)
      const haveAnswered = new Set(own.map(({ pharmacyId }) => pharmacyId))
      // They will not answer any more, so nobody waits for them. The patient only sees a number.
      const silent = askedPharmacies.filter(
        (id) => !haveAnswered.has(id) && !known(pharmacies, id).isActive,
      )
      const offers = (chosen[index] ?? [])
        // Taken back between reading it and showing it.
        .map((offer) => ({
          ...offer,
          answers: offer.answers.filter((answer) => !isNew(answer) || shownNow.has(answer.id)),
        }))
        .filter((offer) => offer.answers.length > 0)
      const visible = new Set(offers.flatMap((offer) => offer.answers.map(({ id }) => id)))
      return {
        ...row,
        lines: withMedicines(lines, medicines),
        asked: askedPharmacies.length,
        answered: haveAnswered.size + silent.length,
        offers: offers.map(({ pharmacyId, answers: shown }) => {
          const { isActive: _, ...pharmacy } = known(pharmacies, pharmacyId)
          return {
            pharmacy,
            lines: shown.map(({ lineId, answeredAt }) => ({ id: lineId, answeredAt })),
          }
        }),
        earlierOffers: answers
          .filter((answer) => !isNew(answer) && !visible.has(answer.id))
          .map(({ pharmacyId, lineId, answeredAt, withdrawnAt }) => {
            const { id, number } = known(pharmacies, pharmacyId)
            return { pharmacy: { id, number }, lineId, answeredAt, withdrawnAt }
          }),
      }
    })
  }

  async listForPharmacy(pharmacyId: string): Promise<BoardEntry[]> {
    const rows = await this.requests.listForPharmacy(pharmacyId)
    const medicines = await this.catalogue.cards(
      rows.flatMap(({ lines }) => lines.map(({ medicineId }) => medicineId)),
    )
    return rows.map((row) => ({ ...row, lines: withMedicines(row.lines, medicines) }))
  }
}

const withMedicines = <Line extends LineRow>(
  lines: readonly Line[],
  medicines: ReadonlyMap<string, MedicineCard>,
): WithMedicine<Line>[] =>
  lines.map(({ medicineId, ...line }) => ({ ...line, medicine: known(medicines, medicineId) }))

/** The offers of one request that the patient sees now, with the answers behind them. */
function offersOf(
  { lines, answers, closed, ended }: PatientRow,
  pharmacies: Pharmacies,
  most: number,
  now: Date,
): { readonly pharmacyId: string; readonly answers: readonly AnswerRow[] }[] {
  const standing = answers.filter(
    ({ pharmacyId, status, withdrawnAt, shownAt }) =>
      status === 'AVAILABLE' &&
      withdrawnAt === null &&
      // Nobody is sent to a pharmacy that does not take part any more (INV-21).
      known(pharmacies, pharmacyId).isActive &&
      // When it is over, nobody needs to hear of one more pharmacy (INV-11).
      (shownAt !== null || !(closed || ended)),
  )
  const byPharmacy = Map.groupBy(
    // In the order of the request.
    lines.flatMap(({ id }) => standing.filter(({ lineId }) => lineId === id)),
    ({ pharmacyId }) => pharmacyId,
  )
  const all = [...byPharmacy].map(([pharmacyId, own]) => ({
    pharmacyId,
    isOpen: isOpenAt(known(pharmacies, pharmacyId), now),
    lines: own,
  }))
  return bestOffers(
    all,
    lines.map(({ id }) => id),
    most,
  ).map(({ pharmacyId }) => ({ pharmacyId, answers: byPharmacy.get(pharmacyId) ?? [] }))
}
