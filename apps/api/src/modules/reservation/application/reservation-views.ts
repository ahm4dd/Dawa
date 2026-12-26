import { Injectable } from '@nestjs/common'

import { CatalogueService } from '@/modules/catalogue/index.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { ReservationRepository } from '@/modules/reservation/application/reservation.repository.js'
import { known } from '@/shared-kernel/known.js'

import type { MedicineCard } from '@/modules/catalogue/index.js'
import type { KnownPharmacy, OpenCard } from '@/modules/pharmacy/index.js'
import type {
  ActiveRow,
  OverRow,
  PatientEndedRow,
  PatientRow,
} from '@/modules/reservation/application/reservation.repository.js'

type WithMedicine<Row> = Omit<Row, 'medicineId'> & { readonly medicine: MedicineCard }

export type PharmacyReservationView = WithMedicine<ActiveRow>
export type PharmacyEndedView = WithMedicine<OverRow>
export interface PatientReservationView extends Omit<PatientRow, 'pharmacyId'> {
  readonly pharmacy: OpenCard
}
export interface PatientEndedView extends Omit<PatientEndedRow, 'pharmacyId'> {
  readonly pharmacy: KnownPharmacy
}

/** What people see of reservations. Names and addresses come from the modules that own them. */
@Injectable()
export class ReservationViews {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly catalogue: CatalogueService,
    private readonly directory: PharmacyDirectory,
  ) {}

  async listForPatient(patientId: string): Promise<PatientReservationView[]> {
    const rows = await this.reservations.listForPatient(patientId)
    const pharmacies = await this.directory.cards(rows.map(({ pharmacyId }) => pharmacyId))
    return rows.map(({ pharmacyId, ...row }) => ({
      ...row,
      pharmacy: known(pharmacies, pharmacyId),
    }))
  }

  async listEndedForPatient(patientId: string): Promise<PatientEndedView[]> {
    const rows = await this.reservations.listEndedForPatient(patientId)
    const pharmacies = await this.directory.cards(rows.map(({ pharmacyId }) => pharmacyId))
    return rows.map(({ pharmacyId, ...row }) => {
      const { id, number } = known(pharmacies, pharmacyId)
      return { ...row, pharmacy: { id, number } }
    })
  }

  async listForPharmacy(pharmacyId: string): Promise<PharmacyReservationView[]> {
    return this.withMedicines(await this.reservations.listActiveForPharmacy(pharmacyId))
  }

  async listEndedForPharmacy(pharmacyId: string): Promise<PharmacyEndedView[]> {
    return this.withMedicines(await this.reservations.listEndedForPharmacy(pharmacyId))
  }

  async withMedicines<Row extends { readonly medicineId: string }>(
    rows: readonly Row[],
  ): Promise<WithMedicine<Row>[]> {
    const medicines = await this.catalogue.cards(rows.map(({ medicineId }) => medicineId))
    return rows.map(({ medicineId, ...row }) => ({
      ...row,
      medicine: known(medicines, medicineId),
    }))
  }
}
