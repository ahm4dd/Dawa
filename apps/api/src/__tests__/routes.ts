import { RequestMethod } from '@nestjs/common'
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js'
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
}

const read = (key: string, target: object): unknown => Reflect.getMetadata(key, target)

/** Read from the running application, so no route can be forgotten. */
export function routesOf({ app }: TestServer): Route[] {
  return [...app.get(ModulesContainer).values()]
    .flatMap((module) => [...module.controllers.values()])
    .flatMap(({ metatype }) => {
      const type = metatype as { prototype: Record<string, object> }
      return Object.getOwnPropertyNames(type.prototype).flatMap((key) => {
        // A class carries the address of its controller, but it is not a route.
        if (key === 'constructor') return []
        const handler = type.prototype[key]
        const sub = handler && read(PATH_METADATA, handler)
        if (!handler || typeof sub !== 'string') return []
        const path = `/${String(read(PATH_METADATA, type))}/${sub}`.replaceAll(/\/+/gu, '/')
        const method = RequestMethod[Number(read(METHOD_METADATA, handler))] ?? ''
        const clean = path.length > 1 ? path.replace(/\/$/u, '') : path
        return [
          {
            name: `${method} ${clean}`,
            method,
            path: clean,
            capability: (read(CAPABILITY, handler) ?? read(CAPABILITY, type)) as
              | Capability
              | undefined,
            isOnce: read(ONCE, handler) === true,
            isChecked: read(ANSWER, handler) !== undefined,
          },
        ]
      })
    })
}
