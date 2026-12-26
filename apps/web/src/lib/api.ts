import { KEY_HEADER, problem } from '@dawa/contracts'

import { noteServerTime } from './clock'
import { demoHeaders } from './demo-actor'
import { randomId } from './random-id'

import type { ZodType } from 'zod'

/** `code` is a key of the translated error texts; it is never shown itself (NFR-USE-04). */
export class ApiError extends Error {
  readonly code: string

  constructor(code: string) {
    super(code)
    this.name = 'ApiError'
    this.code = code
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
): Promise<T> {
  return call(path, shape, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers, ...demoHeaders() },
    body: JSON.stringify(body),
  })
}

/** The internet of a phone is often back after a moment. */
const TRY_AGAIN_MS = [400, 1200]
/** Commands without an answer. Perhaps the server has done them, and only the answer was lost. */
const unanswered = new Map<string, string>()

/**
 * Changes something, and exactly once: the server knows a repeat by its key. So it is safe to send
 * it again, by itself or when the person touches the button again (NFR-REL-03).
 */
export async function command<T>(path: string, shape: ZodType<T>, body: unknown = {}): Promise<T> {
  const wish = `${path} ${JSON.stringify(body)}`
  const key = unanswered.get(wish) ?? randomId()
  unanswered.set(wish, key)
  for (let attempt = 0; ; attempt += 1) {
    try {
      const answer = await post(path, shape, body, { [KEY_HEADER]: key })
      unanswered.delete(wish)
      return answer
    } catch (error) {
      if (error instanceof ApiError && error.isFinal) unanswered.delete(wish)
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
  const known = problem.safeParse(body)
  throw new ApiError(known.success ? known.data.code : 'unexpected')
}
