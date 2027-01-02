/** The part that we use. The package has no types of its own. */
declare module 'web-push' {
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string }
  /** Encrypts the text for one browser (RFC 8291) and signs who sends it (RFC 8292). */
  export function generateRequestDetails(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options: {
      vapidDetails: { subject: string; publicKey: string; privateKey: string }
      TTL: number
      urgency: 'very-low' | 'low' | 'normal' | 'high'
      topic?: string
    },
  ): { method: 'POST'; headers: Record<string, string | number>; body: Buffer; endpoint: string }
}
