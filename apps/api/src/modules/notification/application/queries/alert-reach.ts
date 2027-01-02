import { Injectable } from '@nestjs/common'

import { AlertReachReader } from '@/modules/notification/application/ports/alert-reach-reader.js'
import { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import { checkAt } from '@/modules/notification/domain/policies/check-times.js'
import { PharmacyAlerts } from '@/modules/pharmacy/index.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Time } from '@/shared-kernel/time.js'

/** After a day off, every device is silent until its check has come back. */
const CHECKED_WITHIN_MS = 10 * 60_000

/**
 * `silent`: there are devices, and none of them gets alerts. `none`: nobody there has a device.
 * `unknown`: it is closed, its check can still come back, or this server sends no alerts.
 */
export type AlertReach = 'works' | 'silent' | 'none' | 'unknown'

/** What its page and the overview of administrators say aloud. */
export const isWarning = (state: AlertReach | undefined): boolean =>
  state === 'silent' || state === 'none'

/** Whether alerts reach a pharmacy at all (FR-NOT-015, FR-PHA-037). */
@Injectable()
export class AlertReachQuery {
  constructor(
    private readonly pharmacies: PharmacyAlerts,
    private readonly reader: AlertReachReader,
    private readonly push: PushGateway,
    private readonly parameters: Parameters,
    private readonly time: Time,
  ) {}

  async at(pharmacyId: string): Promise<AlertReach> {
    return (await this.all(pharmacyId)).get(pharmacyId) ?? 'unknown'
  }

  /** The numbers of the open pharmacies that no alert reaches. */
  async listUnreached(): Promise<number[]> {
    const states = await this.all()
    const open = await this.pharmacies.listOpen()
    return open.filter(({ id }) => isWarning(states.get(id))).map(({ number }) => number)
  }

  /** Of every pharmacy that is open now, or only of this one. */
  async all(pharmacyId?: string): Promise<ReadonlyMap<string, AlertReach>> {
    const { serverKey } = this.push
    if (serverKey === null) return new Map()
    const open = await this.pharmacies.listOpen(pharmacyId)
    const ids = open.map(({ id }) => id)
    const { workingHours } = await this.parameters.current()
    const staff = await this.pharmacies.staffOfEach(ids)
    const owners = await this.reader.listOwners([...staff.values()].flat(), serverKey, workingHours)
    const checks = await this.reader.listChecks(ids)
    const now = await this.time.now()
    const stateOf = (pharmacy: (typeof open)[number]): AlertReach => {
      const devices = (staff.get(pharmacy.id) ?? []).flatMap((each) => owners.get(each) ?? [])
      if (devices.length === 0) return 'none'
      if (devices.includes(true)) return 'works'
      // If the server was away at the opening, the check was late. Without a check, something is
      // wrong here, and nobody is to wait for it.
      const due = checkAt(pharmacy, workingHours, now).dueAt.getTime()
      const begun = Math.max(due, checks.get(pharmacy.id)?.getTime() ?? 0)
      return now.getTime() - begun < CHECKED_WITHIN_MS ? 'unknown' : 'silent'
    }
    return new Map(open.map((pharmacy) => [pharmacy.id, stateOf(pharmacy)]))
  }
}
