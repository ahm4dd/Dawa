import { z } from '@dawa/contracts'
import { Controller, Query, Sse } from '@nestjs/common'

import { checked, IdParam } from '@/app/http/input.js'
import { LiveService } from '@/app/live/live.service.js'

import type { MessageEvent } from '@nestjs/common'
import type { Observable } from 'rxjs'

@Controller('v1/streams')
export class LiveController {
  constructor(private readonly live: LiveService) {}

  /** For pages without a role: hears only what concerns everyone. */
  @Sse('public')
  everyone(): Observable<MessageEvent> {
    return this.live.stream()
  }

  /** A browser cannot send headers with a stream, so the demo patient is in the address. */
  @Sse('patient')
  patient(@Query('patient', checked(z.uuid())) patientId: string): Observable<MessageEvent> {
    return this.live.stream(`patient:${patientId}`)
  }

  @Sse('pharmacy/:pharmacyId')
  pharmacy(@IdParam('pharmacyId') pharmacyId: string): Observable<MessageEvent> {
    return this.live.stream(`pharmacy:${pharmacyId}`)
  }
}
