import { Global, Module } from '@nestjs/common'

import { ActingAs } from '@/shared-kernel/acting-as.js'

import { ActingContext } from './acting.js'
import { AuditLog } from './audit-log.js'

@Global()
@Module({
  providers: [ActingContext, { provide: ActingAs, useExisting: ActingContext }, AuditLog],
  exports: [ActingContext, ActingAs, AuditLog],
})
export class AuditLogModule {}
