import { alertDevices, created, done } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { endPush, ownMark, subscribeToPush } from '@/features/pharmacy/lib/push'
import { command, get } from '@/lib/api'

import type { AlertDevice } from '@dawa/contracts'

const DEVICES = '/v1/alerts/devices'
const KEY = ['alert-devices']
/** Somebody stands there and waits for the test. */
const LOOK_MS = 1500

/** The devices of the person, and which of them is this browser. */
export const useAlertDevices = () =>
  useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const [all, mark] = await Promise.all([get(DEVICES, alertDevices), ownMark()])
      return { ...all, here: all.devices.find((device) => device.mark === mark) }
    },
    refetchInterval: ({ state }) =>
      state.data?.devices.some(({ test }) => test === 'waiting' || test === 'failed')
        ? LOOK_MS
        : false,
  })

const useRefresh = () => {
  const client = useQueryClient()
  return async () => client.invalidateQueries({ queryKey: KEY })
}

interface SwitchOn {
  readonly serverKey: string
  /** This browser as it is in the list, if nothing reaches it any more. */
  readonly broken: AlertDevice | undefined
}

/** The server sends a test alert at once (FR-NOT-014). */
export const useSwitchOnAlerts = () =>
  useMutation({
    mutationFn: async ({ serverKey, broken }: SwitchOn) => {
      const device = await subscribeToPush(serverKey, broken !== undefined)
      // It has a new address now. The old one would stay in the list as a second device.
      if (broken) await command(`${DEVICES}/${broken.id}/remove`, done)
      return command(DEVICES, created, device)
    },
    onSettled: useRefresh(),
  })

export const useTestAlert = () =>
  useMutation({
    mutationFn: async (id: string) => command(`${DEVICES}/${id}/test`, done),
    onSettled: useRefresh(),
  })

export const useRemoveAlertDevice = () =>
  useMutation({
    mutationFn: async ({ id, mark }: AlertDevice) => {
      const isHere = mark === (await ownMark())
      await command(`${DEVICES}/${id}/remove`, done)
      if (isHere) await endPush()
    },
    onSettled: useRefresh(),
  })
