# How the API is built

Short rules for daily work in `apps/api`. The reasons are in [SAD §7](../SAD.md) and [ADR-0002](../adr/0002-modular-monolith-hexagonal-modules.md). The ideas come also from [`oNo500/nestjs-boilerplate`](https://github.com/oNo500/nestjs-boilerplate) and `scmp401-2026-team-sigma`; nothing is imported from them.

## Folders

```text
apps/api/src/
├── main.ts, create-app.ts
├── app/                     what every module needs from the framework: settings, database, access, errors
├── cli/                     commands for the terminal
├── shared-kernel/           small plain types that all modules share
└── modules/<name>/
    ├── index.ts             the only door for other modules
    ├── <name>.module.ts     says which adapter does the work of which port
    ├── domain/              rules, without NestJS, database or Node
    │   ├── aggregates/      stateful aggregates
    │   ├── value-objects/   validated immutable primitives (*.vo.ts)
    │   ├── policies/        pure business rules and specifications
    │   └── events/          domain event definitions
    ├── application/
    │   ├── commands/        what changes something, one class per use case
    │   ├── queries/         what somebody sees
    │   ├── ports/           what the module needs from outside, as abstract classes
    │   ├── facades/         stateless cross-module transactional facades
    │   ├── services/        legacy multi-method services / bootstrap hooks (until WS-2)
    │   └── testing/         in-memory fake ports for handler unit specs
    ├── infrastructure/
    │   ├── repositories/    SQL
    │   └── adapters/        packages and services of others
    └── interface/
        ├── controllers/     HTTP
        ├── mappers/         our types to the shapes of packages/contracts
        ├── auth/            session/origin strategies for HTTP callers
        └── jobs/            what a clock starts
```

A folder exists only when it has a file (no empty folders, no loose `.ts` files outside a canonical subfolder). A module without states, such as the catalogue, needs no `aggregates/`.

What another module needs inside its own transaction stands in a facade in `application/facades/`, for example `RequestReservations`. A facade remembers nothing and never hands out an aggregate. A step that several handlers share stands beside them in `application/commands/`, such as `ReservationLock`, and is not exported.

## States

Something with states, such as a request, a reservation or a pharmacy, is an aggregate: a class in `domain/` whose methods are the arrows of the state machine in SRS §7.3. A handler does three things in one transaction:

```ts
const request = await this.requests.load(requestId, patientId) // locks it
if (!request) throw new DomainError('not-found', 'This patient has no such request')
request.close() // decides, or throws a DomainError
await this.requests.save(request) // writes what has changed
```

- `load` locks first, except for a pharmacy, and then reads the facts in a second statement, which sees what others did before the lock.
- For a request, `load` also ends one whose time is over, and stores that at once. So nobody acts on one that only looks open because the clock has not come round yet. A reservation is different: its request must change with it, so no repository may end it.
- Every command on one reservation uses `ReservationLock`, which locks the request first (SAD §10.5). Only `endAt`, for a pharmacy that stops, does it by itself, and says why.
- After a change of its reservations, load a request again: its facts are old.
- A pharmacy is loaded without a lock, because its requests and reservations come first in the lock order. So somebody else may be faster, and `save` returns false when state, reason or licence are not what was loaded. The handler then throws, which undoes everything. Load and save in the same transaction.
- The time and everything that belongs to others come in as facts from the database. An aggregate never asks for them, and never decides itself whether a time is over.
- `save` writes only if the stored state is still the loaded one. The triggers check it once more.

## Who may import what

| From | May use | Never |
|---|---|---|
| `domain/` | the `domain/` of its module, `shared-kernel/` | everything else |
| `application/` | `domain/`, its `ports/`, `index.ts` of other modules, `shared-kernel/` | `infrastructure/`, `interface/`, `app/`, tables, contracts |
| `infrastructure/` | `application/`, `domain/`, its own tables, `app/`, `index.ts` of other modules, `shared-kernel/` | `interface/`, tables of others, contracts |
| `interface/` | `application/`, `domain/`, contracts, `app/`, `index.ts` of other modules, `shared-kernel/` | `infrastructure/`, tables |
| `app/` | `shared-kernel/`, contracts, the database package | modules, except `app.module.ts`, which puts them together |
| `shared-kernel/` | itself | everything else |
| `cli/` | `index.ts` of modules, `app/`, `shared-kernel/` | the inside of a module |

Two exceptions: the demo fills and empties the tables of all modules, and a module file (`<name>.module.ts`) sees every layer of its module.

`pnpm deps` checks this in CI. Every rule has a file in `apps/api/dependency-fixtures/` that breaks it, so a rule that stops working is seen.

## What comes in and what goes out

```ts
@Post(':requestId/close')
@Answers(done)
async close(@PatientId() patientId: string, @Param('requestId', ID) requestId: string): Promise<Done>
```

- **Input:** `@Body({ schema })`, `@Query({ schema })` and `@Param('id', ID)`, with a shape of `packages/contracts`. The pipe of NestJS checks it before the controller runs.
- **Answer:** `@Answers(shape)`. The server checks the answer before it sends it. With `@Once()`, the work is already saved when the answer is checked, so such a route answers only with an ID or `done`.

A test fails when a route has no `@Answers`, except live streams and the routes under "Not there yet". Another one fails when a route reads something that has no shape.

In which order a request is checked, and how to add a route, is in [`docs/guides/api.md`](../guides/api.md).

After a change of a route or a shape, run `pnpm openapi`. It writes [`docs/openapi.json`](../openapi.json), the description of the API for other programs. CI fails when that file is old.

## What the log may hold

The server writes its log as JSON, one line each; the commands for the terminal and the greeting at the start are plain text. Once the body of a request is read, its lines have a correlation ID, which is also in the audit record and in the error answer, and the person only as a pseudonym that changes with each start of the server. `LOG_LEVEL=info` also writes a line for each answered request; production does this by itself.

- Write `this.logger.error({ msg, err: failureOf(error) })`. The text of a query error repeats the values, and `failureOf` leaves them out.
- A field that is not in `app/logging/log-line.ts` is dropped. From `msg` it takes the values of a query, UUIDs and long numbers. **It cannot know a name, a medicine or a code,** so never put one into `msg`.

## Different from the reference projects on purpose

- **No event bus in memory.** After a crash the event would be lost (SAD §7.5).
- **A port is an abstract class** and the injection key at once: one name instead of an interface and a symbol.
- **No `@nestjs/cqrs`.** A bus hides who calls what.
- **Access rules are in `app/access/`,** in one table for all modules, and not in each module.
- **The layer is called `interface/`,** as in the SAD, and not `presentation/`.

## Not there yet

[Issue 105](https://github.com/ahm4dd/Dawa/issues/105) and [the audit and remediation plan](../audit-and-remediation-plan.md) track the full backlog (Workstreams 0–6, including lock-order, clock, trigger, and boundary fixes). Until those boxes are ticked:

- the staff of a pharmacy, the catalogue, the demo, the parameters, `identity`, and `audit` now follow canonical subfolders, with remaining multi-method services quarantined in `application/services/` until WS-2 splits them into `application/commands/`;
- `identity` and `audit` still import from `app/` inside `application/services/`, because both authors read changes there first (NFR-ORG-12). The sign-in of `demo` uses `interface/auth/`;
- the routes of `identity` and for the staff of a pharmacy still use `app/http/input.ts`, and their answers are checked only in tests, for the same reason;
- files directly in a module's folder, next to `<name>.module.ts`, follow no layer rule, so `dependency-rules.spec.ts` refuses them;
- an `index.ts` can export something from `interface/`, and `application/` of another module could import it without CI seeing it.

New code follows the target.
