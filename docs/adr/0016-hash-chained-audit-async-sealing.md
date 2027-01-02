# ADR-0016: Trigger-written audit with asynchronous hash-chain sealing and external anchors

- **Status:** Proposed
- **Date:** 2026-12-09 (amended 2026-12-25)
- **Relates to:** INV-14, FR-AUD-001…007, INV-31, NFR-SEC-09, SAD §16.6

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

**Patient pseudonyms.** For patient actors the trigger stores `HMAC(key_of_day, account_id)`, never the account ID. Each day has its own random key, wrapped by the KEK. A job destroys each key `P-19` days after its day. From then on the row cannot be linked to an account, although neither the row nor the chain has changed. Alternatives rejected: one long-lived key (its holder could re-link two years of requests); nulling the actor after `P-19` days (breaks append-only storage and the hash chain).

**As built for the pilot (2026-12-26, issue 58).** The triggers, the context and the daily codes of patients exist. Details that were open before:

- A patient has two codes on each day: one for the account (joining, signing in, passkeys) and one for requests and reservations. The account keeps the exact time when it was made, and this time finds the record of joining. With one code, that record would lead on to the requests of the same day, also after the key is destroyed.
- When time ends a request, the actor is `system`, also if the command of a person was the first to notice it.
- Records of licence decisions and of changed opening hours name the administrator, also when it is the same one as the last time (issue 125). Records from before migration 0015 name the administrator only when it was another one, and some requests that ended by time after a reservation name the person who came by (issue 119). They stay as they are.
- Triggers refuse every UPDATE, DELETE and TRUNCATE of the records and keys. The application still connects as the owner of the tables, who could remove a trigger. Separate database roles come with the hosting (issue 60).
- The daily keys are stored without the KEK until there is a place for secrets (issue 60). Sealing, anchors and key destruction belong to the public launch.
- Searching and exporting is a command on the server, `pnpm audit:search`. It is recorded before the first line is read. Nobody proves a name to a command, so the record says `operator`, with the account that was named as a detail.
- Only the owner of the tables may run the audit functions (`REVOKE … FROM PUBLIC`), so a later role cannot write records or work out codes.

**Deletion.** A separate `audit_retention` role may delete records, only through a function that refuses rows younger than `P-18d`, after the chain has been verified and a signed anchor of the new start written.

### Consequences

- Good: INV-14 holds by construction; no contention.
- Good: tampering is detectable even by someone with full database access, if anchors are checked.
- Bad: up to ~10 s between a record's commit and its sealing (TO-07).
- Bad: abuse investigations across days must recompute pseudonyms per day, and are impossible after `P-19` days.
- Bad: destroyed keys survive in encrypted backups for up to 30 days.
- Bad: triggers must be maintained in migrations and tested.

## Confirmation

Tests count audit rows per transition; a test destroys a day's key and checks that the chain still verifies and that the row matches no account; the verifier runs monthly in the restore drill and on demand.
