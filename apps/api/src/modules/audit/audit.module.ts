import { Module } from '@nestjs/common'

import { IdentityModule } from '@/modules/identity/index.js'

import { AuditTrail } from './application/ports/audit-trail.js'
import { AuditService } from './application/services/audit.service.js'
import { DrizzleAuditTrail } from './infrastructure/repositories/drizzle-audit-trail.js'

/** Reads the audit record. The database writes it (ADR-0016). */
@Module({
  imports: [IdentityModule],
  providers: [AuditService, { provide: AuditTrail, useClass: DrizzleAuditTrail }],
  exports: [AuditService],
})
export class AuditModule {}
