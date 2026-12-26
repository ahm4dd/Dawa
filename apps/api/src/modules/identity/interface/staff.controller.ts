import { changeRoleBody, inviteStaffBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { IdParam, JsonBody } from '@/app/http/input.js'
import { InvitationService } from '@/modules/identity/application/invitation.service.js'
import { PeopleService } from '@/modules/identity/application/people.service.js'
import { Addresses } from '@/modules/identity/interface/addresses.js'
import { toIssued } from '@/modules/identity/interface/people.controller.js'
import {
  STORED_ROLE,
  toOpenInvitation,
  toStaffMember,
} from '@/modules/identity/interface/shapes.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type {
  ChangeRoleBody,
  Done,
  InviteStaffBody,
  IssuedInvitation,
  StaffList,
} from '@dawa/contracts'

/** For the owner of the pharmacy, and for administrators. */
@Controller('v1/pharmacies/:pharmacyId/staff')
@Allow('staff.manage')
export class StaffController {
  constructor(
    private readonly people: PeopleService,
    private readonly invitations: InvitationService,
    private readonly addresses: Addresses,
  ) {}

  @Get()
  async list(@IdParam('pharmacyId') pharmacyId: string): Promise<StaffList> {
    const { members, invitations } = await this.people.staff(pharmacyId)
    return {
      members: members.map((each) => toStaffMember(each)),
      invitations: invitations.map((each) => toOpenInvitation(each)),
    }
  }

  @Post('invitations')
  @RecentlyConfirmed()
  async invite(
    @Me() actor: Actor,
    @IdParam('pharmacyId') pharmacyId: string,
    @JsonBody(inviteStaffBody) { name, role }: InviteStaffBody,
  ): Promise<IssuedInvitation> {
    const invitee = { kind: 'staff', name, role: STORED_ROLE[role], pharmacyId } as const
    return toIssued(this.addresses, await this.invitations.invite(actor, invitee))
  }

  @Post('invitations/:invitationId/withdraw')
  @HttpCode(200)
  async withdraw(
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('invitationId') invitationId: string,
  ): Promise<Done> {
    await this.people.withdraw(invitationId, pharmacyId)
    return { done: true }
  }

  @Post(':accountId/role')
  @RecentlyConfirmed()
  @HttpCode(200)
  async changeRole(
    @Me() actor: Actor,
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('accountId') accountId: string,
    @JsonBody(changeRoleBody) { role }: ChangeRoleBody,
  ): Promise<Done> {
    await this.people.changeRole(actor, pharmacyId, accountId, STORED_ROLE[role])
    return { done: true }
  }

  @Post(':accountId/remove')
  @RecentlyConfirmed()
  @HttpCode(200)
  async remove(
    @Me() actor: Actor,
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('accountId') accountId: string,
  ): Promise<Done> {
    await this.people.remove(actor, pharmacyId, accountId)
    return { done: true }
  }

  @Post(':accountId/new-device')
  @RecentlyConfirmed()
  async newDevice(
    @Me() actor: Actor,
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('accountId') accountId: string,
  ): Promise<IssuedInvitation> {
    return toIssued(this.addresses, await this.people.replaceDevice(actor, pharmacyId, accountId))
  }
}
