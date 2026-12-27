import { Global, Module } from '@nestjs/common'

import { IdentityModule } from '@/modules/identity/index.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import { ParameterRepository } from './application/ports/parameter.repository.js'
import { ParameterService } from './application/services/parameter.service.js'
import { DrizzleParameters } from './infrastructure/repositories/drizzle-parameters.js'

/** What administrators decide for everyone. Global, because every module may need `Parameters`. */
@Global()
@Module({
  imports: [IdentityModule],
  providers: [
    ParameterService,
    { provide: ParameterRepository, useClass: DrizzleParameters },
    { provide: Parameters, useExisting: ParameterRepository },
  ],
  exports: [ParameterService, Parameters],
})
export class AdministrationModule {}
