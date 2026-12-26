import { Injectable } from '@nestjs/common'

import { CatalogueService } from '@/modules/catalogue/index.js'
import { RequestRepository } from '@/modules/discovery/application/request.repository.js'
import { seenAndWithdrawn } from '@/modules/discovery/domain/request.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { known } from '@/shared-kernel/known.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { MedicineCard } from '@/modules/catalogue/index.js'
import type { BoardRow, PatientRow } from '@/modules/discovery/application/request.repository.js'
import type { KnownPharmacy, OpenCard } from '@/modules/pharmacy/index.js'

export interface PatientRequestView extends Omit<
  PatientRow,
  'medicineId' | 'askedPharmacies' | 'answers' | 'paramVersion'
> {
  readonly medicine: MedicineCard
  readonly asked: number
  readonly answered: number
  readonly offers: readonly { readonly pharmacy: OpenCard; readonly answeredAt: Date }[]
  readonly withdrawn: readonly {
    readonly pharmacy: KnownPharmacy
    readonly answeredAt: Date
    readonly withdrawnAt: Date
  }[]
}

export interface BoardEntry extends Omit<BoardRow, 'medicineId'> {
  readonly medicine: MedicineCard
}

/** What people see of requests. Names and addresses come from the modules that own them. */
@Injectable()
export class RequestViews {
  constructor(
    private readonly requests: RequestRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly parameters: Parameters,
  ) {}

  async listForPatient(patientId: string): Promise<PatientRequestView[]> {
    const rows = await this.requests.listForPatient(patientId)
    const [medicines, pharmacies, visible] = await Promise.all([
      this.catalogue.cards(rows.map(({ medicineId }) => medicineId)),
      this.directory.cards(rows.flatMap(({ askedPharmacies }) => askedPharmacies)),
      this.#visibleAnswers(rows),
    ])
    return rows.map(({ medicineId, askedPharmacies, answers, paramVersion, ...row }) => {
      const own = answers.filter(({ withdrawnAt }) => withdrawnAt === null)
      const haveAnswered = new Set(own.map(({ pharmacyId }) => pharmacyId))
      // They will not answer any more, so nobody waits for them. The patient only sees a number.
      const silent = askedPharmacies.filter(
        (id) => !haveAnswered.has(id) && !known(pharmacies, id).isActive,
      )
      return {
        ...row,
        medicine: known(medicines, medicineId),
        asked: askedPharmacies.length,
        answered: own.length + silent.length,
        offers: own
          .map(({ pharmacyId, status, answeredAt }) => {
            const { isActive, ...pharmacy } = known(pharmacies, pharmacyId)
            // Nobody is sent to a pharmacy that does not take part any more (INV-21).
            return { isOffer: status === 'AVAILABLE' && isActive, pharmacy, answeredAt }
          })
          .filter(({ isOffer }) => isOffer)
          .slice(0, visible.now)
          .map(({ pharmacy, answeredAt }) => ({ pharmacy, answeredAt })),
        withdrawn: seenAndWithdrawn(
          answers.filter(({ status }) => status === 'AVAILABLE'),
          // If the limit has changed meanwhile, rather one too few than one that was never shown.
          Math.min(visible.now, known(visible.before, paramVersion)),
        ).map(({ pharmacyId, answeredAt, withdrawnAt }) => {
          const { id, number } = known(pharmacies, pharmacyId)
          return { pharmacy: { id, number }, answeredAt, withdrawnAt }
        }),
      }
    })
  }

  /** P-11 now, and in the versions that these requests began with. */
  async #visibleAnswers(rows: readonly PatientRow[]) {
    const versions = [...new Set(rows.map(({ paramVersion }) => paramVersion))]
    const [current, ...sets] = await Promise.all([
      this.parameters.current(),
      ...versions.map(async (version) => this.parameters.at(version)),
    ])
    return {
      now: current.visibleAnswers,
      before: new Map(sets.map(({ version, visibleAnswers }) => [version, visibleAnswers])),
    }
  }

  async listForPharmacy(pharmacyId: string): Promise<BoardEntry[]> {
    const rows = await this.requests.listForPharmacy(pharmacyId)
    const medicines = await this.catalogue.cards(rows.map(({ medicineId }) => medicineId))
    return rows.map(({ medicineId, ...row }) => ({
      ...row,
      medicine: known(medicines, medicineId),
    }))
  }
}
