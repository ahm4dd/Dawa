import { usedPasskey } from '@dawa/contracts'
import { Authenticate, CurrentSession, CurrentUser, Public } from '@nestjs/authentication'
import { Can } from '@nestjs/authorization'
import { Controller, Get, HttpCode, Post, Req } from '@nestjs/common'

import { Allow, Me } from '@/app/access/allow.js'
import { Settings } from '@/app/config/settings.js'
import { JsonBody } from '@/app/http/input.js'
import { FewTries } from '@/app/limits/limits.module.js'
import { SignIn } from '@/modules/identity/application/sign-in.js'
import { Addresses } from '@/modules/identity/interface/addresses.js'
import { toPerson } from '@/modules/identity/interface/shapes.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { Done, PasskeyOptions, SignedIn, UsedPasskey } from '@dawa/contracts'
import type { SessionRecord } from '@nestjs/authentication'
import type { FastifyRequest } from 'fastify'

/** The session of this browser. */
@Controller('v1/session')
export class SessionController {
  constructor(
    private readonly signIn: SignIn,
    private readonly addresses: Addresses,
    private readonly settings: Settings,
  ) {}

  /** The first question of every page. Nobody is an answer, not an error. */
  @Get()
  @Authenticate({ optional: true })
  @Can.Anyone()
  who(@CurrentUser() actor: Actor | null): SignedIn {
    return { demo: this.settings.demo, person: actor && toPerson(actor) }
  }

  @Post('options')
  @Public()
  @FewTries()
  @HttpCode(200)
  async options(): Promise<PasskeyOptions> {
    return { ...(await this.signIn.options()) }
  }

  @Post()
  @Public()
  @FewTries()
  @HttpCode(200)
  async start(
    @Req() request: FastifyRequest,
    @JsonBody(usedPasskey) passkey: UsedPasskey,
  ): Promise<Done> {
    await this.signIn.withPasskey(passkey, (kind) => this.addresses.assertRight(request, kind))
    return { done: true }
  }

  @Post('end')
  @Allow('account.manage')
  @HttpCode(200)
  async end(@Me() actor: Actor): Promise<Done> {
    await this.signIn.signOut(actor)
    return { done: true }
  }

  @Post('end-everywhere')
  @Allow('account.manage')
  @HttpCode(200)
  async endEverywhere(@Me() actor: Actor): Promise<Done> {
    await this.signIn.signOutEverywhere(actor)
    return { done: true }
  }

  @Post('confirm/options')
  @Allow('account.manage')
  @FewTries()
  @HttpCode(200)
  async confirmOptions(@Me() actor: Actor): Promise<PasskeyOptions> {
    return { ...(await this.signIn.confirmOptions(actor)) }
  }

  @Post('confirm')
  @Allow('account.manage')
  @FewTries()
  @HttpCode(200)
  async confirm(
    @Me() actor: Actor,
    @CurrentSession() session: SessionRecord,
    @JsonBody(usedPasskey) passkey: UsedPasskey,
  ): Promise<Done> {
    await this.signIn.confirm(actor, session, passkey)
    return { done: true }
  }
}
