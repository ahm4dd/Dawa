import { pharmacyList } from '@dawa/contracts'
import { useQuery } from '@tanstack/react-query'

import { get } from './api'

export const usePharmacies = () =>
  useQuery({
    queryKey: ['pharmacies'],
    queryFn: async () => get('/v1/pharmacies', pharmacyList),
  })
