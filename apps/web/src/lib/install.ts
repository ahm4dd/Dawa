/** The browser's own question, which only Chrome, Edge and their relatives have. */
interface InstallQuestion extends Event {
  prompt(): Promise<{ readonly outcome: 'accepted' | 'dismissed' }>
}

export type Install = 'installed' | 'one-tap' | 'by-hand'

let question: InstallQuestion | undefined
let isDone = false
const listeners = new Set<() => void>()
const tell = (): void => {
  for (const listener of listeners) listener()
}

const asApp = (): MediaQueryList => matchMedia('(display-mode: standalone)')
const runsAsApp = (): boolean =>
  asApp().matches ||
  // Older iPhones only know this.
  ('standalone' in navigator && navigator.standalone === true)

/** The browser says it once, soon after the start, so somebody has to listen before any page does. */
export function followInstall(): void {
  addEventListener('beforeinstallprompt', (event) => {
    // Without this, Chrome shows a bar of its own at a moment that nobody has chosen.
    event.preventDefault()
    question = event as InstallQuestion
    // It would not ask if Dawa were still there.
    isDone = false
    tell()
  })
  addEventListener('appinstalled', () => {
    question = undefined
    isDone = true
    tell()
  })
  // An open tab can become the window of the app.
  asApp().addEventListener('change', tell)
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const installNow = (): Install =>
  isDone || runsAsApp() ? 'installed' : question ? 'one-tap' : 'by-hand'

/** The question can be used once. The browser sends a new one if the person says no. */
export async function askToInstall(): Promise<void> {
  const asked = question
  question = undefined
  try {
    await asked?.prompt()
  } catch {
    // Then the row shows the steps.
  }
  tell()
}

/** An iPad says that it is a Mac, but no Mac has a touch screen. */
export const isApplePhone = ({
  userAgent,
  maxTouchPoints,
}: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): boolean =>
  /iPhone|iPad|iPod/u.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1)
