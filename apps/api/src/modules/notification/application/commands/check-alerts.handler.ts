import { Injectable } from '@nestjs/common'

import { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import { AlertReachQuery } from '@/modules/notification/application/queries/alert-reach.js'
import { checkAt } from '@/modules/notification/domain/policies/check-times.js'
import { PharmacyAlerts } from '@/modules/pharmacy/index.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { AlertStaff } from './alert-staff.js'

import type { AlertReach } from '@/modules/notification/application/queries/alert-reach.js'
import type { OpenPharmacy } from '@/modules/pharmacy/index.js'

/**
 * An open pharmacy gets an alert on each of its devices, which they confirm by themselves (FR-NOT-015).
 * Without it, a phone that stopped getting alerts is noticed only when a patient waits.
 */
@Injectable()
export class CheckAlertsHandler {
  /** When the newest check of each was due. Only saves work: the database allows no second one. */
  #sent = new Map<string, number>()
  /** The state of each open pharmacy that its pages know. */
  #told: ReadonlyMap<string, AlertReach> = new Map()

  constructor(
    private readonly pharmacies: PharmacyAlerts,
    private readonly staff: AlertStaff,
    private readonly reach: AlertReachQuery,
    private readonly push: PushGateway,
    private readonly parameters: Parameters,
    private readonly time: Time,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(): Promise<void> {
    if (this.push.serverKey === null) return
    const open = await this.pharmacies.listOpen()
    const problems: unknown[] = []
    await this.#check(open, problems)
    await this.#tellPages()
    if (problems.length > 0) throw problems[0]
  }

  async #check(open: readonly OpenPharmacy[], problems: unknown[]): Promise<void> {
    const { workingHours } = await this.parameters.current()
    const now = await this.time.now()
    // Those that have closed are forgotten.
    const sent = new Map<string, number>()
    for (const pharmacy of open) {
      const { dueAt, until } = checkAt(pharmacy, workingHours, now)
      const check = { kind: 'check', dueAt, pharmacyId: pharmacy.id } as const
      try {
        if (this.#sent.get(pharmacy.id) !== dueAt.getTime()) {
          await this.transactions.run(async () => this.staff.about(check, until))
        }
        sent.set(pharmacy.id, dueAt.getTime())
      } catch (error) {
        // The others are not to wait for this one. It is tried again in the next round.
        problems.push(error)
      }
    }
    this.#sent = sent
  }

  /**
   * A page stays open all day and does not ask by itself, because that would keep people signed in
   * (NFR-SEC-10). So it hears of every change, also of the first state after a start: until then the
   * page may have read one that this server has never seen.
   */
  async #tellPages(): Promise<void> {
    const states = await this.reach.all()
    const ids = new Set([...this.#told.keys(), ...states.keys()])
    const changed = [...ids].filter((id) => this.#told.get(id) !== states.get(id))
    if (changed.length > 0) await this.live.publish(changed.map((id) => `pharmacy:${id}` as const))
    this.#told = states
  }
}
