# ADR-0016: Trigger-written audit with asynchronous hash-chain sealing and external anchors

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** INV-14, FR-AUD-001…006, NFR-SEC-09, SAD §16.6

## Context and problem statement

Every state transition must produce exactly one audit record in the same transaction (INV-14); records are append-only (FR-AUD-003) and integrity-protected by hash chaining (FR-AUD-004). Chaining inside each transaction would serialise every state change on one row.

## Decision drivers

- Exactly-once audit rows, even for code paths that forget to log.
- No global contention point.
- Tamper evidence, including against a database superuser.

## Considered options

1. Database triggers insert audit rows; a single sealer job chains committed rows asynchronously into a separate seal table; daily anchors stored outside the database.
2. Application code writes audit rows and computes the chain in-transaction with a lock on the chain head.
3. Application code writes audit rows without chaining.

## Decision outcome

**Chosen: option 1.** Each business transaction sets `SET LOCAL dawa.actor_type / actor_id / pharmacy_id / channel / correlation_id`; `AFTER` triggers on core tables insert the audit row and raise if the context is missing. The `audit_sealer` role (insert-only on `audit.seal`) processes rows visible to it in sequence order, assigning `chain_pos` and `hash = SHA-256(prev_hash ‖ canonical(record))`; uncommitted rows are invisible to it and are sealed in a later batch. A daily job commits the chain head to a separate private repository. Application roles have `INSERT, SELECT` only on audit tables. Authentication and admin events are written explicitly by application code into the same table.

### Consequences

- Good: INV-14 holds by construction; no contention.
- Good: tampering is detectable even by someone with full database access, if anchors are checked.
- Bad: up to ~10 s between a record's commit and its sealing (TO-07).
- Bad: triggers must be maintained in migrations and tested.

## Confirmation

Tests count audit rows per transition; the verifier runs monthly in the restore drill and on demand.
