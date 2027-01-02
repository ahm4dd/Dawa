# Rule 04: Domain Invariants, Privacy, Clinical Safety & Error-Code Contract

> **Applies to:** every change (`apps/api/src/**/domain/**`, `apps/api/src/**/application/**`, `apps/api/src/shared-kernel/**`, `apps/api/src/app/errors/**`).

Normative specifications: `docs/SRS.md` (§5, §6, §7, §8, Appendix B) and `docs/SAD.md` (§10.3, §13 ASVS 5.0.0 L2, §14 LINDDUN).

## Error-Code Contract (`apps/api/src/shared-kernel/domain-error.ts`)

Business-rule failures throw `DomainError(code, safeDetail)`. Programmer assertions and DB corruption guards throw `RangeError`/`TypeError` → `500 unexpected`. New codes MUST be added simultaneously to `ERRORS` in `apps/api/src/shared-kernel/domain-error.ts`, all 3 languages in `packages/i18n/src/messages.ts`, and `apps/web/src/lib/error-texts.ts`.

| Code | HTTP | Condition / Use Case |
|---|---:|---|
| `request-invalid` | 400 | Input that does not fit its shape, no line at all, or missing UUID `idempotency-key` |
| `too-many-packs` | 400 | Line quantity exceeds `P-23` |
| `too-many-medicines` | 400 | Request lines exceed `P-05` |
| `medicine-twice` | 400 | Duplicate product or typed name in one request (`FR-REQ-003`; group follows with #50) |
| `wrong-hours` | 400 | Overlapping opening/exception/duty intervals, more than `P-35` a day, or a date too far away |
| `signed-out` | 401 | Missing, expired, or revoked session |
| `passkey-refused` | 401 | WebAuthn assertion or registration verification failed |
| `forbidden` | 403 | Role/pharmacy mismatch, no member of this pharmacy (`FR-PHA-036`), or self-approval violation (`FR-ADM-003`) |
| `confirm-first` | 403 | Action needs `@RecentlyConfirmed()` passkey check within 15 min (`NFR-SEC-13`) |
| `adults-only` | 403 | User did not confirm 18+ requirement (`FR-ACC-009`) |
| `asking-paused` | 403 | `P-10a` reservations not collected (`FR-ABU-020`) |
| `wrong-address` | 403 | Request arrived at wrong audience origin (`ADR-0009`) |
| `not-found` | 404 | Unknown entity or entity not owned by caller |
| `code-unknown` | 404 | Indistinguishable response for invalid/expired/used pickup code (`INV-15`) |
| `invitation-invalid` | 404 | Indistinguishable response for invalid/expired/used invitation (`FR-ACC-025`) |
| `asked-already` | 409 | Same medicines within `P-08` (`FR-ABU-003`) |
| `too-many-open` | 409 | `P-07` open requests (`FR-ABU-002`, `INV-29`) |
| `too-many-reserved` | 409 | `P-09` active reservations (`FR-RES-012`, `INV-29`) |
| `already-answered` | 409 | This pharmacy has answered before, perhaps a moment ago (`INV-05`) |
| `already-reserved` | 409 | Line already held/collected (`INV-04`), or request has no free lines |
| `last-passkey` | 409 | Caller's only passkey |
| `licence-taken` | 409 | Licence number of another pharmacy (`INV-18`) |
| `no-pharmacy-available` | 409 | Eligible set `E` is empty on request submit (`FR-REQ-024`) |
| `not-offered` | 409 | Line not currently positively offered (`INV-05`, `INV-09`, `INV-28`) |
| `owner-exists` | 409 | Pharmacy already has an active Owner (`INV-16`) |
| `owner-needed` | 409 | Action would leave non-deactivated pharmacy without an Owner (`INV-16`) |
| `pharmacy-closed` | 409 | Outside opening/duty hours (`FR-RSP-025`, `INV-28`) |
| `pharmacy-not-active` | 409 | Pharmacy not `VERIFIED`, or its licence is over (`INV-21`) |
| `wrong-state` | 409 | Invalid state transition (`INV-08`), expired broadcast (`INV-07`), or concurrent change |
| `key-used` | 422 | `idempotency-key` reused with different route or body fingerprint (`@Once()`) |
| `too-many-requests` | 429 | `P-06` requests in 24 hours or `P-53` medicines in 7 days (`FR-ABU-001`, `FR-ABU-004`) |
| `too-many-tries` | 429 | Rate-limit / `LimitsGuard` exceeded (`NFR-SEC-06`), or `P-27` wrong pickup codes |
| `unexpected` | 500 | Unhandled error, `RangeError`, `TypeError` (via `apps/api/src/app/errors/problem.ts`) |

## Core State Machines (`SRS §7.3`)

The tables in `SRS §7.3` decide; the database allows only the rows of `kernel.allowed_transition`. Read `docs/guides/states.md` before you change a state or a clock.

- **Request:** `DRAFT → OPEN ↔ SATISFIED`. When its time is over: `OPEN`/`SATISFIED → HOLDING` while a reservation is active, `→ CLOSED` if it was ever reserved, `OPEN → EXPIRED` if never. `HOLDING → OPEN` via `FR-REQ-045` up to `P-66` times, otherwise `→ CLOSED`. From `OPEN`, `SATISFIED` or `HOLDING` the patient **closes** (`→ CLOSED`, reservations stay) or **cancels** (`→ CANCELLED`, reservations are cancelled too): two different ends. Today only `OPEN → CLOSED` by the patient exists (F.3); `CANCELLED` is planned.
- **Response (per line × pharmacy):** `AVAILABLE` | `PARTIAL` | `UNAVAILABLE` and, for typed names, `ALTERNATIVE` | `UNLISTED` | `NOT_ASKABLE`; `ALTERNATIVE` for a listed medicine (#50) planned. No row means no answer. Amended via `superseded_at` + new row under `INV-07`. A *first* answer is also accepted while the request is `SATISFIED` (`FR-REQ-044`), a change is not (`FR-RSP-011`). Open question for the authors: that refusal, while the broadcast still looks open, tells a pharmacy that the medicine was reserved elsewhere, which `FR-REQ-043` wants to prevent. Do not solve it in code.
- **Reservation:** `PENDING_CONFIRMATION → CONFIRMED → COLLECTED` (terminal). Non-collection endings: `DECLINED` (only before `CONFIRMED`), `CANCELLED_BY_PATIENT`, `CANCELLED_BY_PHARMACY` (by its staff with a reason, or when the pharmacy is suspended or deactivated), `NOT_DISPENSED` (`DR-17`: at the counter, with the code and a reason; never against the pharmacy or the patient), and by time `LAPSED` (`confirm_by` = `P-22`, a failure of the pharmacy, so `FR-REQ-045` applies) and `EXPIRED` (`expires_at` = `P-04`). After a deadline every other step is refused, also before the clock has come round, and `ended_at` is the deadline itself.
- **Pharmacy:** `PENDING → VERIFIED | REJECTED`; `VERIFIED ↔ SUSPENDED`; `VERIFIED`/`SUSPENDED → DEACTIVATED` (terminal); planned `PENDING_CHANGE` (`FR-PHA-008`, operational on old data) and `REJECTED → PENDING` (`FR-PHA-007`, public launch).

## All 31 Domain Invariants (`SRS §7.1`, `SAD §10.3`)

Short forms: the words of `SRS §7.1` decide. *Planned* (with its issue) does not exist yet; everything else is held today. `⚡` marks concurrency-sensitive invariants requiring row locks + parallel PG 18 tests:

| ID | Rule & Database Mechanism |
|---|---|
| `INV-01` ⚡ | At the moment of the broadcast the pharmacy is `VERIFIED`, not paused, open or on duty, has a working notification target (or dashboard-only mode) and lies within the radius (`FOR SHARE` + triggers; the pause only in the query; target #44, radius #87 planned) |
| `INV-02` ⚡ | <= 1 broadcast per `(request_id, pharmacy_id)`, across all radius expansions (`UNIQUE` constraint; `ON CONFLICT DO NOTHING` comes with expansion, #87) |
| `INV-03` | Zero patient name, phone, account ID, coordinates or location cell in pharmacy views, messages and exports. Allowed: lines, distance band, request reference and, at pickup, the code and an optional first name (#91) (`z.strictObject`, `answers.spec.ts`; `FF-08` planned) |
| `INV-04` ⚡ | <= 1 active/collected reservation line per `request_line` (partial unique `WHERE holds_line` + request `FOR UPDATE`) |
| `INV-05` ⚡ | <= 1 current response per `(line, pharmacy)` (`WHERE superseded_at IS NULL`); reserved qty `1..response.qty` |
| `INV-06` | Deadlines fixed from the `parameter_set` in force when the entity or transition begins (`param_version` FK + immutable trigger). Extended only by `FR-REQ-032`, `FR-REQ-045`, `FR-RES-013`; *live* parameters apply at once |
| `INV-07` ⚡ | A given answer changes only while the request is `OPEN` (not `SATISFIED`), its broadcast is not closed, and the line has no active reservation at that pharmacy (triggers + request lock) |
| `INV-08` | Terminal states final (`BEFORE UPDATE OF state` trigger against `kernel.allowed_transition`) |
| `INV-09` | Zero controlled products in request lines, responses and reservation lines (triggers `inv09_*`, which refuse recalled ones too), and no blocked name in a typed name (trigger `typed_name`). *Planned:* the same in B2B listings and wanted posts (#93) |
| `INV-10` | B2B listing: remaining shelf life >= `P-14` (30 d) as long as it is `ACTIVE` or `FULLY_COMMITTED`, and <= `P-13` (180 d) when it is created. *Planned* #93 (`CHECK` + daily expiry job) |
| `INV-11` | Nobody sees stock on hand or which pharmacies hold a product. Exceptions: a request's own positive or `UNLISTED` answers to its own patient, at most `P-11` **at one time**, and pseudonymised research exports (`shown_at`). A cap over the lifetime is an open question (#92): do not decide it in code |
| `INV-12` ⚡ | B2B `listed_qty = available_qty + committed_qty + transferred_qty`, all three >= 0, in all states, also ended ones. *Planned* #93 (`CHECK` + guarded `UPDATE`) |
| `INV-13` | B2B identity, address, contact and staff hidden until the offer is `ACCEPTED`; no contact data in notes. *Planned* #93 (contact filter; EXIF stripped) |
| `INV-14` | Exactly 1 immutable `audit.record` per state transition of a core entity, in the same tx (`AFTER` triggers requiring `dawa.actor_*`) |
| `INV-15` ⚡ | Pickup code unique among active reservations of its pharmacy, valid only while `CONFIRMED`, redeemed at most once (partial unique index + guarded `UPDATE`). Codes are plain text today; HMAC planned (#56) |
| `INV-16` | Every pharmacy that is not `DEACTIVATED` has exactly 1 Owner (partial unique + `DEFERRABLE` constraint trigger; it asks only once the pharmacy has staff, so a new one has no owner until the first person joins) |
| `INV-17` | Account is Patient XOR Staff (`(account_id, kind)` composite FK; `kind` never changes, by trigger). `staff_linked` for a matching phone is planned (#89): patients have no phone number yet |
| `INV-18` | Licence number belongs to <= 1 pharmacy that is not `REJECTED` or `DEACTIVATED` (partial unique); it, the legal name and the place change only after a new check (trigger) |
| `INV-19` | Zero open B2B listings/offers/wanted posts on a recalled product or batch. *Planned* #93 (`FOR NO KEY UPDATE` withdrawal + trigger) |
| `INV-20` | Zero patient ID, contact, or coordinates in third-party channels; the only exception is the number an OTP is sent to. Web Push, the only channel, carries only an `AlertMessage` |
| `INV-21` | Only `VERIFIED` pharmacies act, later also `PENDING_CHANGE` (#73). In any other state a pharmacy has zero `PENDING_CONFIRMATION` or `CONFIRMED` reservations (triggers + transactional stop). A licence that is over counts as not verified |
| `INV-22` | Stored timestamps UTC (`timestamptz`); opening/duty/expiry dates evaluated in `Asia/Baghdad` by functions of the database (`timezone = 'UTC'` on the connection planned) |
| `INV-23` | Pack quantities positive integers (0 only on collected/transferred); IQD prices non-negative integers (no prices yet, #93) |
| `INV-24` | No B2B self-offers or self-answers (`CHECK (buyer_pharmacy_id <> seller_pharmacy_id)`). *Planned* #93 |
| `INV-25` | Request lines immutable after leaving `DRAFT` (trigger). Only exception: the text of a typed name is deleted after `P-69` days |
| `INV-26` | Request location cell immutable after `OPEN`; radius only grows, in `P-02a` steps, <= `P-02b` times. *Planned* #87 |
| `INV-27` | All lines of a reservation belong to one request, and its one pharmacy has a current positive response for each for exactly that product. Its patient is the request's (composite FKs + trigger) |
| `INV-28` ⚡ | Reservations creatable only at `VERIFIED`, open/on-duty pharmacies (`reservation_at_active` with `FOR SHARE`, then `reservation_at_open`; triggers run in the order of their names) |
| `INV-29` ⚡ | Patient has <= `P-07` requests in `OPEN` or `SATISFIED` (excl. reopened under `FR-REQ-045`) and <= `P-09` active reservations (`kernel.lock_patient` + triggers `request_few_open`, `reservation_few_active`) |
| `INV-30` | Never broadcast a request to a pharmacy where a staff member has the patient's verified phone number. *Planned* #89 (`phone_bidx` exclusion) |
| `INV-31` | Zero records > `P-19` (90 d), operational or audit, linkable to a patient account, except its own sanctions, consents and accepted terms. *Planned* #62 (retention + daily key destruction) |

## Configuration Parameters (`apps/api/src/shared-kernel/parameters.ts`, `SRS Appendix B`)

DB-versioned today, with their names in `PARAMETER_IDS`: `P-03`–`P-05`, `P-06`–`P-09`, `P-10a`, `P-10b`, `P-11`, `P-18a`, `P-22`, `P-23`, `P-27`, `P-34`, `P-35`, `P-44`, `P-45`, `P-53`, `P-63`, `P-66`–`P-69`, `P-71`.
Hardcoded constants awaiting `administration` migration: `P-29` (30d patient session), `P-36` (invitation hours), `P-42` (6-char pickup code).
Still to enforce for the Pilot: `P-06s`, `P-18b/d`, `P-19`, `P-41`, `P-46`, `P-60`, `P-61`.

## Cryptography, Channels, Clinical Safety & Dual Review

- **Envelope encryption & blind indexes (`ADR-0015`, `INV-15`; planned, #56, #89):** Encrypt patient phones, Pilot pickup codes, and optional first names with AES-256-GCM using memory-wrapped DEKs and keyed HMAC-SHA256 blind indexes (`_bidx` / `_mac`) — never store plaintext pickup codes in Pilot.
- **Unlisted typed medicines (`ADR-0026`):** Reject blocked controlled names/brands (Latin, Arabic, Kurdish) and contact patterns (phones, URLs, emails, handles); purge text after `P-69` days; exclude from audit records, logs, push payloads, and research exports.
- **Web Push (`ADR-0020`; built: staff; the rest is #44):** Only to hosts of `push-services.ts` (`T-26`); a push holds a kind, the number of the pharmacy and a receipt token, and MUST NEVER name a medicine (`FR-NOT-021`). None in production before #56.
- **Secrets:** Secrets (invitations/recovery) sit after `#` in URLs, are shown once, and are stored hashed.
- **Allowlisted telemetry (`NFR-OBS-06`):** Logs accept only `apps/api/src/app/logging/log-line.ts` fields; never log names, medicines, codes, phones, coordinates/H3, or pharmacy IDs. Another field is dropped, but nothing can see a name inside `msg`: write a fixed text, `this.logger.error({ msg, err: failureOf(error) })`.
- **Medicines (`ADR-0024`, `ADR-0027`, `NFR-SAF-03`):** Update catalogue strictly via `pnpm medicines:update` and `pnpm medicines:names`; pharmacist verification is mandatory before real-patient exposure; never advise doses or substitutes.
- **Dual-author review (`NFR-ORG-12`) & `ActingContext`:** Changes to sign-in, audit, consent, retention, or research export require both authors' review before merge. `ActingContext` (`apps/api/src/app/audit/acting.ts`) MUST always be bound as one singleton (`useExisting`): a second one knows nobody, and the audit triggers then refuse every change.
