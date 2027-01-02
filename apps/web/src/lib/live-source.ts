import type { DemoActor, LiveEvent, LiveTopic } from '@dawa/contracts'

const RETRY_MS = 2000

export type LiveNews = LiveEvent | 'connected' | 'lost'
/** What a page wants to hear. */
export interface Listener {
  /** Null for a page that belongs to nobody and hears only what concerns everyone. */
  readonly topic: LiveTopic | null
  /**
   * In the demo, who the page is. Otherwise undefined: the server knows who is signed in, and
   * chooses the topics itself.
   */
  readonly demoAs?: DemoActor | null
}

/**
 * Listens to the server, and connects again after a fault. `tell` also gets the topic, or `*`
 * for everyone. Returns how to stop.
 */
export function listenTo(
  listeners: readonly Listener[],
  tell: (news: LiveNews, topic: string) => void,
): () => void {
  const isDemo = listeners.some(({ demoAs }) => demoAs !== undefined)
  const actors = new Set(listeners.flatMap(({ demoAs }) => demoAs ?? []))
  const query = new URLSearchParams([...actors].map((actor) => ['as', actor]))
  const address = isDemo ? `/v1/demo/streams?${query}` : '/v1/streams'
  let source: EventSource
  let retry: ReturnType<typeof setTimeout> | undefined

  const connect = (): void => {
    source = new EventSource(address)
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
