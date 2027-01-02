import * as contracts from '@dawa/contracts'
import { HTTP_CODE_METADATA, ROUTE_ARGS_METADATA, SSE_METADATA } from '@nestjs/common/constants.js'
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum.js'
import {
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiSecurity,
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger'

import { ANSWER } from '@/app/http/shapes.js'

import { handlersOf, toRoute } from './routes.js'

import type { TestServer } from './server.js'
import type { ZodType } from '@dawa/contracts'
import type { OpenAPIObject } from '@nestjs/swagger'

const { z, KEY_HEADER, health, problem } = contracts
const SIGN_IN = 'session'

type Schema = Record<string, unknown>
type Io = 'input' | 'output'

/** Our shapes keep the names that they have in `packages/contracts`. */
const names = z.registry<{ id: string }>()
for (const [id, shape] of Object.entries(contracts)) {
  if (shape instanceof z.ZodType && !names.has(shape)) names.add(shape, { id })
}

function toSchema(shape: ZodType, io: Io): { schema: unknown; components: Record<string, Schema> } {
  const { $defs = {}, properties } = z.toJSONSchema(z.object({ shape }), {
    io,
    metadata: names,
    override: ({ jsonSchema }) => {
      delete jsonSchema.id
      // The format already says it, in one word.
      if (jsonSchema.format) delete jsonSchema.pattern
    },
  }) as { $defs?: Record<string, Schema>; properties?: Record<string, unknown> }
  return { schema: properties?.['shape'], components: $defs }
}

/** The description of the API (NFR-MNT-05), made from the routes of the running application. */
export function describeApi(server: TestServer): OpenAPIObject {
  const seen = new Map<string, string>()
  const searches = new Set<unknown>()
  for (const found of handlersOf(server)) {
    const { type, key, handler } = found
    const { capability, isOnce, path } = toRoute(found)
    const say = (...decorators: (MethodDecorator & Partial<ClassDecorator>)[]): void => {
      for (const decorate of decorators) {
        decorate(type.prototype, key, Object.getOwnPropertyDescriptor(type.prototype, key) ?? {})
      }
    }
    const method = Reflect.getMetadata('method', handler) as number
    const status =
      (Reflect.getMetadata(HTTP_CODE_METADATA, handler) as number) ?? (method === 1 ? 201 : 200)
    const answer = Reflect.getMetadata(ANSWER, handler) as ZodType | undefined
    const isStream = Reflect.getMetadata(SSE_METADATA, handler) === true
    say(
      ApiOperation({ description: capability && `Needs the permission \`${capability}\`.` }),
      answer
        ? ApiResponse({ status, description: 'Done', standardSchema: answer })
        : ApiResponse(
            isStream
              ? { status, description: 'Live news', content: { 'text/event-stream': {} } }
              : { status, description: 'Not described yet (issue 105, step E)' },
          ),
      ApiResponse({
        status: 'default',
        description: 'A problem (RFC 9457)',
        content: {
          'application/problem+json': { schema: { $ref: '#/components/schemas/problem' } },
        },
      }),
    )
    if (path === '/health/ready') {
      say(ApiResponse({ status: 503, description: 'Not ready', standardSchema: health }))
    }
    for (const name of readOnlyByGuards(type, key, path)) {
      say(ApiParam({ name, schema: { type: 'string', format: 'uuid' } }))
    }
    if (capability) say(ApiSecurity(SIGN_IN))
    if (isOnce) {
      say(
        ApiHeader({
          name: KEY_HEADER,
          required: true,
          schema: { type: 'string', format: 'uuid' },
          description: 'New for each wish. A repeat with the same key does nothing twice.',
        }),
      )
    }
    showInput(type, key, searches)
  }

  const document = SwaggerModule.createDocument(
    server.app,
    new DocumentBuilder()
      .setTitle('Dawa')
      .setDescription('Made from the code with `pnpm openapi`. Do not edit it.')
      .setVersion('1')
      .setOpenAPIVersion('3.1.0')
      .addCookieAuth('__Host-dawa_sid', { type: 'apiKey', in: 'cookie' }, SIGN_IN)
      .build(),
    {
      operationIdFactory: (controller, method) =>
        `${controller.replace(/Controller$/u, '')}.${method}`,
      standardSchemaConverter: (shape, { schemaType }) => {
        if (!(shape instanceof z.ZodType)) return undefined
        const converted = toSchema(shape, schemaType)
        if (searches.has(shape)) {
          // Every field of a search is a parameter of its own, so it is written out without a name.
          const { [names.get(shape)?.id ?? '']: schema = converted.schema, ...components } =
            converted.components
          return { schema, components }
        }
        for (const [name, component] of Object.entries(converted.components)) {
          const text = JSON.stringify(component)
          if ((seen.get(name) ?? text) !== text) throw new Error(`Two shapes are called ${name}`)
          seen.set(name, text)
        }
        return converted
      },
    },
  )
  // The package does this for the shapes of the routes. This one we add ourselves.
  const { schema, components } = JSON.parse(
    JSON.stringify(toSchema(problem, 'output')).replaceAll('#/$defs/', '#/components/schemas/'),
  ) as ReturnType<typeof toSchema>
  document.components = {
    ...document.components,
    schemas: {
      ...document.components?.schemas,
      ...(components as object),
      problem: ('$ref' in (schema as object) ? components['problem'] : schema) as object,
    },
  }
  return document
}

/** The IDs in an address that the route itself does not ask for, for example the own pharmacy. */
function readOnlyByGuards(type: object, key: string, path: string): string[] {
  const all = (Reflect.getMetadata(ROUTE_ARGS_METADATA, type, key) ?? {}) as Record<
    string,
    { data?: unknown }
  >
  const asked = new Set(
    Object.entries(all)
      .filter(([name]) => name.startsWith(`${RouteParamtypes.PARAM}:`))
      .map(([, { data }]) => data),
  )
  return [...path.matchAll(/:(\w+)/gu)]
    .map(([, name = '']) => name)
    .filter((name) => !asked.has(name))
}

/** Hands the shapes of the input to the package in the way it understands. */
function showInput(type: object, key: string, searches: Set<unknown>): void {
  const all = (Reflect.getMetadata(ROUTE_ARGS_METADATA, type, key) ?? {}) as Record<
    string,
    { schema?: unknown; pipes: { shape?: unknown }[] }
  >
  for (const [name, input] of Object.entries(all)) {
    // The routes of sign-in still check with our own pipe, which carries the shape.
    input.schema ??= input.pipes.find(({ shape }) => shape)?.shape
    if (name.startsWith(`${RouteParamtypes.QUERY}:`)) searches.add(input.schema)
  }
}
