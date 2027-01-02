import {
  administratorList,
  done,
  issuedInvitation,
  openInvitationList,
  staffList,
  registeredPharmacyList,
} from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, post } from '@/lib/api'
import { confirmed } from '@/lib/passkey'

import type { ChangeRoleBody, InvitePersonBody, IssuedInvitation } from '@dawa/contracts'

const staffOf = (pharmacyId: string): string => `/v1/pharmacies/${pharmacyId}/staff`

export const useStaff = (pharmacyId: string) =>
  useQuery({
    queryKey: ['people', 'staff', pharmacyId],
    queryFn: async () => get(staffOf(pharmacyId), staffList),
  })

export const useInvitations = () =>
  useQuery({
    queryKey: ['people', 'invitations'],
    queryFn: async () => get('/v1/invitations', openInvitationList),
  })

export const useAdministrators = () =>
  useQuery({
    queryKey: ['people', 'administrators'],
    queryFn: async () => get('/v1/administrators', administratorList),
  })

/** All pharmacies, for an administrator. */
export const useAllPharmacies = () =>
  useQuery({
    queryKey: ['people', 'pharmacies'],
    queryFn: async () => get('/v1/pharmacies', registeredPharmacyList),
  })

const useRefresh = () => {
  const client = useQueryClient()
  return async () => client.invalidateQueries({ queryKey: ['people'] })
}

/** An owner invites only for the own pharmacy, so that route takes no pharmacy and no patient. */
export const useInvite = (ownPharmacyId?: string) =>
  useMutation({
    mutationFn: async (body: InvitePersonBody): Promise<IssuedInvitation> =>
      confirmed(async () => {
        if (!ownPharmacyId) return post('/v1/invitations', issuedInvitation, body)
        if (body.kind !== 'staff') throw new Error('An owner invites only staff')
        const { name, role } = body
        return post(`${staffOf(ownPharmacyId)}/invitations`, issuedInvitation, { name, role })
      }),
    onSettled: useRefresh(),
  })

export const useWithdraw = (pharmacyId?: string) =>
  useMutation({
    mutationFn: async (id: string) =>
      confirmed(async () =>
        post(`${pharmacyId ? staffOf(pharmacyId) : '/v1'}/invitations/${id}/withdraw`, done),
      ),
    onSettled: useRefresh(),
  })

export const useChangeRole = (pharmacyId: string, accountId: string) =>
  useMutation({
    mutationFn: async (role: ChangeRoleBody['role']) =>
      confirmed(async () => post(`${staffOf(pharmacyId)}/${accountId}/role`, done, { role })),
    onSettled: useRefresh(),
  })

export const useRemoveMember = (pharmacyId: string, accountId: string) =>
  useMutation({
    mutationFn: async () =>
      confirmed(async () => post(`${staffOf(pharmacyId)}/${accountId}/remove`, done)),
    onSettled: useRefresh(),
  })

/** Without a pharmacy, it is an administrator who has lost the device. */
export const useNewDevice = (accountId: string, pharmacyId?: string) =>
  useMutation({
    mutationFn: async () =>
      confirmed(async () =>
        post(
          `${pharmacyId ? staffOf(pharmacyId) : '/v1/administrators'}/${accountId}/new-device`,
          issuedInvitation,
        ),
      ),
    onSettled: useRefresh(),
  })
