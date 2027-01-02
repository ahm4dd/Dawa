import { Injectable } from '@nestjs/common'

import { CatalogueService, isRecalled, MedicineFinder } from '@/modules/catalogue/index.js'
import { RequestReader } from '@/modules/discovery/application/ports/request-reader.js'
import { isGoodNews, isPositive } from '@/modules/discovery/domain/policies/answers.js'
import { bestOffers } from '@/modules/discovery/domain/policies/offers.js'
import { RequestReference } from '@/modules/discovery/domain/value-objects/request-reference.vo.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { known } from '@/shared-kernel/known.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { MedicineCard } from '@/modules/catalogue/index.js'
import type {
  AnswerRow,
  BoardRow,
  EarlierPart,
  LineRow,
  OfferedMedicine,
  PatientRow,
} from '@/modules/discovery/application/ports/request-reader.js'
import type { GoodNews } from '@/modules/discovery/domain/policies/answers.js'
import type { NamedPharmacy, OpenCard } from '@/modules/pharmacy/index.js'

type WithMedicine<Line extends LineRow> = Omit<Line, 'medicineId'> & {
  /** Null for a typed name. */
  readonly medicine: MedicineCard | null
}

interface OfferedView {
  readonly medicine: MedicineCard
  readonly packs: number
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
    readonly lines: readonly {
      readonly id: string
      readonly answeredAt: Date
      readonly status: GoodNews
      readonly offered: OfferedView | null
    }[]
  }[]
  readonly earlierOffers: readonly {
    readonly pharmacy: NamedPharmacy
    readonly lineId: string
    readonly answeredAt: Date
    readonly withdrawnAt: Date | null
  }[]
}

export interface BoardEntry extends Omit<BoardRow, 'lines'> {
  readonly lines: readonly (Omit<WithMedicine<BoardRow['lines'][number]>, 'offered'> & {
    readonly offered: OfferedView | null
  })[]
}

export interface EarlierView {
  readonly entries: readonly BoardEntry[]
  readonly areSimilar: boolean
  readonly days: number
  readonly typedDays: number
}

type Pharmacies = Awaited<ReturnType<PharmacyDirectory['cards']>>

type GoodAnswer = AnswerRow & { readonly status: GoodNews }

const isGood = (answer: AnswerRow): answer is GoodAnswer => isGoodNews(answer.status)
const isNew = ({ shownAt }: AnswerRow): boolean => shownAt === null

/** What people see of requests. Names and addresses come from the modules that own them. */
@Injectable()
export class RequestViews {
  constructor(
    private readonly requests: RequestReader,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly parameters: Parameters,
    private readonly finder: MedicineFinder,
  ) {}

  /**
   * What runs and the newest of what is over, or the next older ones after `before`. Also writes down
   * which offers the patient sees here for the first time.
   */
  async listForPatient(patientId: string, before?: string): Promise<PatientRequestView[]> {
    const { visibleAnswers, historyDays: days } = await this.parameters.current()
    const rows = await this.requests.listForPatient(patientId, { days, before })
    const [medicines, pharmacies] = await Promise.all([
      this.catalogue.cards(rows.flatMap((row) => medicinesOf(row.lines, row.answers))),
      this.directory.cards(rows.flatMap(({ askedPharmacies }) => askedPharmacies)),
    ])
    const chosen = rows.map((row) =>
      offersOf(withoutRecalled(row, medicines), pharmacies, visibleAnswers),
    )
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
            lines: shown.map(({ lineId, answeredAt, status, offered }) => ({
              id: lineId,
              answeredAt,
              status,
              offered: withMedicine(offered, medicines),
            })),
          }
        }),
        earlierOffers: answers
          .filter((answer) => !isNew(answer) && !visible.has(answer.id))
          .map(({ pharmacyId, lineId, answeredAt, withdrawnAt }) => {
            const { id, number, name } = known(pharmacies, pharmacyId)
            return { pharmacy: { id, number, name }, lineId, answeredAt, withdrawnAt }
          }),
      }
    })
  }

  async listForPharmacy(pharmacyId: string): Promise<BoardEntry[]> {
    return this.#withCards(await this.requests.listForPharmacy(pharmacyId))
  }

  /** Closed requests of the last `P-71` days, by medicine or reference (FR-RSP-015). */
  async findEarlier(
    pharmacyId: string,
    {
      text,
      ...part
    }: Pick<EarlierPart, 'answer' | 'before'> & { readonly text?: string | undefined },
  ): Promise<EarlierView> {
    const { searchDays: days, typedNameDays: typedDays } = await this.parameters.current()
    const answer = { areSimilar: false, days, typedDays }
    if (text === undefined) {
      const rows = await this.requests.listEarlier(pharmacyId, { ...part, days })
      return { ...answer, entries: await this.#withCards(rows) }
    }
    const { ids, areSimilar } = await this.finder.named(text)
    const publicRef = RequestReference.fromTyped(text)?.toString() ?? null
    const look = async (medicineIds: readonly string[], narrowed: Partial<EarlierPart> = {}) =>
      this.requests.listEarlier(pharmacyId, {
        ...narrowed,
        days,
        found: { medicineIds, typed: text, publicRef },
      })
    // A typed name or a reference that fits exactly comes before medicines with a similar name. Every
    // page looks at the whole list for that, without the filter, so the next one goes on with the same.
    const isExact = !areSimilar || (await look([])).length > 0
    const rows = await look(areSimilar && isExact ? [] : ids, part)
    return { ...answer, entries: await this.#withCards(rows), areSimilar: !isExact }
  }

  async #withCards(rows: readonly BoardRow[]): Promise<BoardEntry[]> {
    const medicines = await this.catalogue.cards(
      rows.flatMap(({ lines }) => medicinesOf(lines, lines)),
    )
    return rows.map((row) => ({
      ...row,
      lines: withMedicines(row.lines, medicines).map(({ offered, ...line }) => ({
        ...line,
        offered: withMedicine(offered, medicines),
      })),
    }))
  }
}

/** Every medicine that a list has to name. */
const medicinesOf = (
  lines: readonly LineRow[],
  answers: readonly { readonly offered: OfferedMedicine | null }[],
): string[] =>
  [...lines, ...answers.map(({ offered }) => offered)].flatMap((each) =>
    each?.medicineId ? [each.medicineId] : [],
  )

const withMedicine = (
  offered: OfferedMedicine | null,
  medicines: ReadonlyMap<string, MedicineCard>,
): OfferedView | null =>
  offered && { medicine: known(medicines, offered.medicineId), packs: offered.packs }

const withMedicines = <Line extends LineRow>(
  lines: readonly Line[],
  medicines: ReadonlyMap<string, MedicineCard>,
): WithMedicine<Line>[] =>
  lines.map(({ medicineId, ...line }) => ({
    ...line,
    medicine: medicineId === null ? null : known(medicines, medicineId),
  }))

/** An offer of a medicine that was recalled since is none any more (FR-ADM-042). */
const withoutRecalled = (
  row: PatientRow,
  medicines: ReadonlyMap<string, MedicineCard>,
): PatientRow => ({
  ...row,
  answers: row.answers.filter(
    ({ offered }) => !offered || !isRecalled(known(medicines, offered.medicineId)),
  ),
})

/** The offers of one request that the patient sees now, with the answers behind them. */
function offersOf(
  { lines, answers, closed, ended }: PatientRow,
  pharmacies: Pharmacies,
  most: number,
): { readonly pharmacyId: string; readonly answers: readonly GoodAnswer[] }[] {
  const standing = answers
    .filter((each) => isGood(each))
    .filter(
      ({ pharmacyId, withdrawnAt, shownAt }) =>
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
    lines: own.map((answer) => ({ ...answer, isPositive: isPositive(answer.status) })),
  }))
  return bestOffers(all, most).map(({ pharmacyId }) => ({
    pharmacyId,
    answers: byPharmacy.get(pharmacyId) ?? [],
  }))
}
