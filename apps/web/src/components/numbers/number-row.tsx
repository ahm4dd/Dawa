import type { ReactNode } from 'react'

interface NumberRowProps {
  readonly label: string
  readonly value: string
}

/** One line of the numbers, inside a `dl`. */
export function NumberRow({ label, value }: NumberRowProps): ReactNode {
  return (
    <div className="row">
      <dt className="row__label">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
