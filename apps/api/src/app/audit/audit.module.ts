import { Global, Module } from '@nestjs/common'

import { ActingContext } from './acting.js'
import { AuditLog } from './audit-log.js'

@Global()
@Module({ providers: [ActingContext, AuditLog], exports: [ActingContext, AuditLog] })
export class AuditLogModule {}
