# Golden standard module (`discovery`)

When creating or refactoring a backend module in `apps/api/src/modules/`, mirror **`apps/api/src/modules/discovery/`**. It combines Dawa's architectural decisions (`SAD §7.4`, single-use-case command handlers, abstract-class ports, database-first invariants) with the best structural and testing patterns from `scmp401-2026-team-sigma/` and `nestjs-boilerplate/`.

## Copy from vs never copy from

- **COPY FROM:** `apps/api/src/modules/discovery/` (canonical golden standard), plus `apps/api/src/modules/reservation/` and `apps/api/src/modules/pharmacy/` (excluding `staff.service.ts` and `staff.controller.ts`).
- **NEVER COPY FROM (legacy debt tracked in [the remediation plan](../audit-and-remediation-plan.md)):** `apps/api/src/modules/identity/`, `apps/api/src/modules/audit/`, `apps/api/src/modules/pharmacy/application/services/staff.service.ts`, `apps/api/src/modules/pharmacy/interface/controllers/staff.controller.ts`, and `apps/api/src/app/http/input.ts`.
- **NOT TO COPY from the good modules:** `node:crypto` in `reserve.handler.ts` (use the port `Random`, as `submit-request.handler.ts` does), and locking the request before the products, as it, `respond-to-broadcast.handler.ts` and `change-response.handler.ts` do (Rule 03).

## File-by-file blueprint (`apps/api/src/modules/discovery/`)

Every layer inside a module contains canonical subfolders only — never leave loose `.ts` files directly in `domain/`, `application/`, `infrastructure/`, or `interface/`, and only create subfolders that hold files (`events/`, `adapters/`, `auth/` appear when needed):

| Layer & File | Responsibility & Rule |
|---|---|
| `domain/aggregates/request.ts` (`Request` aggregate) | Pure TypeScript class with `#` private fields, no setters, domain verbs (`close`, `settle`, `openAgain`), and dirty tracking (`changes`). |
| `domain/value-objects/request-reference.vo.ts` | Encapsulates format & unambiguous alphabet (`FR-REQ-011`); `fromStored()` throws `RangeError` (without echoing raw input) on corrupted DB values; the readers do not call it yet, they pass the stored text on. |
| `domain/policies/answers.ts`, `domain/policies/offers.ts` | Pure business rules and offer ranking (`domain/events/` holds typed domain events when needed). |
| `domain/{aggregates,value-objects,policies}/*.spec.ts` | Colocated unit tests covering every state transition, boundary, and error condition with zero NestJS or DB. |
| `application/commands/*.handler.ts` | **One handler class per use case** (`execute(...)`). Injects ports, `Transactions`, `Time`, `Random`, `LiveNews`, `Parameters`, and `index.ts` facades via constructor only. Zero `new Date()`, `Date.now()`, or `node:crypto`. |
| `application/commands/*.handler.spec.ts` + `application/testing/discovery-fakes.ts` | Instantiates `new XxxHandler(...fakes)` directly with typed fake ports to verify orchestration, error codes, and `LiveNews` publishing without booting NestJS. |
| `application/queries/request-views.ts` (+ `.spec.ts`) | CQRS read model combining module reader output with `index.ts` cards (`CatalogueService`, `PharmacyDirectory`). |
| `application/ports/*.ts` | Abstract classes serving as both port interface and Nest DI token. |
| `application/facades/request-reservations.ts` | Stateless transactional facade exposed through `index.ts` for `reservation`; never returns aggregates. *(Legacy multi-method services reside in `application/services/` until split in WS-2.)* |
| `infrastructure/repositories/drizzle-*.ts` | Methods that lock or save use `database.inTransaction` (`add` of the answers still uses `current`: do not copy that), acquires locks in global order (`SAD §10.5`), re-reads facts after locking, uses SQL `now()` for expiry checks, and writes via guarded `UPDATE ... WHERE ... RETURNING`; no saved row after a lock is a bug and throws an `Error` (`infrastructure/adapters/` holds external gateways/packages). |
| `interface/controllers/*.ts` | Thin 3-step adapters: Zod-validated input (`@Body({ schema })`, `@Param('id', ID)`), one handler/query call, and `@Answers(contractSchema)` output. Every mutating route has `@Allow(...)` and `@Once()`. |
| `interface/mappers/request-mappers.ts` (+ `.spec.ts`) | Pure functions mapping read views to `@dawa/contracts` DTOs (`z.strictObject`), tested directly for UTC ISO formatting and `INV-03` field isolation. |
| `interface/jobs/request-clock.ts` | Thin scheduler calling `EndOverdueRequestsHandler.execute()` (`interface/auth/` holds auth strategies/address guards when needed). |
| `discovery.module.ts` & `index.ts` | Wires ports to Drizzle repositories; `index.ts` exports ONLY the module class and `application/` facades/ports (never `interface/` or `infrastructure/`). |
