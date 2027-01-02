import { Global, Module } from '@nestjs/common'

import { IdentityModule, Workplaces } from '@/modules/identity/index.js'

import { ChangeDetailsHandler } from './application/commands/change-details.handler.js'
import { ChangeHoursHandler } from './application/commands/change-hours.handler.js'
import { ChangeOwnHoursHandler } from './application/commands/change-own-hours.handler.js'
import { DecideAsAdministratorHandler } from './application/commands/decide-as-administrator.handler.js'
import { DecideOnPharmacyHandler } from './application/commands/decide-on-pharmacy.handler.js'
import { DecisionStep } from './application/commands/decision-step.js'
import { HoursStep } from './application/commands/hours-step.js'
import { PausePharmacyHandler } from './application/commands/pause-pharmacy.handler.js'
import { RegisterAsAdministratorHandler } from './application/commands/register-as-administrator.handler.js'
import { RegisterPharmacyHandler } from './application/commands/register-pharmacy.handler.js'
import { RegistrationStep } from './application/commands/registration-step.js'
import { ResumePharmacyHandler } from './application/commands/resume-pharmacy.handler.js'
import { SuspendExpiredHandler } from './application/commands/suspend-expired.handler.js'
import { PharmacyAlerts } from './application/facades/pharmacy-alerts.js'
import { StaffWorkplaces } from './application/facades/staff-workplaces.js'
import { HoursRepository } from './application/ports/hours.repository.js'
import { PharmacyDirectory } from './application/ports/pharmacy-directory.js'
import { PharmacyReader } from './application/ports/pharmacy-reader.js'
import { PharmacyRepository } from './application/ports/pharmacy.repository.js'
import { StaffRepository } from './application/ports/staff.repository.js'
import { HoursViews } from './application/queries/hours-views.js'
import { PharmacyViews } from './application/queries/pharmacy-views.js'
import { StaffService } from './application/services/staff.service.js'
import { DrizzleHoursRepository } from './infrastructure/repositories/drizzle-hours.repository.js'
import { DrizzlePharmacyDirectory } from './infrastructure/repositories/drizzle-pharmacy-directory.js'
import { DrizzlePharmacyReader } from './infrastructure/repositories/drizzle-pharmacy-reader.js'
import { DrizzlePharmacyRepository } from './infrastructure/repositories/drizzle-pharmacy.repository.js'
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
    RegisterAsAdministratorHandler,
    RegisterPharmacyHandler,
    RegistrationStep,
    DecideAsAdministratorHandler,
    DecideOnPharmacyHandler,
    DecisionStep,
    SuspendExpiredHandler,
    ChangeDetailsHandler,
    ChangeHoursHandler,
    ChangeOwnHoursHandler,
    HoursStep,
    PausePharmacyHandler,
    ResumePharmacyHandler,
    HoursViews,
    PharmacyViews,
    PharmacyAlerts,
    LicenceClock,
    StaffService,
    { provide: HoursRepository, useClass: DrizzleHoursRepository },
    { provide: PharmacyDirectory, useClass: DrizzlePharmacyDirectory },
    { provide: PharmacyReader, useClass: DrizzlePharmacyReader },
    { provide: PharmacyRepository, useClass: DrizzlePharmacyRepository },
    { provide: StaffRepository, useClass: DrizzleStaffRepository },
    { provide: Workplaces, useClass: StaffWorkplaces },
  ],
  exports: [PharmacyDirectory, PharmacyAlerts, Workplaces],
})
export class PharmacyModule {}
