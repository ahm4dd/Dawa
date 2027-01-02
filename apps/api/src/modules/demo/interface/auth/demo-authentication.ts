import { demoActor } from '@dawa/contracts'
import { AuthenticationProvider, AuthenticationRegistry } from '@nestjs/authentication'
import { Injectable } from '@nestjs/common'

import { DemoData } from '@/modules/demo/application/ports/demo-data.js'

import type { DemoRole } from '@/modules/demo/application/ports/demo-data.js'
import type { Actor } from '@/shared-kernel/actor.js'
import type { AuthenticationResult } from '@nestjs/authentication'
import type { ExecutionContext } from '@nestjs/common'

export const DEMO_HEADER = 'x-demo-as'

/** `patient:<id>`, `pharmacy:<number>` or `admin`. */
export function readDemoRole(value: unknown): DemoRole | undefined {
  const { success, data } = demoActor.safeParse(value)
  if (!success) return undefined
  const [kind, id = ''] = data.split(':')
  if (kind === 'patient') return { kind, id }
  return kind === 'pharmacy' ? { kind, number: Number(id) } : { kind: 'admin' }
}

/**
 * Believes what the page says about itself: one computer shows a patient and three pharmacies at
 * the same time. What each of them may do is checked as everywhere. Exists only with `DEMO=on`.
 */
@Injectable()
export class DemoAuthentication extends AuthenticationProvider<Actor, null> {
  constructor(
    registry: AuthenticationRegistry,
    private readonly data: DemoData,
  ) {
    super()
    // Before the sessions: a cookie that is left from real accounts must not decide anything here.
    registry.registerProvider(this, { order: -1 })
  }

  async authenticate(context: ExecutionContext): Promise<AuthenticationResult<Actor, null> | null> {
    const role = readDemoRole(this.header(context, DEMO_HEADER))
    const user = role && (await this.data.findPerson(role))
    return user ? { user, session: null } : null
  }
}
