import { foundMedicines, medicineDetails, recalledMedicines } from '@dawa/contracts'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { get } from '@/lib/api'

import type { MedicineForm } from '@dawa/contracts'
import type { MessageKey } from '@dawa/i18n'

/** Only the first results come. If there are more, the person has to know that. */
export const countText = (total: number, shown: number): MessageKey => {
  if (total === 0) return 'find.none'
  return total > shown ? 'find.more' : 'find.count'
}

/** Short enough to feel immediate, long enough not to ask for every letter. */
export const TYPING_MS = 180

/** The last results stay until the next ones are there, so the list does not flicker. */
export const useMedicines = (text: string, form: MedicineForm | 'all') =>
  useQuery({
    queryKey: ['medicines', text, form],
    queryFn: async ({ signal }) => {
      const query = new URLSearchParams({ text, ...(form === 'all' ? {} : { form }) })
      return get(`/v1/medicines?${query}`, foundMedicines, signal)
    },
    placeholderData: keepPreviousData,
  })

/** Of which all packs are recalled. The search does not find them (FR-ADM-042). */
export const useRecalledMedicines = () =>
  useQuery({
    queryKey: ['medicines', 'recalled'],
    queryFn: async ({ signal }) => get('/v1/medicines/recalled', recalledMedicines, signal),
  })

/** One medicine with all its strengths and forms. */
export const useMedicine = (id: string) =>
  useQuery({
    queryKey: ['medicine', id],
    queryFn: async ({ signal }) => get(`/v1/medicines/${id}`, medicineDetails, signal),
  })
