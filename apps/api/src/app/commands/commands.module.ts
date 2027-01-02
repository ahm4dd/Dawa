import { Global, Module } from '@nestjs/common'

import { RepeatsClock } from './repeats-clock.js'
import { Repeats } from './repeats.js'

@Global()
@Module({ providers: [Repeats, RepeatsClock], exports: [Repeats] })
export class CommandsModule {}
