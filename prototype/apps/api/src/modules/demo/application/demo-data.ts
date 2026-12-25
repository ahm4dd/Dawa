export abstract class DemoData {
  /** Adds the sample medicines and pharmacies if they are missing. */
  abstract addSamples(): Promise<void>
}
