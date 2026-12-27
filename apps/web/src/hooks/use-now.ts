import { useEffect, useState } from 'react'

import { serverNow } from '@/lib/clock'

/** So much older than the real time can it be. */
export const EVERY_MS = 10_000

/** The time, for texts that change by themselves. */
export function useNow(): Date {
  const [now, setNow] = useState(() => serverNow())
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), EVERY_MS)
    return () => clearInterval(timer)
  }, [])
  return now
}
