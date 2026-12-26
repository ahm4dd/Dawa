import { Can } from '@nestjs/authorization'
import { applyDecorators, createParamDecorator, SetMetadata, UseGuards } from '@nestjs/common'

import { DomainError } from '@/shared-kernel/domain-error.js'

import { AccessPolicy } from './access.policy.js'
import { RecentlyConfirmedGuard } from './recently-confirmed.guard.js'

import type { Actor, Member } from '@/shared-kernel/actor.js'
import type { Capability } from '@dawa/contracts'
import type { ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

type Asked = FastifyRequest<{ Params: Record<string, string | undefined> }> & {
  user?: Actor | null
}
const asked = (context: ExecutionContext): Asked => context.switchToHttp().getRequest<Asked>()

export const CAPABILITY = 'dawa:capability'

/**
 * Names what a route does, and with that who may use it. A route without this answers nobody.
 * If the address has a `:pharmacyId`, the person must work at that pharmacy.
 */
export const Allow = (capability: Capability): MethodDecorator & ClassDecorator =>
  applyDecorators(
    SetMetadata(CAPABILITY, capability),
    Can(
      AccessPolicy,
      'may',
      (context) => [capability, asked(context).params['pharmacyId']] as const,
    ),
  )

/** Asks for the passkey again if the last time is too long ago (NFR-SEC-13). */
export const RecentlyConfirmed = (): MethodDecorator & ClassDecorator =>
  UseGuards(RecentlyConfirmedGuard)

/** The person who asks. Only for routes that need a sign-in. */
export const Me = createParamDecorator((_: unknown, context: ExecutionContext): Actor => {
  const { user } = asked(context)
  if (!user) throw new DomainError('signed-out', 'Nobody is signed in')
  return user
})

/** The account ID of the person, for routes that only patients may use. */
export const PatientId = createParamDecorator((_: unknown, context: ExecutionContext): string => {
  const { user } = asked(context)
  if (user?.kind !== 'patient') throw new DomainError('forbidden', 'Only for patients')
  return user.accountId
})

/** The person, acting for the pharmacy in the address. */
export const ActingMember = createParamDecorator(
  (_: unknown, context: ExecutionContext): Member => {
    const { user, params } = asked(context)
    const pharmacyId = params['pharmacyId']
    if (!user?.memberships.some((membership) => membership.pharmacyId === pharmacyId)) {
      throw new DomainError('forbidden', 'Only for the staff of this pharmacy')
    }
    return { accountId: user.accountId, pharmacyId: pharmacyId as string }
  },
)
