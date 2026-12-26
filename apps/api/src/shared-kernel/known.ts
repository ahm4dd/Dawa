/** For what a foreign key guarantees: whoever is named exists. */
export function known<Value>(all: ReadonlyMap<string, Value>, id: string): Value {
  const value = all.get(id)
  if (value === undefined) throw new Error(`Nothing is known about ${id}`)
  return value
}
