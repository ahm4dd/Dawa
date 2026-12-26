import { pharmacyList } from '@dawa/contracts'
import { useQuery } from '@tanstack/react-query'

import { get } from './api'

export const usePharmacies = () =>
  useQuery({
    queryKey: ['pharmacies'],
    queryFn: async () => get('/v1/pharmacies', pharmacyList),
    // A page that was opened before the server started finds its pharmacy by itself.
    refetchInterval: ({ state }) => (state.data ? false : 2000),
  })
