import { invitationBody, joinBody } from '@dawa/contracts'
import { Public } from '@nestjs/authentication'
import { Controller, HttpCode, Post, Req } from '@nestjs/common'

import { JsonBody } from '@/app/http/input.js'
import { FewTries } from '@/app/limits/limits.module.js'
import { InvitationService } from '@/modules/identity/application/services/invitation.service.js'
import { SignIn } from '@/modules/identity/application/services/sign-in.js'
import { Addresses } from '@/modules/identity/interface/auth/addresses.js'
import { toOffer } from '@/modules/identity/interface/mappers/shapes.js'

import type {
  Done,
  InvitationBody,
  InvitationOffer,
  JoinBody,
  PasskeyOptions,
} from '@dawa/contracts'
import type { FastifyRequest } from 'fastify'

/** For people who have a code and no account. A POST, so that no code ends up in a log. */
@Controller('v1/join')
@Public()
@FewTries()
export class JoinController {
  constructor(
    private readonly invitations: InvitationService,
    private readonly signIn: SignIn,
    private readonly addresses: Addresses,
  ) {}

  @Post('look-up')
  @HttpCode(200)
  async lookUp(@JsonBody(invitationBody) { code }: InvitationBody): Promise<InvitationOffer> {
    return toOffer(await this.invitations.lookUp(code))
  }

  @Post('options')
  @HttpCode(200)
  async options(@JsonBody(invitationBody) { code }: InvitationBody): Promise<PasskeyOptions> {
    return { ...(await this.invitations.passkeyOptions(code)) }
  }

  @Post()
  @HttpCode(200)
  async join(
    @Req() request: FastifyRequest,
    @JsonBody(joinBody) { code, isAdult, accepted, passkey }: JoinBody,
  ): Promise<Done> {
    const { kind } = await this.invitations.lookUp(code)
    this.addresses.assertRight(request, kind)
    await this.signIn.byJoining(async () =>
      this.invitations.join(code, { isAdult, accepted }, passkey),
    )
    return { done: true }
  }
}
