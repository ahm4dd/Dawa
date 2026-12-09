# ADR-0004: PostgreSQL 18 + PostGIS 3.6 as the single system of record

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** C-02, AP-01, §7.1 invariants, SAD §10

## Context and problem statement

The system needs transactional integrity across many entities, geospatial queries (radius, distance bands), a job queue, sessions, rate counters and an audit trail. How many data stores, and which?

## Decision drivers

- Invariants need constraints that span rows and states: partial unique indexes, deferrable constraints, composite foreign keys, triggers.
- Geo queries over pharmacies (`ST_DWithin`, distance).
- Minimal number of stateful systems to secure, back up and operate (BG-3).
- Mature managed offerings with point-in-time recovery.

## Considered options

1. PostgreSQL 18 + PostGIS 3.6 for everything (state, jobs, sessions, counters, audit).
2. PostgreSQL + Redis (cache, queue, sessions, rate limiting).
3. MySQL 8 with spatial extensions.
4. MongoDB with geospatial indexes.

## Decision outcome

**Chosen: option 1.** PostgreSQL 18 (released September 2025) with PostGIS 3.6 (which supports PostgreSQL 18). Extensions: `postgis`, `pgcrypto`, `pg_trgm`, `btree_gist`, optionally `h3`. Each module has its own schema; cross-schema foreign keys are allowed. Jobs (ADR-0005), sessions (ADR-0009), rate counters (`UNLOGGED` table) and the audit trail (ADR-0016) also live here.

### Consequences

- Good: every invariant can be enforced in one transaction (ADR-0007).
- Good: one backup and restore procedure covers all state, so RPO/RTO apply uniformly.
- Good: `LISTEN/NOTIFY` provides commit-synchronised events for SSE (ADR-0012).
- Bad: the database is a single point of failure (R-02) — mitigated by a managed service, cross-region WAL archiving, and a standby when budget allows.
- Bad: queue churn adds vacuum load — mitigated by per-table autovacuum settings and job retention.
- Rejected Redis because every use is covered at this scale, and rejected MySQL for the lack of partial indexes and deferrable constraints.

## Confirmation

Integration tests run against the `postgis/postgis` image matching production versions; the monthly restore drill verifies backups.
