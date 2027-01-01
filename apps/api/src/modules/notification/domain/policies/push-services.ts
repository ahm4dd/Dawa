/** The push services of the browsers. One that begins with a dot has changing names before it. */
const KNOWN = [
  // Chrome and its relatives
  'fcm.googleapis.com',
  // Firefox
  'updates.push.services.mozilla.com',
  // Edge
  '.notify.windows.com',
  // Safari
  '.push.apple.com',
]

/**
 * A browser tells us where to send its alerts, so this could be any address, also one inside our
 * own network. We send only to the services we know (T-26). `testService` is for the tests.
 */
export function isPushService(endpoint: string, testService?: string): boolean {
  if (!URL.canParse(endpoint)) return false
  const { protocol, hostname, port, username, password, origin } = new URL(endpoint)
  if (username || password) return false
  if (testService && origin === testService) return true
  if (protocol !== 'https:' || port) return false
  return KNOWN.some((known) =>
    known.startsWith('.') ? hostname.endsWith(known) : hostname === known,
  )
}
