import { randomUUID } from 'node:crypto'
import { access } from 'node:fs/promises'
import { extname, join } from 'node:path'

import fastifyStatic from '@fastify/static'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter } from '@nestjs/platform-fastify'
import { Logger } from 'nestjs-pino'

import { AppModule } from '@/app/app.module.js'
import { ActingContext } from '@/app/audit/acting.js'
import { sendProblem, toProblem } from '@/app/errors/problem.js'
import { headersOf } from '@/app/http/headers.js'
import { AccessLog } from '@/app/logging/access-log.js'
import { startLogger } from '@/app/logging/start-log.js'

import type { Settings } from '@/app/config/settings.js'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { FastifyReply, FastifyRequest } from 'fastify'

export async function createApp(settings: Settings): Promise<NestFastifyApplication> {
  const headers = headersOf(settings)
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.with(settings),
    new FastifyAdapter({
      bodyLimit: 16 * 1024,
      forceCloseConnections: true,
      // Only the proxies next to us are believed when they say who is asking.
      trustProxy: (_address, hop) => hop < settings.trustedProxies,
      // An address that cannot be read is refused before any hook.
      frameworkErrors: (error: Error, _request: FastifyRequest, reply: FastifyReply) => {
        sendProblem(reply.headers(headers), toProblem(error, randomUUID()))
      },
    }),
    { logger: startLogger, abortOnError: false, bodyParser: false },
  )
  app.useLogger(app.get(Logger))
  app.enableShutdownHooks()
  // No other site, not even our own at another address, can make a browser change something here.
  app.enableCsrfProtection()
  const server = app.getHttpAdapter().getInstance()
  // Fastify then reads only JSON, which no form of another site can send (ADR-0009).
  server.removeContentTypeParser('text/plain')
  // At the start, because a live stream is sent without the second hook.
  server.addHook('onRequest', async (_request, reply) => {
    reply.headers(headers)
  })
  // Another site is refused before the first hook. A file has its own header by now.
  server.addHook('onSend', async (_request, reply) => {
    for (const [name, value] of Object.entries(headers)) {
      if (!reply.hasHeader(name)) reply.header(name, value)
    }
  })
  const acting = app.get(ActingContext)
  const accessLog = app.get(AccessLog)
  // After the body was read, because reading it would forget who asks.
  server.addHook('preHandler', (request, _reply, next) => {
    acting.forRequest(request, () => {
      accessLog.remember(request)
      next()
    })
  })
  server.addHook('onResponse', async (request, reply) => accessLog.write(request, reply))
  await serveWebApp(app, settings.webRoot)
  return app
}

/** The built web app and the API share one address, so a phone needs only one link. */
async function serveWebApp(app: NestFastifyApplication, webRoot: string): Promise<void> {
  const built = await access(join(webRoot, 'index.html')).then(
    () => true,
    () => false,
  )
  if (!built) return
  const server = app.getHttpAdapter().getInstance()
  // Looks for each file when it is asked for, so a new build works without a restart.
  await server.register(fastifyStatic, { root: webRoot, serve: false })
  server.get('/*', async (request, reply) => {
    const [path = '/'] = request.url.split('?')
    if (path.startsWith('/v1/')) return reply.callNotFound()
    // Pages exist only in the browser, so every address that is not a file gets the same one.
    if (extname(path) === '') return reply.sendFile('index.html', { maxAge: 0 })
    // The names of these files change with their content.
    const isNamedByContent = path.startsWith('/assets/')
    return reply.sendFile(
      path,
      isNamedByContent ? { maxAge: '1y', immutable: true } : { maxAge: 0 },
    )
  })
}
