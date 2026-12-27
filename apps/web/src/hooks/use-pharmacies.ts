import { pharmacyList } from '@dawa/contracts'
import { useQuery } from '@tanstack/react-query'

import { get } from '@/lib/api'

/** The invented pharmacies of the demo, to choose from. */
export const useDemoPharmacies = () =>
  useQuery({
    queryKey: ['pharmacies'],
    queryFn: async () => get('/v1/demo/pharmacies', pharmacyList),
    // A page that was opened before the server started finds its pharmacy by itself.
    refetchInterval: ({ state }) => (state.data ? false : 2000),
  })
