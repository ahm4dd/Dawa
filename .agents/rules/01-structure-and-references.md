# Rule 01: Monorepo Boundaries, Hexagonal Modules & DDD

> **Applies to:** `apps/api/**`, `packages/**`

Human-facing guide: `docs/standards/architecture.md`. Before adding or refactoring a module, inspect `apps/api/src/modules/discovery/`, `nestjs-boilerplate/apps/api/src/modules/order/`, and `scmp401-2026-team-sigma/` (`accounts` module). MUST NOT copy code from reference copies. Any other difference from them than the table below needs a reason in an ADR or in the guide.

## Workspace Packages

*(Note: `nestjs-boilerplate/` and `scmp401-2026-team-sigma/` may sit beside or inside the main workspace, not inside linked git worktrees.)*

| Package | Name | Responsibility |
|---|---|---|
| `apps/api/` | `@dawa/api` | NestJS 12 + Fastify 5 modular monolith (`api` and planned `worker` role); only package connecting to PostgreSQL |
| `apps/web/` | `@dawa/web` | React 19 + Vite 8 + Mantine 9 RTL PWA; patient, pharmacy, admin & demo views |
| `packages/contracts/` | `@dawa/contracts` | Zod v4 (`z.strictObject`) request/response contracts shared by API `interface/` and web |
| `packages/database/` | `@dawa/database` | Drizzle `pgSchema` tables, PGlite/PG 18 client, reviewed plain SQL migrations (`0000`–`0022` today) |
| `packages/i18n/` | `@dawa/i18n` | Trilingual (`ckb`, `ar`, `en`) ICU message catalogue |
| `packages/medicines/` | `@dawa/medicines` | Official KMCA master list, public register brands, controlled/careful substance data |
| `packages/abuse-policy/` | `@dawa/abuse-policy` | Pure TypeScript limits for asking, called by `discovery` and planned for `tools/leakage-sim` (`ADR-0017`); no clock, no I/O |

- Internal dependencies use `workspace:*`; external dependencies use `catalog:` defined solely in `pnpm-workspace.yaml`.
- Cross-package imports use the package name (`@dawa/contracts`, `@dawa/database/<schema>`), never relative `../../../packages/...`.

```text
apps/web  ──► @dawa/contracts ◄── apps/api (interface/ only)
apps/web  ──► @dawa/i18n
apps/api  ──► @dawa/database  (infrastructure/ only, per-module schema subpaths)
apps/api  ──► @dawa/medicines (catalogue infrastructure/ only)
apps/api  ──► @dawa/abuse-policy (discovery application/ and its types)
```

## Reference Comparison (Deliberate Differences)

| Practice | `nestjs-boilerplate` | `scmp401` | Dawa |
|---|---|---|---|
| Layers | `domain`, `application`, `infrastructure`, `presentation` | the same | `domain`, `application`, `infrastructure`, `interface` (`SAD §7.4`) |
| Stateful entity | Aggregate with methods | Aggregate + Value Objects | Aggregate + Value Objects: `load -> method() -> save` |
| Use cases | Multi-method service | Multi-method service | **One handler class per use case** in `application/commands/` |
| Ports & DI | Interface + `Symbol` | Interface + `Symbol` | Abstract class (port + injection key in one) |
| API shapes | DTO classes | Zod + generated `api-types` | `z.strictObject` in `packages/contracts/src/`, checked in & out (`@Answers`) |
| Cross-module | Shared-kernel ports + in-memory events | Ports + transactional outbox | Module `index.ts` facades; jobs in the same transaction (port `Jobs`, `ADR-0005`). **No in-memory event bus** (`SAD §7.5`) |
| Errors | Plain `Error` | `DomainError` + `RangeError` | `DomainError` (business 4xx) + `Error`/`RangeError`/`TypeError` (bugs/corruption 500) |
| DB guarantees | Code checks | Constraints + triggers | Constraints, unique indexes, triggers, guarded updates (`ADR-0007`) |

## Backend Directory Layout

```text
apps/api/src/
├── main.ts, create-app.ts     # HTTP entry point (and planned worker.ts for ROLE=worker)
├── app/                       # cross-cutting NestJS/Fastify wiring: access, audit, clock, commands, config, database, errors, health, http, limits, live, logging, random
├── cli/                       # operator CLIs (must use module index.ts facades only)
├── shared-kernel/             # cross-module ports, Actor, DomainError, Parameters, Time, Transactions, LiveNews, deadlines, readable-code, Random, ActingAs, as-operator, known
└── modules/<name>/
    ├── index.ts               # ONLY public door for other modules (facades & port types only)
    ├── <name>.module.ts       # Nest module binding ports to infrastructure adapters
    ├── domain/
    │   ├── aggregates/        # stateful aggregates (# private fields, state transitions)
    │   ├── value-objects/     # validated immutable primitives (*.vo.ts)
    │   ├── policies/          # pure business rules & ranking policies
    │   └── events/            # domain events (created only when used)
    ├── application/
    │   ├── commands/          # one single-use-case handler class per command (*.handler.ts)
    │   ├── queries/           # read-model queries returning plain DTO views
    │   ├── ports/             # abstract classes for repositories & external ports
    │   ├── facades/           # stateless cross-module transactional facades (never return aggregates)
    │   ├── services/          # legacy multi-method services / bootstrap hooks (quarantined until WS-2)
    │   └── testing/           # typed fake ports for fast handler unit tests
    ├── infrastructure/
    │   ├── repositories/      # Drizzle SQL repositories & readers
    │   └── adapters/          # external service / package adapters
    └── interface/
        ├── controllers/       # thin HTTP controllers
        ├── mappers/           # domain/port view -> @dawa/contracts shape
        ├── auth/              # transport auth strategies & origin guards
        └── jobs/              # clock / worker job handlers
```

- `app/` MUST NOT import `modules/` (except `apps/api/src/app/app.module.ts`).
- `shared-kernel/` MUST NOT import `modules/`, `app/`, NestJS, Drizzle, or `@dawa/contracts`.
- `cli/` MUST only import `modules/*/index.ts`, `app/`, and `shared-kernel/`.

## Bounded Contexts & DDD Style (`SAD §7.1`)

| Module | Status | Style & Target (`Issue 105` / `docs/audit-and-remediation-plan.md`) |
|---|---|---|
| `discovery` | Built | **Reference implementation:** `Request` aggregate + single-use-case `commands/*.handler.ts` + `RequestViews` |
| `reservation` | Built | `Reservation` aggregate + `commands/*.handler.ts` + `ReservationViews` (add `PickupCode` VO in WS-3) |
| `pharmacy` | Built | `Pharmacy` aggregate + `commands/*.handler.ts` + `PharmacyViews` (split `StaffService` into handlers in WS-2) |
| `catalogue` | Built | Pure domain search/brand/amount rules; refactor `CatalogueService` into handlers in WS-2 |
| `identity` | Built | Passkeys/sessions/invitations; target standard layers, remove `app/` imports & `input.ts` in WS-2 (`NFR-ORG-12` review) |
| `administration` | Built | Versioned `P-*` parameters; refactor `ParameterService` & add flags/dashboard in WS-2/WS-3 |
| `audit` | Built | CSV export & `AuditTrail` port; target standard layers, remove `app/` & raw SQL cross-schema query in WS-2 |
| `demo` | Built (non-prod) | Sample pharmacies/auth only when `samplePharmacies` / `DEMO=on`; hard-blocked in production |
| `notification` | Planned (WS-4) | Web Push primary (`ADR-0020`), receipts, opening check alerts, discreet patient push (`ChannelGateway` port) |
| `trust` | Planned (WS-4) | Abuse flags, reports, sanctions. `INV-29` and the limits for asking are in `discovery` and `reservation` already |
| `research` | Planned (WS-4) | Opt-in/withdrawal study consents + consented pseudonymised exports (`FR-RSH-*`) |
| `redistribution` | Planned (WS-6) | B2B near-expiry listings, offers, deals (`B2B-OFF` until written `D-11` approval) |

## Progressive Layering

Advance one stage at a time only when a concrete signal appears; never create empty folders or `.gitkeep` stubs:

| Stage | Folders | Signal to advance |
|---|---|---|
| 1 | `interface/` + `infrastructure/` | Needs persistent state |
| 2 | + `application/ports/` + `queries/` | Non-trivial read → decide → write flow appears |
| 3 | + `application/commands/` | State transitions, multi-field invariants, or cross-module facades |
| 4 | + `domain/` aggregates & value objects | — |

Upgrades are one-way. Never downgrade an aggregate module back into procedural SQL to "simplify".

## Inside a Module: Aggregates, Value Objects & Purity

- Stateful entities follow `load → aggregate.method() → save`:

```ts
const request = await this.requests.load(requestId, patientId) // locks row, re-reads facts
if (!request) throw new DomainError('not-found', 'This patient has no such request')
request.close() // enforces invariant or throws DomainError
await this.requests.save(request) // guarded UPDATE ... WHERE state = stored.state
```

- Aggregates MUST use `#` private fields, expose business methods (`close`, `confirm`, `decide`), expose zero public setters, and never read clocks or repositories directly (facts enter via constructor/loader).
- Non-trivial domain primitives (`PickupCode`, `Licence`, `OpeningSchedule`, `TypedMedicineName`) SHOULD be encapsulated in Value Objects in `domain/`.
- `domain/` MUST be pure TypeScript (`domain-is-plain-typescript`).
- `application/` MUST NOT import `@dawa/contracts`, `zod`, `@dawa/database`, `drizzle-orm`, `pg`, `@nestjs/authentication`, `@nestjs/authorization`, `@nestjs/throttler`, or `app/` internals (remaining `identity`/`audit` exceptions close in WS-2).
- `application/` MUST NOT call `new Date()`, `Date.now()`, or `node:crypto` directly; inject `Time` (`apps/api/src/shared-kernel/time.ts`) or `Random` (`apps/api/src/shared-kernel/random.ts`), as `SubmitRequestHandler` does, so every handler is constructible with `new Handler(...fakes)` in unit tests.

## Errors by Layer (`ADR-0002`, `SAD §16.1`)

| Layer | Throws | Mapping |
|---|---|---|
| `domain/`, `application/` | `DomainError(code, safeDetail)` for business rules; `Error` / `RangeError` / `TypeError` (static sanitized text, zero raw value interpolation) for unreachable internal/DB corruption, e.g. `throw new Error('A locked request is gone')` | `DomainError` → 4xx in `ERRORS`; everything else → `500 unexpected` |
| `interface/`, `app/` | Nest/Fastify schema & guard exceptions | `400` / `401` / `403` / `404` / `429` via `ProblemFilter` |
| `infrastructure/` | DB constraint/trigger errors (`INV-*`, `FR-*`) propagate cleanly | Mapped by `RULES` in `apps/api/src/app/errors/problem.ts` where a person can reach them, otherwise `500` (never swallowed silently) |

Unreachable programmer assertions and corrupted DB values MUST NOT become a `DomainError`, so that `ProblemFilter` emits `500 unexpected` and writes the cause into the log instead of masking bugs as 4xx client errors.

## DI Contract, Cross-Module Calls & `shared-kernel/`

1. **Abstract classes as ports & DI tokens:** declare `export abstract class XxxPort` in `application/ports/`; bind `{ provide: XxxPort, useClass: DrizzleXxx }` in `<name>.module.ts`.
2. **Constructor injection only:** MUST NOT use `@Optional()`, `forwardRef()`, or property injection. Services/handlers MUST be instantiable via `new Handler(...fakes)`.
3. **Cross-module calls:** import ONLY from another module's `index.ts` following the one-way `CONTEXT_MAP` in `apps/api/.dependency-cruiser.mjs`. `index.ts` MUST NOT export `interface/`, `infrastructure/`, or aggregates (`identity` and `pharmacy` still export a few mappers and `Addresses`; no check sees that yet, so add none). When two modules need each other, the one that must not know the other declares a port, and the other implements it, as with `Workplaces` and `OpenReservations`. What happens after a change is a job: `Jobs.add` inside the transaction, with IDs only, and `JobQueue.register` for who does it (`ADR-0005`). It can run twice. **Never** an in-memory event bus.
4. **`shared-kernel/` admission & eviction:** admit ONLY cross-module ports, `Actor`, `DomainError`, `Parameters`, `Time`, `Random`, `Transactions`, `LiveNews`, `Jobs`, `ActingAs`, `asOperator`, `known`, `deadlines`, and `readable-code`. Promote on a second consumer module; evict when consumers drop to one; split growing ports by consumer (ISP). MUST NOT hold single-module rules or mutable state.

## Naming & Mechanical Enforcement (`FF-01`)

- Files: `kebab-case` with role suffixes (`*.handler.ts`, `*.repository.ts`, `*.controller.ts`, `*.spec.ts`, `*.vo.ts`). Classes/interfaces/types: `PascalCase`.
- `apps/api/.dependency-cruiser.mjs` enforces `no-circular`, `module-boundary`, `context-map`, `platform-no-modules`, `domain-is-plain-typescript` (`$1` in it needs the group `([^/]+)` in `from.path`; without one the pattern does nothing), `application-knows-no-adapter`, `shared-kernel-stands-alone`, `application-knows-no-platform`, `adapters-do-not-know-each-other`, `nobody-needs-the-terminal`, `database-only-in-infrastructure`, `own-tables-only`, `sign-in-package-behind-ports`, `job-package-in-one-place`, and `contracts-only-in-interface`.
- Keep `preserveSymlinks: true` and `tsPreCompilationDeps: true` (never `includeOnly`). Every rule MUST have a breaking fixture in `apps/api/dependency-fixtures/` verified by `apps/api/src/dependency-rules.spec.ts`.
- `apps/web/.dependency-cruiser.mjs` enforces `no-circular`, `feature-boundary`, `shared-knows-no-feature`, and `web-no-backend`. Their breaking fixtures are a target of WS-2.
- The canonical subfolders are held by tests too: `apps/api/src/dependency-rules.spec.ts` and `apps/web/src/structure.spec.ts`.
