import { randomInt } from 'node:crypto'

import { Global, Module } from '@nestjs/common'

import { Random } from '@/shared-kernel/random.js'

@Global()
@Module({
  providers: [
    {
      provide: Random,
      useValue: { below: (limit: number) => randomInt(limit) } satisfies Random,
    },
  ],
  exports: [Random],
})
export class RandomModule {}
