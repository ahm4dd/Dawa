import { Global, Module } from '@nestjs/common'

import { IdentityModule, Workplaces } from '@/modules/identity/index.js'

import { HoursService } from './application/hours.service.js'
import { LicenceService } from './application/licence.service.js'
import { PharmacyService } from './application/pharmacy.service.js'
import { HoursRepository } from './application/ports/hours.repository.js'
import { LicenceRepository } from './application/ports/licence.repository.js'
import { PharmacyDirectory } from './application/ports/pharmacy-directory.js'
import { StaffRepository } from './application/ports/staff.repository.js'
import { StaffWorkplaces } from './application/staff-workplaces.js'
import { StaffService } from './application/staff.service.js'
import { DrizzleHoursRepository } from './infrastructure/repositories/drizzle-hours.repository.js'
import { DrizzleLicenceRepository } from './infrastructure/repositories/drizzle-licence.repository.js'
import { DrizzlePharmacyDirectory } from './infrastructure/repositories/drizzle-pharmacy-directory.js'
import { DrizzleStaffRepository } from './infrastructure/repositories/drizzle-staff.repository.js'
import { PharmacyController } from './interface/controllers/pharmacy.controller.js'
import { StaffController } from './interface/controllers/staff.controller.js'
import { LicenceClock } from './interface/jobs/licence-clock.js'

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
