import { liveEvent } from '@dawa/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

const RETRY_MS = 2000

export interface Live {
  readonly connected: boolean
  /** Goes up when the demo is reset. Use it as a `key` to forget what was typed. */
  readonly round: number
}

/**
 * Asks for the newest state whenever the server says that something changed.
 * The server also says so on every new connection, so nothing is missed.
 */
export function useLive(address: string): Live {
  const client = useQueryClient()
  const [connected, setConnected] = useState(true)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let source: EventSource
    let retry: ReturnType<typeof setTimeout> | undefined

    const connect = (): void => {
      source = new EventSource(address)
      source.addEventListener('open', () => setConnected(true))
      source.addEventListener('message', ({ data }) => {
        if (liveEvent.safeParse(data).data === 'reset') setRound((value) => value + 1)
        void client.invalidateQueries()
      })
      source.addEventListener('error', () => {
        setConnected(false)
        // The browser reconnects by itself, except after an error answer.
        if (source.readyState === EventSource.CLOSED) retry = setTimeout(connect, RETRY_MS)
      })
    }
    connect()
    return () => {
      clearTimeout(retry)
      source.close()
    }
  }, [address, client])

  return { connected, round }
}
