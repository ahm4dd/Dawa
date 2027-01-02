import { Global, Module } from '@nestjs/common'

import { LiveNews } from '@/shared-kernel/live-news.js'

import { LiveController } from './live.controller.js'
import { LiveService } from './live.service.js'

@Global()
@Module({
  controllers: [LiveController],
  providers: [LiveService, { provide: LiveNews, useExisting: LiveService }],
  exports: [LiveService, LiveNews],
})
export class LiveModule {}
