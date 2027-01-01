import { KEY_HEADER, problem, z } from '@dawa/contracts'

import { noteServerTime } from './clock'
import { demoHeaders } from './demo-actor'
import { randomId } from './random-id'

import type { Problem } from '@dawa/contracts'
import type { ZodType } from 'zod'

/** A newer server may send a code that this page does not know yet. */
const anyProblem = problem.extend({ code: z.string() })

/** `code` is a key of the translated error texts; it is never shown itself (NFR-USE-04). */
export class ApiError extends Error {
  readonly code: string
  /** The same wish is refused until then. */
  readonly until: string | undefined
  /** The request that the person has already. */
  readonly requestId: string | undefined
  /** Which line of the question it is about, from 0. */
  readonly line: number | undefined

  constructor(
    code: string,
    help: Pick<Problem, 'until' | 'requestId' | 'line'> = {},
    options?: ErrorOptions,
  ) {
    super(code, options)
    this.name = 'ApiError'
    this.code = code
    this.until = help.until
    this.requestId = help.requestId
    this.line = help.line
  }

  /** Asking again would give the same answer. */
  get isFinal(): boolean {
    return this.code !== 'offline' && this.code !== 'unexpected'
  }
}

export async function get<T>(path: string, shape: ZodType<T>, signal?: AbortSignal): Promise<T> {
  return call(path, shape, { headers: demoHeaders(), ...(signal && { signal }) })
}

export async function post<T>(
  path: string,
  shape: ZodType<T>,
  body: unknown = {},
  headers: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<T> {
  return call(path, shape, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers, ...demoHeaders() },
    body: JSON.stringify(body),
    ...(signal && { signal }),
  })
}

/** The internet of a phone is often back after a moment. */
const TRY_AGAIN_MS = [400, 1200]
/** After that the person has seen what really happened, so the same words are a new wish. */
const SAME_WISH_MS = 60_000
/** A guard says this before it looks at the command, so an earlier try may still have been done. */
const SAID_BY_GUARDS = new Set(['too-many-tries', 'signed-out', 'forbidden'])
/** Commands without an answer. Perhaps the server has done them, and only the answer was lost. */
const unanswered = new Map<string, { readonly key: string; readonly sentAt: number }>()

function keyOf(wish: string): { readonly key: string; readonly isRepeat: boolean } {
  const before = unanswered.get(wish)
  const isRepeat = before !== undefined && Date.now() - before.sentAt < SAME_WISH_MS
  return { key: isRepeat ? before.key : randomId(), isRepeat }
}

/**
 * Changes something, and exactly once: the server knows a repeat by its key. So it is safe to send
 * it again, by itself or when the person soon touches the button again (NFR-REL-03).
 */
export async function command<T>(path: string, shape: ZodType<T>, body: unknown = {}): Promise<T> {
  const wish = `${path} ${JSON.stringify(body)}`
  const { key, isRepeat } = keyOf(wish)
  let wasLost = isRepeat
  unanswered.set(wish, { key, sentAt: Date.now() })
  for (let attempt = 0; ; attempt += 1) {
    try {
      const answer = await post(path, shape, body, { [KEY_HEADER]: key })
      // Whatever was lost before this lies in the past: pause, resume, pause are three wishes.
      unanswered.clear()
      return answer
    } catch (error) {
      const code = error instanceof ApiError && error.isFinal ? error.code : undefined
      const isAnswered = code !== undefined && !(wasLost && SAID_BY_GUARDS.has(code))
      // The same words may have been sent again in the meantime, with a key of their own.
      if ((unanswered.get(wish)?.key ?? key) === key) {
        if (isAnswered) unanswered.delete(wish)
        else unanswered.set(wish, { key, sentAt: Date.now() })
      }
      wasLost ||= code === undefined
      const wait = TRY_AGAIN_MS[attempt]
      const isLost = error instanceof ApiError && error.code === 'offline'
      if (!isLost || wait === undefined) throw error
      await new Promise((resolve) => {
        setTimeout(resolve, wait)
      })
    }
  }
}

async function call<T>(path: string, shape: ZodType<T>, init: RequestInit): Promise<T> {
  let response: Response
  const sentAt = Date.now()
  try {
    response = await fetch(path, init)
  } catch (error) {
    // Nobody waits for this answer any more, for example after the next letter was typed.
    if (init.signal?.aborted) throw error
    throw new ApiError('offline')
  }
  noteServerTime(response.headers.get('date'), sentAt, Date.now())
  const body: unknown = await response.json().catch(() => null)
  if (response.ok) return shape.parse(body)
  const known = anyProblem.safeParse(body)
  throw known.success ? new ApiError(known.data.code, known.data) : new ApiError('unexpected')
}
