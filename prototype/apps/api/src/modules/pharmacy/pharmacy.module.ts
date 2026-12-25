import { Module } from '@nestjs/common'

import { PharmacyDirectory } from './application/pharmacy-directory.js'
import { DrizzlePharmacyDirectory } from './infrastructure/drizzle-pharmacy-directory.js'
import { PharmacyController } from './interface/pharmacy.controller.js'

@Module({
  controllers: [PharmacyController],
  providers: [{ provide: PharmacyDirectory, useClass: DrizzlePharmacyDirectory }],
  exports: [PharmacyDirectory],
})
export class PharmacyModule {}
