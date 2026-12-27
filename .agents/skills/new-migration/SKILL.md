---
name: new-migration
description: Checklist for authoring safe, zero-downtime PostgreSQL 18 and embedded PGlite SQL migrations in Dawa.
---

# Authoring a Database Migration in Dawa

1. **Confirm schema ownership and approvals**
   - Adding a new table or role requires human approval (`AGENTS.md`).
   - Tables live in their owning module schema (`packages/database/src/schema/<module>.ts`).

2. **Author plain SQL (`packages/database/migrations/NNNN_<kebab_name>.sql`)**
   - Never edit a merged migration; always add the next numbered file.
   - Use expand/contract steps: never disable triggers (`0013` did it once, before there were real data) or drop in-use columns without a contract follow-up.
   - Set `SET LOCAL lock_timeout = '5s';` before DDL on existing tables, so that a waiting change does not stop everybody else. All waiting files run in one transaction, so `CREATE INDEX CONCURRENTLY` fails in one: an index on a large live table is a step by hand (issue 60).
   - Store all instants as `timestamptz` (UTC). Never use PostgreSQL `ENUM` types (use `text` + `CHECK` or transition tables).
   - Enforce invariants (`INV-*`) with constraints, partial unique indexes, composite FKs, and triggers. A trigger begins its message with the ID (`INV-27: …`), because `ProblemFilter` reads it there; if a person can run into the rule, add its code to `RULES` in the same change.
   - Attach the `audit` trigger to stateful/decision tables (`INV-14`) and add `COMMENT ON COLUMN` PII classification notes where personal data exists.

3. **Keep Drizzle and the journal in sync**
   - Update `packages/database/src/schema/<module>.ts` in the same commit to match the SQL tables/columns/constraints.
   - Add the entry to `packages/database/migrations/meta/_journal.json` with a `when` timestamp strictly greater than the previous entry.

4. **Test on both databases and upgrades**
   - Verify on both embedded PGlite (`pnpm test:api`) and PostgreSQL 18 (`TEST_DATABASE_URL=... pnpm test:api`).
   - Add old data that the change touches to `apps/api/src/__tests__/upgrade.spec.ts`: it brings a database to the state before a migration, fills it, and upgrades. An empty database proves nothing.
   - A new constraint or trigger gets a test in `apps/api/src/__tests__/database-rules.spec.ts` that goes around the API and is refused, with the rule in its name.
   - Run both files on both databases: `pnpm --filter @dawa/api exec vitest run --project api upgrade database-rules`, then again with `TEST_DATABASE_URL=...`.
   - Write the mechanism into SAD §10.3.
