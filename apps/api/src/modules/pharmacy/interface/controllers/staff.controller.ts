import { changeRoleBody, inviteStaffBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { IdParam, JsonBody } from '@/app/http/input.js'
import {
  Addresses,
  InvitationService,
  SHOWN_ROLE,
  STORED_ROLE,
  toIssued,
  toOpenInvitation,
} from '@/modules/identity/index.js'
import { StaffService } from '@/modules/pharmacy/application/services/staff.service.js'

import type { NamedMember } from '@/modules/pharmacy/application/services/staff.service.js'
import type { Actor } from '@/shared-kernel/actor.js'
import type {
  ChangeRoleBody,
  Done,
  InviteStaffBody,
  IssuedInvitation,
  StaffList,
  StaffMember,
} from '@dawa/contracts'

const toStaffMember = (member: NamedMember): StaffMember => ({
  accountId: member.accountId,
  name: member.name,
  role: SHOWN_ROLE[member.role],
  joinedAt: member.joinedAt.toISOString(),
})

/** For the owner of the pharmacy, and for administrators. */
@Controller('v1/pharmacies/:pharmacyId/staff')
@Allow('staff.manage')
export class StaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly invitations: InvitationService,
    private readonly addresses: Addresses,
  ) {}

  @Get()
  async list(@IdParam('pharmacyId') pharmacyId: string): Promise<StaffList> {
    const { members, invitations } = await this.staff.list(pharmacyId)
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
    await this.invitations.withdraw(invitationId, pharmacyId)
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
    await this.staff.changeRole(actor, pharmacyId, accountId, STORED_ROLE[role])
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
    await this.staff.remove(actor, pharmacyId, accountId)
    return { done: true }
  }

  @Post(':accountId/new-device')
  @RecentlyConfirmed()
  async newDevice(
    @Me() actor: Actor,
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('accountId') accountId: string,
  ): Promise<IssuedInvitation> {
    return toIssued(this.addresses, await this.staff.replaceDevice(actor, pharmacyId, accountId))
  }
}
