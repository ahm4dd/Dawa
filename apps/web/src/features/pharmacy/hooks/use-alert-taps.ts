import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

/** The only pages to which an alert leads. */
const PAGE = /^\/pharmacy\/\d+\/(?:requests|reserved)$/u

/** Goes where a tapped alert leads, when the service worker asks for it. */
export function useAlertTaps(): void {
  const navigate = useNavigate()
  useEffect(() => {
    // Missing on a phone that is connected without https.
    const worker = (navigator as Partial<Navigator>).serviceWorker
    const listen = ({ data, ports }: MessageEvent<{ readonly page?: unknown } | null>) => {
      // First it asks which window belongs to a pharmacy.
      ports[0]?.postMessage(true)
      const page = data?.page
      if (typeof page === 'string' && PAGE.test(page)) void navigate({ href: page })
    }
    worker?.addEventListener('message', listen)
    return () => worker?.removeEventListener('message', listen)
  }, [navigate])
}
