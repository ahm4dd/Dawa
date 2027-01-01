import type { Language } from '@dawa/i18n'

/**
 * Tells the service worker in which language it shows an alert, because it cannot read the settings
 * of a page. Only the language, and only where a service worker can exist at all.
 */
export async function tellWorker(language: Language): Promise<void> {
  if (!('caches' in globalThis)) return
  try {
    const settings = await caches.open('dawa.settings')
    await settings.put('/language', new Response(language))
  } catch {
    // A private window can forbid it. An alert is then in Kurdish.
  }
}
