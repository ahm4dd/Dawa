import { Injectable } from '@nestjs/common'

import { CatalogueService, isRecalled } from '@/modules/catalogue/index.js'
import { RequestReservations } from '@/modules/discovery/index.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { ReservationReader } from '@/modules/reservation/application/ports/reservation-reader.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { known } from '@/shared-kernel/known.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { MedicineCard } from '@/modules/catalogue/index.js'
import type { NamedPharmacy, OpenCard } from '@/modules/pharmacy/index.js'
import type {
  ActiveRow,
  HeldMedicine,
  OverdueRow,
  OverRow,
  PatientEndedRow,
  PatientRow,
} from '@/modules/reservation/application/ports/reservation-reader.js'

type WithMedicines<Row> = Omit<Row, 'medicines'> & {
  readonly medicines: readonly (Omit<HeldMedicine, 'medicineId'> & {
    readonly medicine: MedicineCard
  })[]
}

export type PharmacyReservationView = WithMedicines<ActiveRow>
export type PharmacyEndedView = WithMedicines<OverRow>
export interface PatientReservationView extends WithMedicines<Omit<PatientRow, 'pharmacyId'>> {
  readonly pharmacy: OpenCard
}
/** One that does not take part must not look open (INV-21). */
export type VisitedPharmacy = OpenCard & { readonly isActive: boolean }
export interface PatientEndedView extends Omit<PatientEndedRow, 'pharmacyId'> {
  readonly pharmacy: NamedPharmacy
}

/** What a patient has collected, and nobody should use any more. */
export interface CollectedRecallView {
  readonly requestId: string
  readonly medicine: MedicineCard
  readonly pharmacy: NamedPharmacy
  readonly collectedAt: Date
}

/** For a pharmacy: by name. The order of the patient does not matter there. */
const onShelf = <Row extends Pick<PharmacyReservationView, 'medicines'>>(
  rows: readonly Row[],
): Row[] =>
  rows.map((row) => ({
    ...row,
    medicines: row.medicines.toSorted((one, two) =>
      one.medicine.name.localeCompare(two.medicine.name, 'en'),
    ),
  }))

/** What people see of reservations. Names and addresses come from the modules that own them. */
@Injectable()
export class ReservationViews {
  constructor(
    private readonly reservations: ReservationReader,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
    private readonly requests: RequestReservations,
    private readonly parameters: Parameters,
  ) {}

  /** Of the requests that the patient sees, or of the next older ones after `before`. */
  async listForPatient(patientId: string, before?: string): Promise<PatientReservationView[]> {
    const rows = await this.reservations.listForPatient(
      await this.requests.shownTo(patientId, before),
    )
    const pharmacies = await this.directory.cards(rows.map(({ pharmacyId }) => pharmacyId))
    return (await this.#withMedicines(rows)).map(({ pharmacyId, ...row }) => ({
      ...row,
      pharmacy: known(pharmacies, pharmacyId),
    }))
  }

  async listEndedForPatient(patientId: string, before?: string): Promise<PatientEndedView[]> {
    const rows = await this.reservations.listEndedForPatient(
      await this.requests.shownTo(patientId, before),
    )
    const pharmacies = await this.directory.cards(rows.map(({ pharmacyId }) => pharmacyId))
    return rows.map(({ pharmacyId, ...row }) => {
      const { id, number, name } = known(pharmacies, pharmacyId)
      return { ...row, pharmacy: { id, number, name } }
    })
  }

  /**
   * Where the patient has reserved, the latest one first (FR-ACC-020). Only by the patient's own
   * reservations: nobody can ask for a pharmacy by its number (INV-11).
   */
  async listPharmacies(patientId: string): Promise<VisitedPharmacy[]> {
    const { historyDays } = await this.parameters.current()
    const ids = await this.reservations.pharmaciesOf(patientId, historyDays)
    const cards = await this.directory.cards(ids)
    return ids.map((id) => known(cards, id))
  }

  /**
   * What the patient has collected in the last `P-18a` days, if all packs of it are recalled now
   * (FR-ADM-044). Also of requests so old that the first page does not show them.
   */
  async listCollectedRecalls(patientId: string): Promise<CollectedRecallView[]> {
    const { historyDays } = await this.parameters.current()
    const rows = await this.reservations.listCollected(patientId, historyDays)
    const cards = await this.catalogue.cards(rows.map(({ medicineId }) => medicineId))
    const recalled = rows.filter(({ medicineId }) => isRecalled(known(cards, medicineId)))
    const pharmacies = await this.directory.cards(recalled.map(({ pharmacyId }) => pharmacyId))
    return recalled.map(({ medicineId, pharmacyId, ...row }) => {
      const { id, number, name } = known(pharmacies, pharmacyId)
      return { ...row, medicine: known(cards, medicineId), pharmacy: { id, number, name } }
    })
  }

  async listForPharmacy(pharmacyId: string): Promise<PharmacyReservationView[]> {
    return onShelf(
      await this.#withMedicines(await this.reservations.listActiveForPharmacy(pharmacyId)),
    )
  }

  async listEndedForPharmacy(pharmacyId: string): Promise<PharmacyEndedView[]> {
    return onShelf(
      await this.#withMedicines(await this.reservations.listEndedForPharmacy(pharmacyId)),
    )
  }

  /** For the clock: whose time is over. */
  async listOverdue(): Promise<OverdueRow[]> {
    return this.reservations.listOverdue()
  }

  /** Finds the reservation that belongs to a code. The same answer for every kind of wrong code. */
  async findByCode(pharmacyId: string, code: string): Promise<PharmacyReservationView> {
    const found = await this.reservations.findByCode(pharmacyId, code)
    const [view] = found ? onShelf(await this.#withMedicines([found])) : []
    if (!view) throw new DomainError('code-unknown', 'No confirmed reservation has this code here')
    return view
  }

  async #withMedicines<Row extends { readonly medicines: readonly HeldMedicine[] }>(
    rows: readonly Row[],
  ): Promise<WithMedicines<Row>[]> {
    const cards = await this.catalogue.cards(
      rows.flatMap(({ medicines }) => medicines.map(({ medicineId }) => medicineId)),
    )
    return rows.map((row) => ({
      ...row,
      medicines: row.medicines.map(({ medicineId, ...held }) => ({
        ...held,
        medicine: known(cards, medicineId),
      })),
    }))
  }
}
