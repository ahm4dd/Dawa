import { Global, Module } from '@nestjs/common'

import { IdentityModule, Workplaces } from '@/modules/identity/index.js'

import { HoursRepository } from './application/hours.repository.js'
import { HoursService } from './application/hours.service.js'
import { LicenceClock } from './application/licence-clock.js'
import { LicenceRepository } from './application/licence.repository.js'
import { LicenceService } from './application/licence.service.js'
import { PharmacyDirectory } from './application/pharmacy-directory.js'
import { PharmacyService } from './application/pharmacy.service.js'
import { StaffWorkplaces } from './application/staff-workplaces.js'
import { StaffRepository } from './application/staff.repository.js'
import { StaffService } from './application/staff.service.js'
import { DrizzleHoursRepository } from './infrastructure/drizzle-hours.repository.js'
import { DrizzleLicenceRepository } from './infrastructure/drizzle-licence.repository.js'
import { DrizzlePharmacyDirectory } from './infrastructure/drizzle-pharmacy-directory.js'
import { DrizzleStaffRepository } from './infrastructure/drizzle-staff.repository.js'
import { PharmacyController } from './interface/pharmacy.controller.js'
import { StaffController } from './interface/staff.controller.js'

/**
 * Pharmacies and who works there. Global only because the identity module needs `Workplaces` and
 * must not import this module: the dependency goes the other way (SAD §7.2).
 */
@Global()
@Module({
  imports: [IdentityModule],
  controllers: [PharmacyController, StaffController],
  providers: [
    HoursService,
    LicenceClock,
    LicenceService,
    PharmacyService,
    StaffService,
    { provide: HoursRepository, useClass: DrizzleHoursRepository },
    { provide: LicenceRepository, useClass: DrizzleLicenceRepository },
    { provide: PharmacyDirectory, useClass: DrizzlePharmacyDirectory },
    { provide: StaffRepository, useClass: DrizzleStaffRepository },
    { provide: Workplaces, useClass: StaffWorkplaces },
  ],
  exports: [PharmacyDirectory, Workplaces],
})
export class PharmacyModule {}
