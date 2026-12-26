import { useEffect, useEffectEvent, useRef } from 'react'

/** Calls `tell` with what was not there before. What a page finds when it opens is not news. */
export function useNews<T extends { readonly key: string }>(
  items: readonly T[] | undefined,
  tell: (fresh: readonly T[]) => void,
): void {
  const known = useRef<ReadonlySet<string>>(undefined)
  const onNews = useEffectEvent(tell)
  useEffect(() => {
    if (!items) return
    const before = known.current
    known.current = new Set([...(before ?? []), ...items.map(({ key }) => key)])
    const fresh = before ? items.filter(({ key }) => !before.has(key)) : []
    if (fresh.length > 0) onNews(fresh)
  }, [items])
}
