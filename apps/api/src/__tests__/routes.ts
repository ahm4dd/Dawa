import { RequestMethod } from '@nestjs/common'
import { METHOD_METADATA, PATH_METADATA, ROUTE_ARGS_METADATA } from '@nestjs/common/constants.js'
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum.js'
import { ModulesContainer } from '@nestjs/core'

import { CAPABILITY } from '@/app/access/allow.js'
import { ONCE } from '@/app/commands/once.js'
import { ANSWER } from '@/app/http/shapes.js'

import type { TestServer } from './server.js'
import type { Capability } from '@dawa/contracts'

export interface Route {
  readonly name: string
  readonly method: string
  readonly path: string
  readonly capability: Capability | undefined
  /** A repeat does nothing twice. */
  readonly isOnce: boolean
  /** Its answer is checked before it is sent. */
  readonly isChecked: boolean
  /** What it reads from the address or the body without comparing it with a shape. */
  readonly uncheckedInput: readonly string[]
}

const read = (key: string, target: object): unknown => Reflect.getMetadata(key, target)

interface Argument {
  readonly schema?: unknown
  readonly pipes: readonly unknown[]
}
const INPUTS = ['BODY', 'QUERY', 'PARAM'] as const

function uncheckedInputOf(type: object, key: string): string[] {
  const all = (Reflect.getMetadata(ROUTE_ARGS_METADATA, type, key) ?? {}) as Record<
    string,
    Argument
  >
  return INPUTS.filter((input) =>
    Object.entries(all).some(
      ([name, { schema, pipes }]) =>
        name.startsWith(`${RouteParamtypes[input]}:`) && !schema && pipes.length === 0,
    ),
  )
}

interface Handler {
  readonly type: object & { readonly prototype: Record<string, object> }
  readonly key: string
  readonly handler: object
}

/** Read from the running application, so no route can be forgotten. */
export function handlersOf({ app }: TestServer): Handler[] {
  return [...app.get(ModulesContainer).values()]
    .flatMap((module) => [...module.controllers.values()])
    .flatMap(({ metatype }) => {
      const type = metatype as Handler['type']
      return Object.getOwnPropertyNames(type.prototype).flatMap((key) => {
        const handler = type.prototype[key]
        // A class carries the address of its controller, but it is not a route.
        const isRoute = key !== 'constructor' && handler && read(PATH_METADATA, handler)
        return typeof isRoute === 'string' ? [{ type, key, handler: handler as object }] : []
      })
    })
}

export function toRoute({ type, key, handler }: Handler): Route {
  const sub = String(read(PATH_METADATA, handler))
  const path = `/${String(read(PATH_METADATA, type))}/${sub}`.replaceAll(/\/+/gu, '/')
  const method = RequestMethod[Number(read(METHOD_METADATA, handler))] ?? ''
  const clean = path.length > 1 ? path.replace(/\/$/u, '') : path
  return {
    name: `${method} ${clean}`,
    method,
    path: clean,
    capability: (read(CAPABILITY, handler) ?? read(CAPABILITY, type)) as Capability | undefined,
    isOnce: read(ONCE, handler) === true,
    isChecked: read(ANSWER, handler) !== undefined,
    uncheckedInput: uncheckedInputOf(type, key),
  }
}

export const routesOf = (server: TestServer): Route[] => handlersOf(server).map(toRoute)
