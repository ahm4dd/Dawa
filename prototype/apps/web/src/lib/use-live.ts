import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { listenTo } from './live-source'

import type { Listener, LiveNews } from './live-source'

export interface Live {
  readonly connected: boolean
  /** Goes up when the demo is reset. Use it as a `key` to forget what was typed. */
  readonly round: number
}

/** Shares one connection between all tabs, where the browser can do that. */
function listen(topic: Listener, tell: (news: LiveNews) => void): () => void {
  if (!('SharedWorker' in globalThis)) return listenTo([topic], tell)
  const { port } = new SharedWorker(new URL('live-worker.ts', import.meta.url), { type: 'module' })
  port.addEventListener('message', ({ data }: MessageEvent<LiveNews>) => tell(data))
  port.start()
  const join = (): void => port.postMessage({ topic })
  const leave = (): void => port.postMessage(null)
  join()
  // Nobody tells the worker that a tab was closed. A page can also come back with "back".
  addEventListener('pagehide', leave)
  addEventListener('pageshow', join)
  return () => {
    removeEventListener('pagehide', leave)
    removeEventListener('pageshow', join)
    leave()
    port.close()
  }
}

/**
 * Asks for the newest state whenever the server says that something changed.
 * The server also says so on every new connection, so nothing is missed.
 */
export function useLive(topic: Listener): Live {
  const client = useQueryClient()
  const [connected, setConnected] = useState(true)
  const [round, setRound] = useState(0)

  useEffect(
    () =>
      listen(topic, (news) => {
        if (news === 'connected' || news === 'lost') {
          setConnected(news === 'connected')
          return
        }
        if (news === 'reset') setRound((value) => value + 1)
        void client.invalidateQueries()
      }),
    [topic, client],
  )

  return { connected, round }
}
