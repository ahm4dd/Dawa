import { Injectable } from '@nestjs/common'

import { RequestReader } from '@/modules/discovery/application/ports/request-reader.js'

/** What the notification module needs to know of requests. It changes nothing. */
@Injectable()
export class RequestAlerts {
  constructor(private readonly reader: RequestReader) {}

  /**
   * Until when this pharmacy can answer. Undefined if there is nothing to answer: it has done so, or
   * the request is not open any more (FR-NOT-032).
   */
  async waitsUntil(requestId: string, pharmacyId: string): Promise<Date | undefined> {
    return this.reader.waitsUntil(requestId, pharmacyId)
  }
}
