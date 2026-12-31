import { Global, Module } from '@nestjs/common'

import { Jobs } from '@/shared-kernel/jobs.js'

import { JobQueue } from './job-queue.js'

@Global()
@Module({
  providers: [JobQueue, { provide: Jobs, useExisting: JobQueue }],
  exports: [JobQueue, Jobs],
})
export class JobsModule {}
