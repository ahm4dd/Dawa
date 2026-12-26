import { problem } from '@dawa/contracts'

import type { ZodType } from 'zod'

/** `code` is a key of the translated error texts; it is never shown itself (NFR-USE-04). */
export class ApiError extends Error {
  readonly code: string

  constructor(code: string) {
    super(code)
    this.name = 'ApiError'
    this.code = code
  }
}

export async function get<T>(
  path: string,
  shape: ZodType<T>,
  headers?: HeadersInit,
  signal?: AbortSignal,
): Promise<T> {
  return call(path, shape, { ...(headers && { headers }), ...(signal && { signal }) })
}

export async function post<T>(
  path: string,
  shape: ZodType<T>,
  body: unknown = {},
  headers: Record<string, string> = {},
): Promise<T> {
  return call(path, shape, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

async function call<T>(path: string, shape: ZodType<T>, init: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, init)
  } catch (error) {
    // Nobody waits for this answer any more, for example after the next letter was typed.
    if (init.signal?.aborted) throw error
    throw new ApiError('offline')
  }
  const body: unknown = await response.json().catch(() => null)
  if (response.ok) return shape.parse(body)
  const known = problem.safeParse(body)
  throw new ApiError(known.success ? known.data.code : 'unexpected')
}
