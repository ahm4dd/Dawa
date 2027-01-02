import { KEY_HEADER, z } from '@dawa/contracts'
import { applyDecorators, Injectable, SetMetadata, UseInterceptors } from '@nestjs/common'
import { from, lastValueFrom } from 'rxjs'

import { DomainError } from '@/shared-kernel/domain-error.js'

import { Repeats } from './repeats.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import type { Observable } from 'rxjs'

/** Runs after the guards, so whoever may not do it any more does not get the old answer either. */
@Injectable()
class OnceInterceptor implements NestInterceptor {
  constructor(private readonly repeats: Repeats) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const { user, method, url, body, headers } = context
      .switchToHttp()
      .getRequest<FastifyRequest & { user?: Actor | null }>()
    if (!user) throw new DomainError('signed-out', 'Nobody is signed in')
    const key = z.uuid().safeParse(headers[KEY_HEADER])
    if (!key.success) throw new DomainError('request-invalid', `Needs a UUID as ${KEY_HEADER}`)
    return from(
      this.repeats.once(
        { accountId: user.accountId, key: key.data, address: `${method} ${url}`, body },
        // Asked anew each time, because a transaction at a bad moment runs again.
        async () => lastValueFrom<unknown>(next.handle()),
      ),
    )
  }
}

export const ONCE = 'dawa:once'

/**
 * For every route that changes something: a double touch or a lost answer does it only once. Not for
 * routes whose answer is a secret, because the answer is stored.
 */
export const Once = (): MethodDecorator =>
  applyDecorators(SetMetadata(ONCE, true), UseInterceptors(OnceInterceptor))
