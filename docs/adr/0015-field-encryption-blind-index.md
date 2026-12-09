# ADR-0015: Field-level envelope encryption with a blind index for phone numbers

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** NFR-SEC-03, INV-17, INV-30, FR-ADM-006, SAD §13.7

## Context and problem statement

Phone numbers are the patients' identity and the main personal datum. NFR-SEC-03 requires field-level encryption with a keyed blind index. The system must still look accounts up by phone (sign-in, admin search) and compare patient phones with staff phones (INV-17, INV-30).

## Decision drivers

- A database or backup leak must not reveal phone numbers.
- Equality lookups without decryption.
- Key rotation possible.

## Considered options

1. Application-level AES-256-GCM with per-class data keys wrapped by a KMS/secrets-manager key, plus an HMAC-SHA256 blind index with a separate key.
2. `pgcrypto` encryption inside the database.
3. Disk encryption only.

## Decision outcome

**Chosen: option 1.** Ciphertext format `v<keyId>:<nonce>:<ciphertext+tag>`; data keys are unwrapped at process start and held in memory only; the blind index is `HMAC-SHA256(k_bidx, E.164)`, unique-indexed. The same scheme protects pickup codes (encrypted + MAC) and optional first names. Keys never enter the database. `pgcrypto` was rejected because keys would pass through SQL statements and could appear in logs or `pg_stat_statements`.

### Consequences

- Good: a dump yields no readable phones (QS-17).
- Good: lookups and staff-patient comparisons stay fast.
- Bad: the blind index permits equality tests by anyone holding the index key — so the key is held like the encryption key.
- Bad: rotation of the index key requires re-indexing with a dual-index period.

## Confirmation

Test scans a database dump produced in CI for E.164 patterns (must find none).
