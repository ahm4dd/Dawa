import { Policy } from '@nestjs/authorization'

import { isAllowed } from './permissions.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { Capability } from '@dawa/contracts'

/** The one policy of the application: it asks the permission matrix. */
@Policy()
export class AccessPolicy {
  may(actor: Actor | null, capability: Capability, pharmacyId: string | undefined): boolean {
    return actor !== null && isAllowed(actor, capability, pharmacyId)
  }
}
