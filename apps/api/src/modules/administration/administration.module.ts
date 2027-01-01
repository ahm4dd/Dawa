import { Global, Module } from '@nestjs/common'

import { IdentityModule } from '@/modules/identity/index.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import { ChangeParameterHandler } from './application/commands/change-parameter.handler.js'
import { ParameterRepository } from './application/ports/parameter.repository.js'
import { ParameterViews } from './application/queries/parameter-views.js'
import { ParameterService } from './application/services/parameter.service.js'
import { DrizzleParameters } from './infrastructure/repositories/drizzle-parameters.js'
import { ParameterController } from './interface/controllers/parameter.controller.js'

/** What administrators decide for everyone. Global, because every module may need `Parameters`. */
@Global()
@Module({
  imports: [IdentityModule],
  controllers: [ParameterController],
  providers: [
    ChangeParameterHandler,
    ParameterViews,
    ParameterService,
    { provide: ParameterRepository, useClass: DrizzleParameters },
    { provide: Parameters, useExisting: ParameterRepository },
  ],
  exports: [ParameterService, Parameters],
})
export class AdministrationModule {}
