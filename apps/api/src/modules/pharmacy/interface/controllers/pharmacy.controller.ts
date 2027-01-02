import {
  changedDetails,
  changedHours,
  created,
  done,
  newPharmacy,
  pauseBody,
  pharmacyDecisionBody,
  pharmacyHours,
  pharmacyProfile,
  pharmacyRegistration,
  registeredPharmacyList,
} from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { ActingMember, Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Settings } from '@/app/config/settings.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { ChangeDetailsHandler } from '@/modules/pharmacy/application/commands/change-details.handler.js'
import { ChangeOwnHoursHandler } from '@/modules/pharmacy/application/commands/change-own-hours.handler.js'
import { DecideAsAdministratorHandler } from '@/modules/pharmacy/application/commands/decide-as-administrator.handler.js'
import { PausePharmacyHandler } from '@/modules/pharmacy/application/commands/pause-pharmacy.handler.js'
import { RegisterAsAdministratorHandler } from '@/modules/pharmacy/application/commands/register-as-administrator.handler.js'
import { ResumePharmacyHandler } from '@/modules/pharmacy/application/commands/resume-pharmacy.handler.js'
import { HoursViews } from '@/modules/pharmacy/application/queries/hours-views.js'
import { PharmacyViews } from '@/modules/pharmacy/application/queries/pharmacy-views.js'
import { toPharmacyDetails } from '@/modules/pharmacy/interface/mappers/pharmacy-details.js'
import { toPharmacyHours } from '@/modules/pharmacy/interface/mappers/pharmacy-hours.js'
import {
  toAskedDecision,
  toNewPharmacy,
  toReason,
  toRegistration,
} from '@/modules/pharmacy/interface/mappers/pharmacy-registration.js'

import type { Actor, Member } from '@/shared-kernel/actor.js'
import type {
  ChangedDetails,
  ChangedHours,
  Created,
  NewPharmacy,
  PharmacyDecisionBody,
  Done,
  PauseBody,
  PharmacyHours,
  PharmacyProfile,
  PharmacyRegistration,
  RegisteredPharmacy,
} from '@dawa/contracts'

@Controller('v1/pharmacies')
export class PharmacyController {
  constructor(
    private readonly views: PharmacyViews,
    private readonly registerNew: RegisterAsAdministratorHandler,
    private readonly decideOn: DecideAsAdministratorHandler,
    private readonly changeDetails: ChangeDetailsHandler,
    private readonly hoursViews: HoursViews,
    private readonly changeHours: ChangeOwnHoursHandler,
    private readonly pausePharmacy: PausePharmacyHandler,
    private readonly resumePharmacy: ResumePharmacyHandler,
    private readonly settings: Settings,
  ) {}

  @Get()
  @Answers(registeredPharmacyList)
  @Allow('pharmacies.list')
  async list(): Promise<RegisteredPharmacy[]> {
    return this.views.list()
  }

  @Post()
  @Answers(created)
  @Allow('pharmacies.decide')
  @Once()
  @RecentlyConfirmed()
  async register(
    @Me() actor: Actor,
    @Body({ schema: newPharmacy }) body: NewPharmacy,
  ): Promise<Created> {
    return { id: await this.registerNew.execute(actor.accountId, toNewPharmacy(body)) }
  }

  @Get(':pharmacyId/registration')
  @Answers(pharmacyRegistration)
  @Allow('pharmacies.list')
  async registration(
    @Me() actor: Actor,
    @Param('pharmacyId', ID) pharmacyId: string,
  ): Promise<PharmacyRegistration> {
    return toRegistration(await this.views.registration(pharmacyId, actor.accountId))
  }

  @Post(':pharmacyId/decision')
  @Answers(done)
  @Allow('pharmacies.decide')
  @HttpCode(200)
  @Once()
  @RecentlyConfirmed()
  async decide(
    @Me() actor: Actor,
    @Param('pharmacyId', ID) pharmacyId: string,
    @Body({ schema: pharmacyDecisionBody }) { decision, version }: PharmacyDecisionBody,
  ): Promise<Done> {
    const asked = toAskedDecision(decision)
    await this.decideOn.execute(actor.accountId, pharmacyId, asked, version)
    return { done: true }
  }

  @Get(':pharmacyId/profile')
  @Answers(pharmacyProfile)
  @Allow('pharmacy.serve')
  async profile(@Param('pharmacyId', ID) pharmacyId: string): Promise<PharmacyProfile> {
    const { card, pause, participation, reason, licenceEndsOn, ringAgainMinutes } =
      await this.views.profile(pharmacyId)
    return {
      ...toPharmacyDetails(card),
      pause: pause && { until: pause.until?.toISOString() ?? null },
      participation,
      reason: toReason(reason),
      licenceEndsOn,
      ringAgainMinutes,
      showsNumbers: this.settings.showsOwnNumbers,
    }
  }

  @Post(':pharmacyId/details')
  @Answers(done)
  @Allow('pharmacy.edit')
  @HttpCode(200)
  @Once()
  async details(
    @Param('pharmacyId', ID) pharmacyId: string,
    @Body({ schema: changedDetails }) { address, ...details }: ChangedDetails,
  ): Promise<Done> {
    await this.changeDetails.execute(pharmacyId, {
      ...details,
      addressCkb: address.ckb,
      addressAr: address.ar,
      addressEn: address.en,
    })
    return { done: true }
  }

  @Get(':pharmacyId/hours')
  @Answers(pharmacyHours)
  @Allow('pharmacy.edit')
  async hours(@Param('pharmacyId', ID) pharmacyId: string): Promise<PharmacyHours> {
    return toPharmacyHours(await this.hoursViews.own(pharmacyId))
  }

  @Post(':pharmacyId/hours')
  @Answers(done)
  @Allow('pharmacy.edit')
  @HttpCode(200)
  @Once()
  async setHours(
    @ActingMember() member: Member,
    @Body({ schema: changedHours }) change: ChangedHours,
  ): Promise<Done> {
    await this.changeHours.execute(member, change)
    return { done: true }
  }

  @Post(':pharmacyId/pause')
  @Answers(done)
  @Allow('pharmacy.pause')
  @HttpCode(200)
  @Once()
  async pause(
    @ActingMember() member: Member,
    @Body({ schema: pauseBody }) body: PauseBody,
  ): Promise<Done> {
    await this.pausePharmacy.execute(member, body.minutes)
    return { done: true }
  }

  @Post(':pharmacyId/resume')
  @Answers(done)
  @Allow('pharmacy.pause')
  @HttpCode(200)
  @Once()
  async resume(@ActingMember() member: Member): Promise<Done> {
    await this.resumePharmacy.execute(member)
    return { done: true }
  }
}
