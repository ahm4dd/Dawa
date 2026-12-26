import { problem } from '@dawa/contracts'

import { noteServerTime } from './clock'
import { demoHeaders } from './demo-actor'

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

export async function post<T>(path: string, shape: ZodType<T>, body: unknown = {}): Promise<T> {
  return call(path, shape, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...demoHeaders() },
    body: JSON.stringify(body),
  })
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
