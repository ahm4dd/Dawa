import { Module } from '@nestjs/common'

import { DemoData } from './application/demo-data.js'
import { DemoService } from './application/demo.service.js'
import { DrizzleDemoData } from './infrastructure/drizzle-demo-data.js'
import { DemoController } from './interface/demo.controller.js'

/** Everything that exists only for the demo. The pilot deletes this module. */
@Module({
  controllers: [DemoController],
  providers: [DemoService, { provide: DemoData, useClass: DrizzleDemoData }],
})
export class DemoModule {}
