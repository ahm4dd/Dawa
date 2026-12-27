# Rule 03: Database

> **Applies to:** `packages/database/**`, `apps/api/src/modules/*/infrastructure/**`

## What the database guarantees

- An invariant (`INV-…`) is a constraint, a unique index or a trigger, listed in SAD §10.3. The check in the aggregate gives the good message; the database is the one that counts.
- A change is a guarded update. If the row was locked when it was loaded, `WHERE` the state is still the loaded one. If it was loaded without a lock, as a pharmacy is, `WHERE` everything that the decision rested on, such as the licence: otherwise a second renewal overwrites the first. Never compare timestamps. No row changed means that somebody was faster.
- If a handler has changed something before a save is refused, a test shows that it comes back.
- What belongs together stands in one transaction. No network call and nothing else outside the database inside it: a transaction can run again after a deadlock.

## Transactions and locks

- Handlers open transactions with `Transactions`. A repository method that locks or saves uses `database.inTransaction`, which refuses to run without one. Every method that loads or saves a request, a reservation or a pharmacy as an aggregate does, and so do `shareAsked` and `replace` of the answers.
- Some methods still use `database.current` and trust their caller to have opened a transaction. Call them only inside one:
  - three writes without a lock: the insert of new answers, `register` and `setPause` of a pharmacy;
  - older locks and writes: `lockAccounts`, the staff of a pharmacy, `listAskable` and `lockActive`, the change of opening hours, `lockOffered`, and `lock` of the parameters. Accounts and staff change in step E2 of issue 105; the others still need a step there.
- Lock order (SAD §10.5): product, patient, request, reservation, offer, listing, pharmacy. Several rows of one table in the order of their IDs.
- After a lock, read again in a second statement. It sees what others did while you waited.
- The database decides about time, not the clock of the server. Whether something is over, open or valid is decided with `now()` in SQL, also after a lock: the triggers judge by the same moment, and two clocks would disagree. A time that is written, or from which a new deadline counts, is `Time.now()`, because `now()` stays at the begin of the transaction. Sessions stay on the clock of the server, because the sign-in package writes their times. Invitations still are, until step E2 of issue 105.

## Migrations

- Plain SQL in `packages/database/migrations/`, the next number, with a comment that says why. The tables in `packages/database/src/schema/` change in the same commit.
- MUST NOT change a migration that is merged. Add another one.
- Its time in `packages/database/migrations/meta/_journal.json` MUST be later than the one before. Drizzle skips an older one on an existing database without a word.
- It MUST work with data that is already there. `apps/api/src/__tests__/upgrade.spec.ts` proves it.
- It runs on PostgreSQL 18 and on the embedded database (ADR-0023). Test both.
- A new table needs: its module's schema, the audit trigger if it has states or decisions (INV-14), a rule for deleting its data (issue 62), and a person's yes.

## Borders

- A repository reads and writes only the tables of its module. For others it asks their `index.ts`. A function in SQL that reads across a border, as `discovery.was_reserved` does, is a rare exception: no check sees it, so it needs a reason in its migration.
- MUST NOT give a row of a table to a controller. A reader returns a plain type of `application/ports/`.
