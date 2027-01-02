// A port has exactly one receiver, so there is no origin to name. The rule means windows.
/* oxlint-disable unicorn/require-post-message-target-origin */
import { listenTo } from './live-source'

import type { Listener, LiveNews } from './live-source'

/**
 * Runs once for all tabs of a browser, and keeps one connection for all of them. A browser opens
 * at most six connections to one server: if every live page kept its own, the seventh page would
 * never load.
 */

/** Pages that open together, like those on the demo page, are joined in one step. */
const TOGETHER_MS = 40

const tabs = new Map<MessagePort, Listener>()
let heard = ''
let state: LiveNews | undefined
let stop = (): void => {}
let waiting: ReturnType<typeof setTimeout> | undefined

/** Connects again if the pages now want to hear about something else. */
function update(): void {
  const listeners = [...tabs.values()]
  const wanted = [...new Set(listeners.map((each) => JSON.stringify(each)))].toSorted().join(' ')
  if (wanted === heard) return
  heard = wanted
  state = undefined
  const stopOld = stop
  if (listeners.length === 0) {
    stopOld()
    stop = () => {}
    return
  }
  const stopNew = listenTo(listeners, (news, topic) => {
    // The old connection stays until the new one hears, so that nothing is missed.
    if (news === 'connected') stopOld()
    if (news === 'connected' || news === 'lost') state = news
    for (const [tab, own] of tabs) {
      if (topic === '*' || topic === own.topic) tab.postMessage(news)
    }
  })
  stop = () => {
    stopOld()
    stopNew()
  }
}

addEventListener('connect', (event) => {
  const [tab] = (event as MessageEvent).ports
  if (!tab) return
  tab.addEventListener('message', ({ data }: MessageEvent<Listener | null>) => {
    if (data) tabs.set(tab, data)
    else tabs.delete(tab)
    clearTimeout(waiting)
    waiting = setTimeout(update, TOGETHER_MS)
    if (!data || !state) return
    tab.postMessage(state)
    // Something may have changed between the first question of this page and now.
    tab.postMessage('changed' satisfies LiveNews)
  })
  tab.start()
})
