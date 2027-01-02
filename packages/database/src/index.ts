/** The tables of a module are in `@dawa/database/<module>`, so that CI sees who uses them. */
export { Database, openDatabase } from './client.ts'

export type { DatabaseOptions, Executor, StopListening } from './client.ts'
