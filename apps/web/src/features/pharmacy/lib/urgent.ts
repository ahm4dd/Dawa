/** What ends first comes first, so that nothing runs out below the edge of the screen. */
export const mostUrgentFirst = <Item>(
  items: readonly Item[],
  endOf: (item: Item) => string | null,
): Item[] =>
  items.toSorted((one, other) => {
    const [first, second] = [endOf(one), endOf(other)]
    if (first === second) return 0
    // Without an end there is no hurry.
    if (first === null) return 1
    if (second === null) return -1
    return Date.parse(first) - Date.parse(second)
  })
