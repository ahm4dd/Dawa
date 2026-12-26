import { pauseBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { IdParam, JsonBody } from '@/app/http/input.js'
import { PharmacyService } from '@/modules/pharmacy/application/pharmacy.service.js'

import { toPharmacyDetails } from './pharmacy-details.js'

import type { Done, PauseBody, PharmacyProfile, PharmacyRef } from '@dawa/contracts'

@Controller('v1/pharmacies')
export class PharmacyController {
  constructor(private readonly pharmacies: PharmacyService) {}

  @Get()
  async list(): Promise<PharmacyRef[]> {
    return this.pharmacies.list()
  }

  @Get(':pharmacyId/profile')
  async profile(@IdParam('pharmacyId') pharmacyId: string): Promise<PharmacyProfile> {
    const { card, pause } = await this.pharmacies.profile(pharmacyId)
    return {
      ...toPharmacyDetails(card),
      pause: pause && { until: pause.until?.toISOString() ?? null },
    }
  }

  @Post(':pharmacyId/pause')
  @HttpCode(200)
  async pause(
    @IdParam('pharmacyId') pharmacyId: string,
    @JsonBody(pauseBody) body: PauseBody,
  ): Promise<Done> {
    await this.pharmacies.pause(pharmacyId, body.minutes)
    return { done: true }
  }

  @Post(':pharmacyId/resume')
  @HttpCode(200)
  async resume(@IdParam('pharmacyId') pharmacyId: string): Promise<Done> {
    await this.pharmacies.resume(pharmacyId)
    return { done: true }
  }
}
