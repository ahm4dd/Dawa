export abstract class DemoData {
  /** Adds the sample medicines and pharmacies, or fills in what an older version did not have. */
  abstract addSamples(): Promise<void>
  /** Deletes every request, answer, reservation and pause. Medicines and pharmacies stay. */
  abstract deleteActivity(): Promise<void>
}
