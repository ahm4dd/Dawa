/**
 * Every command of a browser carries a UUID in this header. If the same one arrives again, nothing
 * is done twice, and the answer is that of the first time (SAD §10.5).
 */
export const KEY_HEADER = 'idempotency-key'
