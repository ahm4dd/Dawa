import type { LiveEvent, LiveTopic } from '@dawa/contracts'

const RETRY_MS = 2000

export type LiveNews = LiveEvent | 'connected' | 'lost'
/** Null for a page that belongs to nobody and hears only what concerns everyone. */
export type Listener = LiveTopic | null

/**
 * Listens to the server, and connects again after a fault. `tell` also gets the topic, or `*`
 * for everyone. Returns how to stop.
 */
export function listenTo(
  topics: readonly Listener[],
  tell: (news: LiveNews, topic: string) => void,
): () => void {
  const query = new URLSearchParams(
    topics.flatMap((topic): [string, string][] => (topic ? [['topic', topic]] : [])),
  )
  let source: EventSource
  let retry: ReturnType<typeof setTimeout> | undefined

  const connect = (): void => {
    source = new EventSource(`/v1/streams?${query}`)
    source.addEventListener('open', () => tell('connected', '*'))
    source.addEventListener('message', ({ data }: MessageEvent<string>) => {
      const [event, topic = '*'] = data.split(' ')
      // Not checked with the shared shape, which would make the worker ten times larger.
      tell(event === 'reset' ? 'reset' : 'changed', topic)
    })
    source.addEventListener('error', () => {
      tell('lost', '*')
      // The browser reconnects by itself, except after an error answer.
      if (source.readyState === EventSource.CLOSED) retry = setTimeout(connect, RETRY_MS)
    })
  }
  connect()
  return () => {
    clearTimeout(retry)
    source.close()
  }
}
