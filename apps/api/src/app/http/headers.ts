import type { Settings } from '@/app/config/settings.js'

/** What every answer starts with (SAD §13.8). A route can only replace it on purpose. */
export function headersOf({ demo }: Pick<Settings, 'demo'>): Record<string, string> {
  const policy = [
    // Everything may come only from this server.
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    // The demo page shows the other pages in frames. Elsewhere a frame could only be a trick.
    `frame-ancestors ${demo ? "'self'" : "'none'"}`,
    "base-uri 'none'",
    "form-action 'self'",
  ]
  return {
    'content-security-policy': policy.join('; '),
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    // Answers can say who needs which medicine. The files of the web app replace this.
    'cache-control': 'no-store',
  }
}
