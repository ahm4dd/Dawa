import { AuthorizationModule } from '@nestjs/authorization'
import { Module } from '@nestjs/common'

import { AccessPolicy } from './access.policy.js'

/** Must be imported after the identity module: first who it is, then what they may do. */
@Module({ imports: [AuthorizationModule.forRoot()], providers: [AccessPolicy] })
export class AccessModule {}
