import type {
  ParameterRow,
  ParametersNow,
} from '@/modules/administration/application/ports/parameter.repository.js'
import type { ChangeView } from '@/modules/administration/application/queries/parameter-views.js'
import type { Parameter, ParameterChange, ParameterList } from '@dawa/contracts'

const UNITS: Readonly<Record<string, Parameter['unit']>> = {
  min: 'min',
  h: 'hours',
  days: 'days',
  count: 'count',
  packs: 'packs',
}

function toParameter({ unit, mode, ...row }: ParameterRow): Parameter {
  const known = UNITS[unit]
  if (!known) throw new Error(`No page knows the unit of ${row.id}`)
  const { id, value, standard, least, most } = row
  return { id, value, standard, least, most, unit: known, isLive: mode === 'LIVE' }
}

export const toParameterList = ({ version, rows }: ParametersNow): ParameterList => ({
  version,
  parameters: rows.map((row) => toParameter(row)),
})

export const toParameterChange = ({ at, changes, ...change }: ChangeView): ParameterChange => ({
  ...change,
  at: at.toISOString(),
  changes: changes.map(({ id, from, to }) => ({ id, from, to })),
})
