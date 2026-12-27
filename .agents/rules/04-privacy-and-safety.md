# Rule 04: Domain Invariants, Privacy, Clinical Safety & Error-Code Contract

> **Applies to:** every change (`apps/api/src/**/domain/**`, `apps/api/src/**/application/**`, `apps/api/src/shared-kernel/**`, `apps/api/src/app/errors/**`).

Normative specifications: `docs/SRS.md` (§5, §6, §7, §8, Appendix B) and `docs/SAD.md` (§10.3, §13 ASVS 5.0.0 L2, §14 LINDDUN).

## Error-Code Contract (`apps/api/src/shared-kernel/domain-error.ts`)

Business-rule failures throw `DomainError(code, safeDetail)`. Programmer assertions and DB corruption guards throw `RangeError`/`TypeError` → `500 unexpected`. New codes MUST be added simultaneously to `ERRORS` in `apps/api/src/shared-kernel/domain-error.ts`, all 3 languages in `packages/i18n/src/messages.ts`, and `apps/web/src/components/error-notice.tsx`.

| Code | HTTP | Condition / Use Case |
|---|---:|---|
| `request-invalid` | 400 | Empty/malformed request lines or missing UUID `idempotency-key` |
| `too-many-packs` | 400 | Line quantity exceeds `P-23` |
| `too-many-medicines` | 400 | Request lines exceed `P-05` |
| `medicine-twice` | 400 | Duplicate product/group/typed name in one request (`FR-REQ-003`) |
| `wrong-hours` | 400 | Overlapping or invalid opening/exception/duty intervals |
| `signed-out` | 401 | Missing, expired, or revoked session |
| `passkey-refused` | 401 | WebAuthn assertion or registration verification failed |
| `forbidden` | 403 | Role/pharmacy mismatch, or self-approval violation (`FR-ADM-003`) |
| `confirm-first` | 403 | Action needs `@RecentlyConfirmed()` passkey check within 15 min (`NFR-SEC-13`) |
| `adults-only` | 403 | User did not confirm 18+ requirement (`FR-ACC-009`) |
| `wrong-address` | 403 | Request arrived at wrong audience origin (`ADR-0009`) |
| `not-found` | 404 | Unknown entity or entity not owned by caller |
| `code-unknown` | 404 | Indistinguishable response for invalid/expired/used pickup code (`INV-15`) |
| `invitation-invalid` | 404 | Indistinguishable response for invalid/expired/used invitation (`FR-ACC-025`) |
| `already-answered` | 409 | Concurrent duplicate response for same `(line, pharmacy)` (`INV-05`) |
| `already-reserved` | 409 | Line already held/collected (`INV-04`), or request has no free lines |
| `last-passkey` | 409 | Attempt to delete caller's sole remaining passkey |
| `no-pharmacy-available` | 409 | Eligible set `E` is empty on request submit (`FR-REQ-024`) |
| `not-offered` | 409 | Line not currently positively offered (`INV-05`, `INV-09`, `INV-28`) |
| `owner-exists` | 409 | Pharmacy already has an active Owner (`INV-16`) |
| `owner-needed` | 409 | Action would leave non-deactivated pharmacy without an Owner (`INV-16`) |
| `pharmacy-closed` | 409 | Pharmacy closed outside opening/duty hours (`FR-RSP-025`, `INV-28`) |
| `pharmacy-not-active` | 409 | Pharmacy not `VERIFIED` (`INV-21`) |
| `wrong-state` | 409 | Invalid state transition (`INV-08`), expired broadcast (`INV-07`), or concurrent change |
| `key-used` | 422 | `idempotency-key` reused with different route or body fingerprint (`@Once()`) |
| `too-many-tries` | 429 | Rate-limit / `LimitsGuard` exceeded (`NFR-SEC-06`, `P-27`) |
| `unexpected` | 500 | Unhandled error, `RangeError`, `TypeError` (via `apps/api/src/app/errors/problem.filter.ts`) |

## Core State Machines (`SRS §7.3`)

- **Request:** `DRAFT → OPEN ↔ SATISFIED → HOLDING → CLOSED` (or `EXPIRED` if never reserved; `HOLDING → OPEN` via `FR-REQ-045` up to `P-66` times; `OPEN`/`SATISFIED`/`HOLDING → CLOSED` on patient close/cancel).
- **Response (per line × pharmacy):** `AVAILABLE` | `PARTIAL` | `ALTERNATIVE` | `UNLISTED` | `UNAVAILABLE` | `NOT_ASKABLE` (amended via `superseded_at` + new row while broadcast open and line unreserved at that pharmacy).
- **Reservation:** `PENDING_CONFIRMATION → CONFIRMED → COLLECTED` (terminal). Non-collection endings: `DECLINED`, `CANCELLED_BY_PATIENT`, `CANCELLED_BY_PHARMACY`, plus planned worker/counter states `LAPSED` (`confirm_by` = `P-22`), `EXPIRED` (`expires_at` = `P-04`), and `NOT_DISPENSED` (`DR-17`).
- **Pharmacy:** `PENDING → VERIFIED | REJECTED`; `VERIFIED ↔ SUSPENDED`; `VERIFIED → DEACTIVATED` (terminal); planned `PENDING_CHANGE` (`FR-PHA-008`, operational on old data) and `REJECTED → PENDING` (`FR-PHA-007`).

## All 31 Domain Invariants (`SRS §7.1`, `SAD §10.3`)

`⚡` marks concurrency-sensitive invariants requiring row locks + parallel PG 18 tests:

| ID | Rule & Database Mechanism |
|---|---|
| `INV-01` ⚡ | Broadcast only to `VERIFIED`, open/on-duty, unpaused pharmacies with working target in radius (`FOR SHARE` + triggers) |
| `INV-02` ⚡ | <= 1 broadcast per `(request_id, pharmacy_id)` (`UNIQUE` constraint + `ON CONFLICT DO NOTHING`) |
| `INV-03` | Zero patient ID, name, phone, or location in pharmacy views/messages (`z.strictObject` + `FF-08`) |
| `INV-04` ⚡ | <= 1 active/collected reservation line per `request_line` (partial unique `WHERE holds_line` + request `FOR UPDATE`) |
| `INV-05` ⚡ | <= 1 current response per `(line, pharmacy)` (`WHERE superseded_at IS NULL`); reserved qty `1..response.qty` |
| `INV-06` | Deadlines fixed from active `parameter_set` snapshot at creation/confirm (`param_version` FK + immutable trigger) |
| `INV-07` ⚡ | Response amendable only while request open, `answer_until > now()`, and unreserved there (trigger + request lock) |
| `INV-08` | Terminal states final (`BEFORE UPDATE OF state` trigger against `kernel.allowed_transition`) |
| `INV-09` | Zero controlled/recalled products or blocked controlled typed names across requests/responses/reservations/B2B (triggers) |
| `INV-10` | B2B listing shelf life within `[P-14=30d, P-13=180d]` (`CHECK` + daily expiry job) |
| `INV-11` | Zero stock directory; positive offers revealed only to requesting patient capped by `P-11` (`shown_at` + lifetime cap) |
| `INV-12` ⚡ | B2B `listed_qty = available_qty + committed_qty + transferred_qty` in all states (`CHECK` + guarded `UPDATE`) |
| `INV-13` | B2B identities hidden until offer `ACCEPTED`; contact-filtered notes; EXIF stripped |
| `INV-14` | 1 immutable `audit.record` per state transition in same tx (`AFTER` triggers requiring `dawa.actor_*`) |
| `INV-15` ⚡ | Pickup code unique among active pharmacy reservations, valid only while `CONFIRMED`, single-use (partial unique + HMAC) |
| `INV-16` | Non-deactivated pharmacy has exactly 1 active Owner (partial unique + `DEFERRABLE` constraint trigger) |
| `INV-17` | Account is Patient XOR Staff; matching phone flags `staff_linked` (`(account_id, kind)` composite FK + trigger) |
| `INV-18` | Licence number unique across non-rejected/deactivated pharmacies; protected fields require re-verification |
| `INV-19` | Zero live B2B listings/offers/wanted posts on recalled product/batch (`FOR NO KEY UPDATE` withdrawal + trigger) |
| `INV-20` | Zero patient ID, contact, or coordinates in third-party channels (typed `*MessageModel` + `FF-01`) |
| `INV-21` | Only `VERIFIED` pharmacies act; non-verified hold zero active reservations (triggers + transactional stop) |
| `INV-22` | Stored timestamps UTC (`timestamptz`); opening/duty/expiry dates evaluated in `Asia/Baghdad` |
| `INV-23` | Pack quantities positive integers (0 only on collected/transferred); IQD prices non-negative integers |
| `INV-24` | No B2B self-offers or self-answers (`CHECK (buyer_pharmacy_id <> seller_pharmacy_id)`) |
| `INV-25` | Request lines immutable after leaving `DRAFT` (except `P-69` typed-name purge) |
| `INV-26` | Request H3 cell immutable after `OPEN`; radius expands only in `P-02a` steps `<= P-02b` times |
| `INV-27` | Reservation lines belong to same `(request_id, patient_id)` and positive current response for same product |
| `INV-28` ⚡ | Reservations creatable only at `VERIFIED`, open/on-duty pharmacies (`FOR SHARE` + `pharmacy.is_open`) |
| `INV-29` ⚡ | Patient holds `<= P-07` open requests (excl. reopened) and `<= P-09` active reservations (`patient` `FOR UPDATE`) |
| `INV-30` | Never broadcast request to pharmacy where staff shares patient's verified phone (`phone_bidx` exclusion) |
| `INV-31` | Zero operational or audit records > `P-19` (90d) linkable to patient account (retention + daily key destruction) |

## Configuration Parameters (`apps/api/src/shared-kernel/parameters.ts`, `SRS Appendix B`)

Currently DB-versioned in `PARAMETER_IDS`: `P-03` (request open min), `P-04` (hold min), `P-05` (max lines), `P-11` (visible answers), `P-22` (confirm min), `P-23` (max packs), `P-34` (licence warning days), `P-35` (periods/day), `P-63` (reopen min), `P-66` (max reopens), `P-67` (ring-again min).
Hardcoded constants awaiting `administration` migration: `P-29` (30d patient session), `P-36` (invitation hours), `P-42` (6-char pickup code).
Key Pilot parameters to enforce in WS-3/WS-4: `P-06`/`P-06s` (5 / 2 req/24h), `P-07` (2 open reqs), `P-08` (30m duplicate), `P-09` (3 active res), `P-18a/b/d` (90d history / 7d delete / 2y audit), `P-19` (90d pseudonym purge), `P-27` (5 pickup fails/15m), `P-41` (emergency contact), `P-44` (20m reminder), `P-45` (5 push retries), `P-46` (30s coalesce), `P-53` (15 products/7d), `P-60` (14d telemetry), `P-61` (24h receipt), `P-68`/`P-69`/`P-70` (2 typed/24h, 30d purge, 80/30/30 lengths).

## Cryptography, Channels, Clinical Safety & Dual Review

- **Envelope encryption & blind indexes (`ADR-0015`, `INV-15`):** Encrypt patient phones, Pilot pickup codes, and optional first names with AES-256-GCM using memory-wrapped DEKs and keyed HMAC-SHA256 blind indexes (`_bidx` / `_mac`) — never store plaintext pickup codes in Pilot.
- **Unlisted typed medicines (`ADR-0026`):** Reject blocked controlled names/brands (Latin, Arabic, Kurdish) and contact patterns (phones, URLs, emails, handles); purge text after `P-69` days; exclude from audit records, logs, push payloads, and research exports.
- **Web Push (`ADR-0020`):** Enforce SSRF endpoint domain allowlist; lock-screen pushes MUST NEVER name medicines (`FR-NOT-021`). Secrets (invitations/recovery) sit after `#` in URLs, are shown once, and are stored hashed.
- **Allowlisted telemetry (`NFR-OBS-06`):** Logs accept only `apps/api/src/app/logging/log-line.ts` fields; never log names, medicines, codes, phones, coordinates/H3, or pharmacy IDs.
- **Medicines (`ADR-0024`, `ADR-0027`, `NFR-SAF-03`):** Update catalogue strictly via `pnpm medicines:update` and `pnpm medicines:names`; pharmacist verification is mandatory before real-patient exposure; never advise doses or substitutes.
- **Dual-author review (`NFR-ORG-12`) & `ActingContext`:** Changes to sign-in, audit, consent, retention, or research export require both authors' review before merge. `ActingContext` (`apps/api/src/app/audit/acting.ts`) MUST always be bound as one singleton (`useExisting`).
