---
name: new-use-case
description: Checklist for adding or refactoring a backend use case in Dawa following hexagonal architecture, database invariants, strict contracts, and full verification.
---

# Adding a Hexagonal Use Case in Dawa

Mirror Dawa's canonical golden module (`apps/api/src/modules/discovery/`, documented in `docs/standards/golden-module.md`) — never copy legacy services in `identity/`, `audit/`, or `staff.service.ts`.

1. **Trace to spec first**
   - Confirm the requirement (`FR-*`), invariant (`INV-*`), parameter (`P-*`), and stage in `docs/SRS.md` (and Appendix F), relevant ADRs in `docs/adr/`, and `docs/SAD.md`.
   - If the feature is in **Later or optional**, stop and open an issue instead.

2. **Model the domain (`apps/api/src/modules/<module>/domain/{aggregates,value-objects,policies,events}/`)**
   - Pure TypeScript only: no NestJS, Drizzle, `pg`, `node:*`, `@dawa/contracts`, or `zod`.
   - Put state transitions and multi-field invariants on an aggregate (`domain/aggregates/`, `load -> method() -> save`) with private `#` fields and no public setters. Wrap non-trivial primitives in value objects (`domain/value-objects/*.vo.ts`) and pure rules in `domain/policies/`.
   - Throw `DomainError(code, safeDetail)` for business-rule violations; throw an `Error`, `RangeError` or `TypeError` (without raw input interpolation) for unreachable internal/DB invariant failures.

3. **Write a single-use-case handler (`apps/api/src/modules/<module>/application/commands/<action>.handler.ts`)**
   - One class per use case; inject abstract-class ports, `Transactions`, `Time`, `Random`, `LiveNews`, and cross-module `index.ts` facades only via constructor parameters.
   - Never use `new Date()`, `Date.now()`, `node:crypto`, `@Optional()`, or `forwardRef()`.
   - Run mutations inside `this.transactions.run(async () => ...)` with no external network calls inside the transaction. The shortest full example is `apps/api/src/modules/discovery/application/commands/close-request.handler.ts`: load, method, save, news.
   - Publish `LiveNews` inside the same transaction: the database sends it only when the change is stored.

4. **Implement persistence (`apps/api/src/modules/<module>/infrastructure/repositories/`)**
   - Use `database.inTransaction` for locking and saving.
   - Acquire locks in global order (`SAD §10.5`): `product -> patient -> request -> reservation -> offer -> listing -> pharmacy`, sorting multi-row IDs ascending. Triggers lock too: products first if a new row names one (`inv09`, Rule 03).
   - Re-read facts after acquiring a lock; evaluate expiry/openness with SQL `now()`, and write timestamps/deadlines with `Time.now()`.
   - Use guarded `UPDATE ... WHERE` checks on loaded state/decision fields (`RETURNING`); never silently overwrite concurrent updates. No row after a lock is a bug (`Error`); no row without a lock means `wrong-state`.

5. **Expose the HTTP contract (`packages/contracts/src/` and `apps/api/src/modules/<module>/interface/`)**
   - Define `z.strictObject` request and response schemas in `packages/contracts/src/`. Never include patient PII in pharmacy-facing shapes (`INV-03`).
   - Annotate controller methods with `@Allow(...)` (or `@Public()`), `@Once()` on state-changing commands (or justify in `apps/api/src/__tests__/repeats.spec.ts`), `@RecentlyConfirmed()` on destructive/access-changing admin/staff actions, `@Body({ schema })` / `@Query({ schema })` / `@Param('id', ID)`, and `@Answers(responseSchema)`.
   - Never use `apps/api/src/app/http/input.ts` on new or refactored endpoints.

6. **Localise errors and verify**
   - Add any new `DomainError` code with the steps in `docs/guides/errors.md`: contract, status in `apps/api/src/shared-kernel/domain-error.ts`, texts in `packages/i18n/src/messages.ts` (`ckb`, `ar`, `en`), and `apps/web/src/lib/error-texts.ts`.
   - Write failing unit tests first (domain unit tests + handler unit tests with fake ports) and named `INV-*` / `FR-*` API integration/race tests in `apps/api/src/__tests__/`.
   - Run `pnpm openapi` if routes/schemas changed, then run `pnpm check`.
