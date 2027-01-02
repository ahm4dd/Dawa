import { evaluateSubmission } from '@dawa/abuse-policy'
import { Injectable } from '@nestjs/common'

import { CatalogueService, TypedNames } from '@/modules/catalogue/index.js'
import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'
import { assertCanBeAsked } from '@/modules/discovery/domain/aggregates/request.js'
import { assertCanBeTyped, wholeText } from '@/modules/discovery/domain/policies/typed-name.js'
import { RequestReference } from '@/modules/discovery/domain/value-objects/request-reference.vo.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Jobs } from '@/shared-kernel/jobs.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Random } from '@/shared-kernel/random.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { REQUEST_SENT } from './request-sent.job.js'

import type { NewRequest } from '@/modules/discovery/application/ports/request.repository.js'
import type { WantedMedicine } from '@/modules/discovery/domain/aggregates/request.js'
import type { Help } from '@/shared-kernel/domain-error.js'
import type { ParameterSet } from '@/shared-kernel/parameters.js'
import type { Refusal } from '@dawa/abuse-policy'

const REFERENCE_ATTEMPTS = 5

const REFUSALS = {
  'FR-ABU-001': (help) =>
    new DomainError('too-many-requests', 'This patient has asked often enough today', help),
  'FR-ABU-002': (help) =>
    new DomainError('too-many-open', 'This patient has enough open requests', help),
  'FR-ABU-003': (help) =>
    new DomainError('asked-already', 'This patient has asked for the same a moment ago', help),
  'FR-ABU-004': (help) =>
    new DomainError('too-many-requests', 'This patient has asked for enough this week', help),
  'FR-ABU-020': (help) =>
    new DomainError('asking-paused', 'This patient did not collect too many reservations', help),
} as const satisfies Record<Refusal['rule'], (help: Help) => DomainError>

/** The patient asks every pharmacy that takes part, is open and is not paused. */
@Injectable()
export class SubmitRequestHandler {
  constructor(
    private readonly requests: RequestRepository,
    private readonly catalogue: CatalogueService,
    private readonly typedNames: TypedNames,
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly parameters: Parameters,
    private readonly time: Time,
    private readonly random: Random,
    private readonly jobs: Jobs,
  ) {}

  async execute(patientId: string, wanted: readonly WantedMedicine[]): Promise<string> {
    return this.transactions.run(async () => {
      const limits = await this.parameters.current()
      assertCanBeAsked(wanted, limits)
      await this.#assertCanBeFound(wanted)
      await this.requests.lockPatient(patientId)
      const submittedAt = await this.time.now()
      await this.#assertMayAsk(patientId, wanted, limits, submittedAt)
      const pharmacies = await this.directory.listAskable(submittedAt)
      if (pharmacies.length === 0) {
        throw new DomainError('no-pharmacy-available', 'No pharmacy can be asked at the moment')
      }
      const id = await this.#openWithFreeReference({
        patientId,
        wanted,
        pharmacyIds: pharmacies.map((pharmacy) => pharmacy.id),
        submittedAt,
        expiresAt: minutesAfter(submittedAt, limits.requestOpenMinutes),
        paramVersion: limits.version,
      })
      for (const pharmacy of pharmacies) {
        await this.jobs.add(REQUEST_SENT, { requestId: id, pharmacyId: pharmacy.id })
      }
      await this.live.publish([
        `patient:${patientId}`,
        ...pharmacies.map((pharmacy) => `pharmacy:${pharmacy.id}` as const),
      ])
      return id
    })
  }

  async #assertCanBeFound(wanted: readonly WantedMedicine[]): Promise<void> {
    const listed = wanted.flatMap((each) => ('medicineId' in each ? [each.medicineId] : []))
    if (!(await this.catalogue.lockOffered(listed))) {
      throw new DomainError('not-found', 'This medicine is not in the list')
    }
    for (const [line, each] of wanted.entries()) {
      if ('medicineId' in each) continue
      assertCanBeTyped(await this.typedNames.kindOf(each.typed.name, wholeText(each.typed)), line)
    }
  }

  /** FR-ABU-001 to 004, FR-ABU-020: nobody can find out what pharmacies have by asking for all of it. */
  async #assertMayAsk(
    patientId: string,
    wanted: readonly WantedMedicine[],
    limits: ParameterSet,
    at: Date,
  ): Promise<void> {
    const history = await this.requests.historyOf(patientId)
    const keys = await this.requests.keysOf(wanted)
    const refusal = evaluateSubmission(history, keys, limits, at)
    if (!refusal) return
    const { rule, ...help } = refusal
    throw REFUSALS[rule](help)
  }

  async #openWithFreeReference(input: Omit<NewRequest, 'publicRef'>): Promise<string> {
    for (let attempt = 0; attempt < REFERENCE_ATTEMPTS; attempt += 1) {
      const publicRef = RequestReference.create((limit) => this.random.below(limit)).toString()
      const id = await this.requests.open({ ...input, publicRef })
      if (id) return id
    }
    throw new Error('No free reference found')
  }
}
