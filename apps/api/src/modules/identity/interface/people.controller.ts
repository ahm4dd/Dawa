import { invitePersonBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { IdParam, JsonBody } from '@/app/http/input.js'
import { InvitationService } from '@/modules/identity/application/invitation.service.js'
import { PeopleService } from '@/modules/identity/application/people.service.js'
import { Addresses } from '@/modules/identity/interface/addresses.js'
import { STORED_ROLE, toOpenInvitation } from '@/modules/identity/interface/shapes.js'

import type { IssuedCode } from '@/modules/identity/application/invitation.service.js'
import type { Actor } from '@/shared-kernel/actor.js'
import type {
  Administrator,
  Done,
  InvitePersonBody,
  IssuedInvitation,
  OpenInvitation,
} from '@dawa/contracts'

export const toIssued = (addresses: Addresses, issued: IssuedCode): IssuedInvitation => ({
  id: issued.id,
  code: issued.code,
  link: addresses.joinLink(issued.kind, issued.code),
  expiresAt: issued.expiresAt.toISOString(),
})

/** For administrators: who may join at all. */
@Controller('v1')
@Allow('people.invite')
export class PeopleController {
  constructor(
    private readonly people: PeopleService,
    private readonly invitations: InvitationService,
    private readonly addresses: Addresses,
  ) {}

  @Get('invitations')
  async open(): Promise<OpenInvitation[]> {
    return (await this.people.openInvitations()).map((each) => toOpenInvitation(each))
  }

  @Post('invitations')
  @RecentlyConfirmed()
  async invite(
    @Me() actor: Actor,
    @JsonBody(invitePersonBody) body: InvitePersonBody,
  ): Promise<IssuedInvitation> {
    const invitee = body.kind === 'staff' ? { ...body, role: STORED_ROLE[body.role] } : body
    return toIssued(this.addresses, await this.invitations.invite(actor, invitee))
  }

  @Post('invitations/:invitationId/withdraw')
  @HttpCode(200)
  async withdraw(@IdParam('invitationId') invitationId: string): Promise<Done> {
    await this.people.withdraw(invitationId)
    return { done: true }
  }

  @Get('administrators')
  async administrators(): Promise<Administrator[]> {
    return this.people.administrators()
  }

  @Post('administrators/:accountId/new-device')
  @RecentlyConfirmed()
  async newDevice(
    @Me() actor: Actor,
    @IdParam('accountId') accountId: string,
  ): Promise<IssuedInvitation> {
    return toIssued(this.addresses, await this.people.replaceAdministratorDevice(actor, accountId))
  }
}
