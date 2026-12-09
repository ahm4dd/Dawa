# ADR-0008: Drizzle ORM with reviewed SQL migrations (expand/contract)

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** NFR-MNT-07, SAD §8.2.3, §10.10

## Context and problem statement

The persistence layer must express row locks, `ON CONFLICT`, partial indexes, PostGIS functions and guarded updates, while staying type-safe. Migrations must be reviewable and safe for rolling deployments.

## Decision drivers

- SQL transparency and explicit locking.
- Type safety from schema to query result.
- Raw SQL where clearer (triggers, constraints).
- Migrations that run without downtime.

## Considered options

1. Drizzle ORM + drizzle-kit migrations, hand-edited.
2. Kysely + a migration tool.
3. Prisma.
4. TypeORM.

## Decision outcome

**Chosen: option 1** (54/60; Kysely 52, Prisma 41). Schemas are defined in TypeScript per module; drizzle-kit generates SQL migrations that developers edit to add constraints, triggers and data moves. Migrations follow expand → migrate → contract so old and new application versions can run together; they set `lock_timeout` and create large indexes concurrently.

### Consequences

- Good: queries read like SQL and lock explicitly (`.for('update')`).
- Good: pg-boss has a Drizzle transaction adapter (ADR-0005), and `@nestjs-cls/transactional` has one too.
- Bad: generated migrations need manual review — required anyway by NFR-MNT-07.
- Bad: contract steps add a release of delay to removals — accepted for zero-downtime deploys.

## Confirmation

FF-05 lints migrations; staging deploy rehearses each migration with a rollback test (NFR-MNT-07).
