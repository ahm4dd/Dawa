import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { describeApi } from './openapi.js'
import { routesOf } from './routes.js'
import { startServer } from './server.js'

import type { TestServer } from './server.js'
import type { OpenAPIObject } from '@nestjs/swagger'

interface Parameter {
  readonly name: string
  readonly in: string
  readonly required?: boolean
}

let server: TestServer
let description: OpenAPIObject
beforeAll(async () => {
  // As in production: without the routes of the demo.
  server = await startServer(undefined, undefined, {
    production: true,
    origins: {
      patient: 'https://app.dawa.example',
      staff: 'https://staff.dawa.example',
      admin: 'https://admin.dawa.example',
    },
    passkeyDomain: 'dawa.example',
    trustedProxies: 1,
  })
  description = describeApi(server)
})
afterAll(async () => server.stop())

describe('API description', () => {
  it('NFR-MNT-05 docs/openapi.json is what the code does (write it again with `pnpm openapi`)', async () => {
    const text = `${JSON.stringify(description, null, 2)}\n`
    await expect(text).toMatchFileSnapshot('../../../../docs/openapi.json')
  })

  it('names only shapes that it also holds', () => {
    const named = JSON.stringify(description).matchAll(/"\$ref":"([^"]+)"/gu)
    const held = Object.keys(description.components?.schemas ?? {})
    const missing = [...new Set([...named].map(([, name = '']) => name))].filter(
      (name) => !held.some((each) => name === `#/components/schemas/${each}`),
    )
    expect(missing).toEqual([])
  })

  it('names what a search can say', () => {
    const search = description.paths['/v1/medicines']?.get?.parameters ?? []
    expect(search).toMatchObject([
      { name: 'text', in: 'query' },
      { name: 'form', in: 'query', required: false },
    ])
  })

  it('declares every ID that is in an address', () => {
    const wrong = Object.entries(description.paths).flatMap(([path, methods]) => {
      const inAddress = [...path.matchAll(/\{(\w+)\}/gu)].map(([, name]) => name).toSorted()
      return Object.entries(methods as Record<string, { parameters?: Parameter[] }>)
        .filter(([, { parameters = [] }]) => {
          const declared = parameters.filter((each) => each.in === 'path' && each.required)
          return (
            declared
              .map(({ name }) => name)
              .toSorted()
              .join(' ') !== inAddress.join(' ')
          )
        })
        .map(([method]) => `${method} ${path}`)
    })
    expect(wrong).toEqual([])
  })

  it('holds every route, and nothing of the demo', () => {
    const described = Object.entries(description.paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    )
    const routes = routesOf(server).map(({ name }) => name.replaceAll(/:(\w+)/gu, '{$1}'))
    expect(described.toSorted()).toEqual(routes.toSorted())
    expect(described.filter((name) => name.includes('demo'))).toEqual([])
  })
})
