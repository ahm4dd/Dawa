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
   - Use expand/contract steps: never disable triggers or drop in-use columns without a contract follow-up.
   - Set `SET LOCAL lock_timeout = '5s';` before DDL on existing tables, and use `CREATE INDEX CONCURRENTLY` outside transactions where supported on live large tables.
   - Store all instants as `timestamptz` (UTC). Never use PostgreSQL `ENUM` types (use `text` + `CHECK` or transition tables).
   - Enforce invariants (`INV-*`) with constraints, partial unique indexes, composite FKs, and triggers.
   - Attach the `audit` trigger to stateful/decision tables (`INV-14`) and add `COMMENT ON COLUMN` PII classification notes where personal data exists.

3. **Keep Drizzle and the journal in sync**
   - Update `packages/database/src/schema/<module>.ts` in the same commit to match the SQL tables/columns/constraints.
   - Add the entry to `packages/database/migrations/meta/_journal.json` with a `when` timestamp strictly greater than the previous entry.

4. **Test on both databases and upgrades**
   - Verify on both embedded PGlite (`pnpm test:api`) and PostgreSQL 18 (`TEST_DATABASE_URL=... pnpm test:api`).
   - Run `apps/api/src/__tests__/upgrade.spec.ts` and `apps/api/src/__tests__/database-rules.spec.ts` to verify existing data upgrades cleanly and triggers hold.
