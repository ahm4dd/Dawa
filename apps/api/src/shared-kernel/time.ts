/**
 * The time of the database, which also decides when something is over. In a transaction it goes on,
 * unlike `now()` in SQL, which stays at the begin.
 */
export abstract class Time {
  abstract now(): Promise<Date>
}
