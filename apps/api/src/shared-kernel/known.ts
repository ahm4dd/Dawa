/** For what a foreign key guarantees: whoever is named exists. */
export function known<Key, Value>(all: ReadonlyMap<Key, Value>, id: Key): Value {
  const value = all.get(id)
  if (value === undefined) throw new Error(`Nothing is known about ${id}`)
  return value
}
