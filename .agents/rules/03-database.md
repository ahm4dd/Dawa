# Rule 03: Database

> **Applies to:** `packages/database/**`, `apps/api/src/modules/*/infrastructure/**`

## What the database guarantees

- An invariant (`INV-…`) is a constraint, a unique index or a trigger, listed in SAD §10.3. The check in the aggregate gives the good message; the database is the one that counts.
- A change of state is a guarded update: `WHERE` the state is still the loaded one. No row changed means that somebody was faster.
- What belongs together stands in one transaction. No network call and nothing else outside the database inside it: a transaction can run again after a deadlock.

## Transactions and locks

- Handlers open transactions with `Transactions`. A repository method that locks or saves uses `database.inTransaction`, which refuses to run without one.
- Lock order (SAD §10.5): product, patient, request, reservation, offer, listing, pharmacy. Several rows of one table in the order of their IDs.
- After a lock, read again in a second statement. It sees what others did while you waited.
- The database decides about time. Ask `Time.now()` or use `now()` in SQL, not the clock of the server. Sessions are the exception, because the sign-in package writes their times.

## Migrations

- Plain SQL in `packages/database/migrations/`, the next number, with a comment that says why. The tables in `packages/database/src/schema/` change in the same commit.
- MUST NOT change a migration that is merged. Add another one.
- Its time in `packages/database/migrations/meta/_journal.json` MUST be later than the one before. Drizzle skips an older one on an existing database without a word.
- It MUST work with data that is already there. `apps/api/src/__tests__/upgrade.spec.ts` proves it.
- It runs on PostgreSQL 18 and on the embedded database (ADR-0023). Test both.
- A new table needs: its module's schema, the audit trigger if it has states or decisions (INV-14), a rule for deleting its data (issue 62), and a person's yes.

## Borders

- A repository reads and writes only the tables of its module. For others it asks their `index.ts`, or a function in SQL as `discovery.was_reserved` does.
- MUST NOT give a row of a table to a controller. A reader returns a plain type of `application/ports/`.
