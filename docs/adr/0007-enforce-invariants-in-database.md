# ADR-0007: Enforce invariants in the database

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** SRS §7.1, NFR-REL-05, NFR-MNT-03, SAD §10.3–§10.5

## Context and problem statement

SRS §7.1 lists 31 invariants that must hold under concurrency, retries and partial failures, and asks the design to name the enforcement mechanism for each. Application-level checks ("read, check, write") fail under races. Where should invariants be enforced?

## Decision drivers

- Correctness under 50 concurrent attempts (NFR-REL-05).
- Defence against future code paths that forget a check.
- Testability: each invariant has a named test.

## Considered options

1. Database-first: constraints, partial unique indexes, composite foreign keys, triggers, guarded updates and row locks; application checks for messages.
2. Application-only checks with `SERIALIZABLE` isolation and retries everywhere.
3. Application-only checks with optimistic locking.

## Decision outcome

**Chosen: option 1**, with the full mapping in SAD §10.3. Default isolation `READ COMMITTED`; explicit row locks in a fixed order (product → patient → request → reservation → offer → listing → pharmacy; details for products, recalls and suspensions in SAD §10.5); every state change is a guarded `UPDATE … WHERE state = $from … RETURNING`. Invariants about *what crosses a boundary* (INV-03, INV-11, INV-13, INV-20) are enforced *by construction*: the types, views and schemas that cross the boundary have no field that could carry the forbidden data.

### Consequences

- Good: a missing application check produces an error, not corrupt data.
- Good: concurrency tests become simple and deterministic.
- Bad: some business logic lives in SQL (triggers); mitigated by keeping triggers small, versioned in migrations, and covered by integration tests.
- Bad: constraint violations must be translated to domain errors — handled by one mapping table in the persistence layer.

## Confirmation

FF-04 checks that every INV-xx has a named test; ⚡ invariants have parallel-transaction tests.
