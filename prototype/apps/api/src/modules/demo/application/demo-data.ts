export abstract class DemoData {
  /** Adds the sample medicines and pharmacies if they are missing. */
  abstract addSamples(): Promise<void>
  /** Deletes every request, answer and reservation. Medicines and pharmacies stay. */
  abstract deleteActivity(): Promise<void>
}
