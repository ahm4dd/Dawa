import { createServer } from 'node:http'

import type { IncomingHttpHeaders, Server } from 'node:http'
import type { AddressInfo } from 'node:net'

export interface Taken {
  readonly path: string
  readonly headers: IncomingHttpHeaders
  readonly body: Buffer
}

/** Takes the place of the push service of a browser maker. */
export class PushService {
  readonly taken: Taken[] = []
  /** What it answers, by path. Without an entry, it takes the alert. */
  readonly answers = new Map<string, number>()

  private constructor(private readonly server: Server) {}

  static async start(port = 0): Promise<PushService> {
    const server = createServer()
    const service = new PushService(server)
    server.on('request', (request, response) => {
      const parts: Buffer[] = []
      request.on('data', (part: Buffer) => parts.push(part))
      request.on('end', () => {
        const { url: path = '', headers } = request
        service.taken.push({ path, headers, body: Buffer.concat(parts) })
        response.writeHead(service.answers.get(path) ?? 201, { location: '/elsewhere' }).end()
      })
    })
    await new Promise<void>((resolve) => {
      server.listen(port, 'localhost', resolve)
    })
    return service
  }

  get url(): string {
    return `http://localhost:${(this.server.address() as AddressInfo).port}`
  }

  at(path: string): Taken[] {
    return this.taken.filter((each) => each.path === path)
  }

  async stop(): Promise<void> {
    this.server.closeAllConnections()
    await new Promise((resolve) => {
      this.server.close(resolve)
    })
  }
}
