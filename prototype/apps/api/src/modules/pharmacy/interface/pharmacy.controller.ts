import { Controller, Get } from '@nestjs/common'

import { PharmacyDirectory } from '@/modules/pharmacy/application/pharmacy-directory.js'

import type { PharmacyRef } from '@dawa/contracts'

@Controller('v1/pharmacies')
export class PharmacyController {
  constructor(private readonly directory: PharmacyDirectory) {}

  @Get()
  async list(): Promise<PharmacyRef[]> {
    return this.directory.list()
  }
}
