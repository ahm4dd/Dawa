/** Lets application code say "all or nothing" without knowing the database. */
export abstract class Transactions {
  abstract run<T>(work: () => Promise<T>): Promise<T>
}
