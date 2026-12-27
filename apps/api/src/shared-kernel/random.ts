/** Unpredictable whole numbers behind a port so application handlers stay pure and testable. */
export abstract class Random {
  /** Returns a cryptographically random whole number from `0` to `limit - 1`. */
  abstract below(limit: number): number
}
