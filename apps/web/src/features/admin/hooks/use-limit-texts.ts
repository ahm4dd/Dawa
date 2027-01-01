import { isKnown } from '@/features/admin/lib/limits'
import { useTexts } from '@/lib/i18n'

import type { Parameter } from '@dawa/contracts'

/** The words for a limit and for its value. */
export function useLimitTexts() {
  const { t } = useTexts()
  return {
    /** One that only a newer server knows has just its number. */
    name: (id: string): string => (isKnown(id) ? t(`limits.name.${id}`) : id),
    amount: (value: number, unit: Parameter['unit']): string =>
      unit === 'count' ? String(value) : t(`limits.amount.${unit}`, { value }),
  }
}
