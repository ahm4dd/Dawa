import { pauseBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { ActingMember, Allow } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { IdParam, JsonBody } from '@/app/http/input.js'
import { PharmacyService } from '@/modules/pharmacy/application/pharmacy.service.js'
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
  constructor(private readonly pharmacies: PharmacyService) {}

  @Get()
  @Allow('pharmacies.list')
  async list(): Promise<PharmacyRef[]> {
    return this.pharmacies.list()
  }

  @Get(':pharmacyId/profile')
  @Allow('pharmacy.serve')
  async profile(@IdParam('pharmacyId') pharmacyId: string): Promise<PharmacyProfile> {
    const { card, pause, participation, reason, licenceEndsOn, ringAgainMinutes } =
      await this.pharmacies.profile(pharmacyId)
    return {
      ...toPharmacyDetails(card),
      pause: pause && { until: pause.until?.toISOString() ?? null },
      participation,
      reason: reason && REASON_NAMES[reason],
      licenceEndsOn,
      ringAgainMinutes,
    }
  }

  @Post(':pharmacyId/pause')
  @Allow('pharmacy.pause')
  @HttpCode(200)
  @Once()
  async pause(@ActingMember() member: Member, @JsonBody(pauseBody) body: PauseBody): Promise<Done> {
    await this.pharmacies.pause(member, body.minutes)
    return { done: true }
  }

  @Post(':pharmacyId/resume')
  @Allow('pharmacy.pause')
  @HttpCode(200)
  @Once()
  async resume(@ActingMember() member: Member): Promise<Done> {
    await this.pharmacies.resume(member)
    return { done: true }
  }
}
