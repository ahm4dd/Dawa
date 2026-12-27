# Rule 03: Database, Drizzle ORM, Schema Ownership, Locking & Migrations

> **Applies to:** `packages/database/**`, `apps/api/src/modules/*/infrastructure/**`, `apps/api/src/app/database/**`

## Schema Ownership (`SAD §10.1`, `ADR-0002`)

Tables live in dedicated PostgreSQL schemas under `packages/database/src/schema/<schema>.ts` and are imported via `@dawa/database/<schema>`:

| Schema | Owning Module | Current / Target Contents |
|---|---|---|
| `kernel` | `app/` (`app/commands/`) | `allowed_transition` (`INV-08`), `command` (`@Once()` idempotency keys) |
| `identity` | `identity` | `account`, `patient_profile`, `acceptance`, `invitation`, `session`, `passkey`, `passkey_challenge` |
| `pharmacy` | `pharmacy` | `pharmacy`, `staff_membership`, `opening_interval`, `schedule_exception` |
| `catalogue` | `catalogue` | `product`, `product_name`, `controlled_name` (+ target `recall`, `equivalence_group`) |
| `discovery` | `discovery` | `request`, `request_line`, `broadcast`, `response` |
| `reservation` | `reservation` | `reservation`, `reservation_line` |
| `administration` | `administration` | `parameter`, `parameter_set` (schema file `administration.ts`, DB schema `admin`) |
| `audit` | `audit` (`app/audit/` triggers) | `record` (append-only), `patient_key` (daily HMAC keys) |
| *(Planned WS-4 / WS-6)* | `notification`, `trust`, `research`, `redistribution`, worker | `notify` (push targets & deliveries), `trust` (quotas, flags, sanctions, `UNLOGGED` rate limits), `research` (consents), `b2b` (listings, offers, wanted), `pgboss` |

- `own-tables-only` (`apps/api/.dependency-cruiser.mjs`) forbids any module from importing another module's `@dawa/database/<schema>`. Cross-module needs go through `index.ts` facades.
- Cross-module raw SQL joins (such as `AuditTrail` reading `identity.account` or `discovery.was_reserved`) are forbidden unless explicitly justified in a reviewed migration; replace existing raw SQL cross-schema reads with module ports.

## Least-Privilege Roles & Grants (`NFR-SEC-09`, `FR-AUD-003`)

- **Target production DB role model (WS-2):** separate `NOLOGIN` / login roles for `migrator` (DDL & migrations), `app_api` (HTTP runtime), `app_worker` (background jobs & timers), `audit_retention` (sole role permitted to purge expired operational/audit/key records after `P-18d` / `P-19`), and `export_reader` (consented research exports).
- Application runtime roles MUST NOT hold superuser, `BYPASSRLS`, table ownership, or `UPDATE`/`DELETE`/`TRUNCATE` on `audit.record`.
- Production API replicas MUST fail closed on startup if role verification fails and MUST NOT execute `migrate()` automatically inside HTTP startup (`SAD §12.5`).

## Drizzle & Repository Discipline

- Repositories MUST return plain `application/ports/` domain/view objects — never raw Drizzle table row types to controllers or external modules.
- Every Drizzle `.update(...)` and `.delete(...)` MUST include an explicit `.where(...)` clause.
- Keep `packages/database/src/schema/` in exact parity with SQL migrations (columns, generated columns, constraints, indexes).
- Never use `sql.raw(...)` with interpolated user or runtime values (`FF-02`).

## Transactions, Lock Order & Guarded Updates (`SAD §10.5`, `ADR-0007`)

Every state-changing operation runs inside `Transactions.run()` (`packages/database/src/client.ts`) at `READ COMMITTED`, using `database.inTransaction` for locking and saving:

1. Open transaction with `Transactions.run()`. Inside `Database.transaction()`, set `SET LOCAL lock_timeout = '5s'` (target WS-1) and `onBegin` (`sayWhoActs` sets `dawa.actor_*` via `SET LOCAL`).
2. Acquire locks strictly in **global lock order (`SAD §10.5`)**:
   ```text
   product -> patient -> request -> reservation -> offer -> listing -> pharmacy
   ```
   When locking multiple rows in the same table, sort IDs ascending (`ORDER BY id` / `.toSorted()`) before `FOR UPDATE` / `FOR SHARE`.
3. Re-read facts in a **second statement** after acquiring the row lock so commits completed while waiting are seen.
4. Call aggregate methods (`request.close()`, `reservation.confirm(...)`, `pharmacy.decide(...)`).
5. Save with a **guarded `UPDATE ... WHERE ... RETURNING`**. When loaded under lock, guard `WHERE state = from.state`; when loaded without a lock (e.g., `pharmacy`), guard ALL decision-bearing columns (`state`, `stateReason`, `licenceNo`, `licenceAuthority`, `licenceExpiresOn`) — never bare timestamps. Zero returned rows means a concurrent conflict.

```ts
const saved = await this.database.inTransaction
  .update(reservation)
  .set(changes.to)
  .where(and(eq(reservation.id, changed.id), eq(reservation.state, changes.from)))
  .returning({ id: reservation.id })
if (saved.length === 0) throw new DomainError('wrong-state', 'Changed concurrently')
```

- **Zero external I/O inside transactions:** `Database.transaction()` automatically retries up to 3 times on `40001` (`serialization_failure`) and `40P01` (`deadlock_detected`). Any HTTP/push call inside a transaction would repeat or deadlock.
- On rollback, all DB writes MUST revert cleanly (verified by integration tests).

## Database Clock & Timezone Contract (`INV-22`, `NFR-REL-06`)

- **SQL `now()`** decides whether deadlines have elapsed or a pharmacy is open (triggers and guarded `WHERE` clauses compare against `now()`).
- **`Time.now()`** (`SELECT clock_timestamp()`) sets newly written timestamps and computed deadlines (`expires_at`, `confirm_by`, `paused_until`), because `now()` stays pinned at transaction start.
- Services, handlers, guards, and repositories MUST NOT use Node's `new Date()` or `Date.now()` for domain timestamps or expiry checks.
- All database connections MUST run with `timezone = 'UTC'`, storing `timestamptz` in UTC while evaluating opening hours, night duty, and holidays in `Asia/Baghdad` (`pharmacy.is_open`, `pharmacy.open_times`).

## Audit Triggers & DB Constraint Mapping (`INV-14`, `ADR-0016`)

- Core stateful tables fire `audit.record` triggers requiring `dawa.actor_type` (`SET LOCAL` in `apps/api/src/app/audit/audit-log.ts`). Missing actor context throws an error and aborts the transaction.
- `RULES` in `apps/api/src/app/errors/problem.ts` MUST map every PostgreSQL constraint/trigger error prefix (`INV-01`, `INV-04`, `INV-05`, `INV-07`, `INV-08`, `INV-09`, `INV-15`, `INV-16`, `INV-17`, `INV-18`, `INV-21`, `INV-25`, `INV-27`, `INV-28`, `FR-ACC-025`, `FR-PHA-036`, `FR-RSP-025`, `NFR-PERF-06`) to its `DomainError` code.

## Migrations (`FF-05`, `ADR-0008`, `ADR-0023`)

- Plain SQL in `packages/database/migrations/NNNN_<name>.sql` with a rationale comment, `SET LOCAL lock_timeout = '5s'`, `timestamptz` only, no PostgreSQL `ENUM` types (use `text` + `CHECK` / transition tables), and `CREATE INDEX CONCURRENTLY` for large live tables.
- MUST NOT edit a merged migration; use expand/contract steps and MUST NOT run `DISABLE TRIGGER` on live tables.
- `when` in `packages/database/migrations/meta/_journal.json` MUST be strictly greater than the previous entry (Drizzle skips older timestamps silently).
- Every new table requires human approval (`AGENTS.md`), its schema module, an `INV-14` audit trigger if stateful, PII `COMMENT ON COLUMN` metadata (`SAD §10.1`), and a deletion/retention policy (`INV-31`).
- Every migration MUST pass on **both** embedded PGlite (`pnpm test:api`) and PostgreSQL 18 (`TEST_DATABASE_URL=... pnpm test:api`), including `apps/api/src/__tests__/upgrade.spec.ts`.
