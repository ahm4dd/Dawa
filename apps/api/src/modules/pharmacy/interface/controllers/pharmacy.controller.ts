import { done, pauseBody, pharmacyList, pharmacyProfile } from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { ActingMember, Allow } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Settings } from '@/app/config/settings.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { PausePharmacyHandler } from '@/modules/pharmacy/application/commands/pause-pharmacy.handler.js'
import { ResumePharmacyHandler } from '@/modules/pharmacy/application/commands/resume-pharmacy.handler.js'
import { PharmacyViews } from '@/modules/pharmacy/application/queries/pharmacy-views.js'
import { toPharmacyDetails } from '@/modules/pharmacy/interface/mappers/pharmacy-details.js'

import type { Member } from '@/shared-kernel/actor.js'
import type { Done, PauseBody, PharmacyProfile, PharmacyRef } from '@dawa/contracts'

const REASON_NAMES = {
  LICENCE_EXPIRED: 'licence-ended',
  LICENCE_PROBLEM: 'licence-problem',
  OWNER_REQUEST: 'owner-request',
  SAFETY: 'safety',
  OTHER: 'other',
} as const

@Controller('v1/pharmacies')
export class PharmacyController {
  constructor(
    private readonly views: PharmacyViews,
    private readonly pausePharmacy: PausePharmacyHandler,
    private readonly resumePharmacy: ResumePharmacyHandler,
    private readonly settings: Settings,
  ) {}

  @Get()
  @Answers(pharmacyList)
  @Allow('pharmacies.list')
  async list(): Promise<PharmacyRef[]> {
    return this.views.list()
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
      reason: reason && REASON_NAMES[reason],
      licenceEndsOn,
      ringAgainMinutes,
      showsNumbers: this.settings.showsOwnNumbers,
    }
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
