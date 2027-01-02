import type { Query, QueryClient } from '@tanstack/react-query'

const isFirstQuestion = ({ state }: Query): boolean =>
  state.data === undefined && state.fetchStatus === 'fetching'

/**
 * Something has changed, so what the pages show is asked for again. A question that is on its way
 * for the first time is not repeated by the library, and its answer may be older than the news. So
 * that one is asked once more when its answer has come.
 */
export async function askAgain(client: QueryClient): Promise<void> {
  const first = client.getQueryCache().findAll({ predicate: isFirstQuestion })
  await Promise.all([
    client.invalidateQueries(),
    // Each waits only for its own answer, so a slow one does not hold up the others.
    ...first.map(async ({ queryKey }) => {
      await client.invalidateQueries({ queryKey, exact: true })
      await client.invalidateQueries({ queryKey, exact: true })
    }),
  ])
}
