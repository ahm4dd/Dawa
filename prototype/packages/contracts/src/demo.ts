import { z } from './zod.ts'

/** Addresses a phone on the same Wi-Fi can open. */
export const demoAddresses = z.strictObject({ addresses: z.array(z.url()) })
export type DemoAddresses = z.infer<typeof demoAddresses>
