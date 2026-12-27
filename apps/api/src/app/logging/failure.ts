import { cleanText } from './clean-text.js'

/** What the log says about an error. */
export interface Failure {
  readonly type: string
  readonly code?: string
  readonly message?: string
  /** Where it happened, without the message that JavaScript puts in front. */
  readonly stack: string
}

/** The class of PostgreSQL errors whose text repeats the wrong value. */
const DATA_EXCEPTION = /^22/u

/**
 * Only what never holds a value of a person (NFR-OBS-06). The error of a query has two layers: the
 * outer one repeats the values, and the inner one, from the database, keeps them in `detail`.
 */
export function failureOf(error: unknown): Failure {
  if (!(error instanceof Error)) return { type: typeof error, stack: '' }
  if (error.cause instanceof Error) return failureOf(error.cause)
  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined
  const isAboutValues =
    'params' in error ||
    // Repeats the text that is no JSON.
    error instanceof SyntaxError ||
    (code !== undefined && DATA_EXCEPTION.test(code))
  return {
    type: error.name,
    ...(code !== undefined && { code }),
    ...(!isAboutValues && { message: cleanText(error.message) }),
    stack: placesOf(error.stack ?? ''),
  }
}

/** Only where it happened. The text of the error is in front of it, sometimes over many lines. */
export const placesOf = (stack: string): string =>
  stack
    .split('\n')
    .filter((line) => /^\s+at /u.test(line))
    .join('\n')
