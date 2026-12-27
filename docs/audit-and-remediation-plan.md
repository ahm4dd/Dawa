# Senior Staff Engineer Technical Audit & Remediation Plan

**Date:** 2026-12-27  
**Audited baselines:** [`SRS.md`](SRS.md) (`SRS-DAWA` v0.6.3), [`SAD.md`](SAD.md) (`SAD-DAWA` v0.5.8 / updated to v0.5.9 in Workstream 0), [`adr/`](adr/README.md) (`ADR-0001`–`ADR-0028`), [`.agents/rules/`](../.agents/README.md), [`docs/standards/`](standards/architecture.md), `apps/api`, `apps/web`, `packages/*`, `.github/*`, and local reference repositories `scmp401-2026-team-sigma/` and `nestjs-boilerplate/`.  
**Verification boundary:** This document records a static read-only audit of code, SQL migrations, specifications, configurations, and tests on `develop` (baseline `6493659`, reconciled to `8cc59cc` after `#128` and `#134`). No runtime tests or builds were mutated during the audit itself; live checks run after each remediation workstream.

---

## Executive Verdict

### Is Dawa shallow and lacking?

**In core database and CI engineering craft: No.** In several hard areas, Dawa already matches or exceeds `nestjs-boilerplate` and parts of `scmp401-2026-team-sigma`:
- **Database-first invariant enforcement:** PostgreSQL triggers (`kernel.allowed_transition`, `INV-04`, `INV-05`, `INV-08`, `INV-09`, `INV-16`, `INV-17`, `INV-21`, `INV-25`), trigger-enforced daily-keyed HMAC pseudonymised audit records (`INV-14`), dual embedded PGlite + PostgreSQL 18 integration and race tests ([`race.spec.ts`](../apps/api/src/__tests__/race.spec.ts)), and migration upgrade tests ([`upgrade.spec.ts`](../apps/api/src/__tests__/upgrade.spec.ts)).
- **Supply-chain and CI hygiene:** SHA-pinned GitHub Actions ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)), `gitleaks` whole-history secret scanning, `actionlint`, `shellcheck`, and pnpm supply-chain controls (`minimumReleaseAge: 1440`, `blockExoticSubdeps`, `strictDepBuilds` in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml)).
- **Trilingual RTL visual verification:** Playwright E2E suites sharded 4-way across Kurdish (`ckb`), Arabic (`ar`), and English (`en`), verifying rendered pixel contrast, 320 px / 200% text reflow, and 44 px touch targets ([`comfort.spec.ts`](../apps/web/e2e/comfort.spec.ts)).
- **Clean hexagonal showcase modules:** [`discovery`](../apps/api/src/modules/discovery/domain/aggregates/request.ts), [`reservation`](../apps/api/src/modules/reservation/domain/aggregates/reservation.ts) (`#128`), and [`pharmacy`](../apps/api/src/modules/pharmacy/domain/aggregates/pharmacy.ts) (`#134`) use pure TypeScript aggregates, single-use-case command handlers, and CQRS read queries.

**In Pilot specification completeness, architectural consistency, test-pyramid balance, production hardening, and agent-rule depth: Yes — significant gaps exist.**
1. **Incomplete Pilot scope:** [`SRS.md`](SRS.md) Appendix F defines **168 Pilot FRs** (36 Prototype + 82 Pilot Built + 50 Pilot by script/hand) for Launch Gate 1 (`G1-06`), and **255 / 264 FRs** total under `CR-35`. Only ~35–40% of the Pilot scope is built. **4 of the 11 SAD bounded contexts do not exist** (`notification`, `trust`, `research`, `redistribution`), alongside no `ROLE=worker` process, `pg-boss`, Web Push, PWA/Service Worker/offline storage, OpenTelemetry metrics/Sentry, or production `Dockerfile`.
2. **Half-finished architecture refactor (Issue 105):** While `discovery`, `reservation`, and `pharmacy` (except `StaffService`) now have aggregates and command handlers, `StaffService`, `catalogue`, `demo`, `administration`, `identity`, and `audit` still use multi-method services; `identity` and `audit` remain flat-structured, exempt in [`apps/api/.dependency-cruiser.mjs`](../apps/api/.dependency-cruiser.mjs), and bypass `@Answers()` response validation alongside `StaffController`.
3. **Concrete P0/P1 defects and security flaws:** Missing DB checks for `INV-27`, unenforced reservation deadlines (`confirm_by`/`expires_at`), plaintext pickup codes with no `P-27` lookup throttle, a global lock-order violation in [`ReserveHandler`](../apps/api/src/modules/reservation/application/commands/reserve.handler.ts#L31-L55), Node `new Date()`/`Date.now()` clock usage in `identity` & `RecentlyConfirmedGuard`, infinite redirect loop for `researcher` / 0-pharmacy `staff`, zero React error boundaries, Mantine `DirectionProvider` RTL desync on runtime language switch, broken `--ink-soft` CSS transitions, unguarded SSE DoS exposure, relaxed CSP (`'unsafe-inline'`, `frame-ancestors 'self'`), and superuser/table-owner DB connections.
4. **Test pyramid gap:** **Zero** unit tests for `application/` command handlers/services (only 1 query spec); **zero** React component/RTL/MSW/axe tests; Vitest coverage ignores everything outside `domain/` and `settings.ts` (violating `NFR-MNT-02`; for `apps/api` done with issue 139).
5. **Shallower agent rules:** Dawa's 8 rules (~212 lines) vs `scmp401`'s 9 rules (~940 lines + `.agents/skills/` + `.agents/ignore`) omitted API pipeline order, RFC 9457 field `errors[]`, `Cache-Control: no-store`, RFC 8785 canonical idempotency hashing, least-privilege DB roles, `drizzle` oxlint safety rules, and frontend component testing rules.

### Reference Benchmark Scorecard (1–5)

| Dimension | Dawa (Baseline) | `scmp401-2026-team-sigma` | `nestjs-boilerplate` |
|---|---:|---:|---:|
| Spec Completeness (vs SRS Pilot Gate `G1-06`) | 2.0 | — | — |
| Agent Governance & Rule Depth | 3.5 | 5.0 | 4.0 |
| DDD / Hexagonal Consistency | 3.0 | 5.0 | 4.5 |
| Database Invariants, Roles & Migrations | 3.5 | 5.0 | 2.5 |
| Web API, Contracts, RFC 9457 & OpenAPI | 3.5 | 5.0 | 4.5 |
| Backend Testing & Coverage Gates | 3.5 | 5.0 | 4.0 |
| Frontend Architecture, PWA & Testing | 3.0 | 4.5 | 4.5 |
| CI, Supply-Chain & Security Tooling | 4.5 | 4.5 | 3.0 |
| Production Packaging & Observability | 1.5 | 2.5 | 4.0 |

---

## Part 1 — Specification Deviation & Pilot Completeness Audit

### 1.1 Dual-Bar Scope Matrix ([`SRS.md`](SRS.md) Appendix F)

| Bar | Requirement Count | Meaning |
|---|---:|---|
| **Pilot Launch Gate (`G1-06`)** | **168 FRs** (36 Prototype + 82 Pilot Built + 50 Pilot Script/Hand) | Must work end-to-end and pass Gate 1 (`G1-01`–`G1-12`) under Appendix F.3/F.4 Pilot reductions before real users join. |
| **CR-35 Full Build Scope** | **255 / 264 FRs** (Pilot 168 + Public Launch 51 + B2B switched-off 36) | Everything in F.2 except **Later or optional** (9 FRs: Telegram `FR-PHA-034`, `FR-PHA-035`, `FR-RSP-008`, `FR-NOT-002`, `FR-NOT-006`…`FR-NOT-008`, barcode `FR-CAT-013`, device fingerprint limits `FR-ABU-006`). |

> **Release Milestones Quick Reference (`SRS Appendix F` & `SAD §20`):**
> - **Prototype (`36 FRs`):** Demo/invented pharmacies, single medicine, `AVAILABLE`/`UNAVAILABLE` answers, open-page notices only.
> - **Pilot Gate 1 (`168 FRs`, frozen 28 Mar):** Full patient/pharmacy Pilot flow (up to 5 medicines, typed unlisted names `CR-36`, `PARTIAL`/`ALTERNATIVE`, enforced reservation deadlines `LAPSED`/`EXPIRED`, encrypted/HMAC pickup codes, `pg-boss` `ROLE=worker`, Web Push receipts + offline PWA active reservation, `notification`/`trust`/`research` modules, least-privilege DB roles); **reduced/off per F.3/F.4:** no patient location/H3/PostGIS/distance bands, no SMS/WhatsApp OTP, no file uploads, no distributed tracing, B2B `redistribution` off.
> - **Full `CR-35` Build (`255 FRs`):** Adds `+51` Public Launch (`R1-L`) FRs (H3/PostGIS location + map, phone OTP + Argon2id/TOTP, self-registration/uploads, full admin UI, audit hash-chain anchor) and `+36` B2B `redistribution` FRs (`B2B-OFF` until `D-11`). Cut order if time runs tight before pilot freeze (`SAD §20.1`): drop `(1)` B2B → `(2)` Map/location → `(3)` Phone OTP, keeping all `168` Pilot FRs intact.

### 1.2 Bounded Contexts & Infrastructure vs [`SAD.md`](SAD.md)

| SAD Component / Module | Pilot Required? | Current Status |
|---|---|---|
| `identity` | Yes | Partial — pilot invitations + WebAuthn passkeys + 5 roles built; flat folders, missing consent/export/deletion/admin suspension |
| `pharmacy` | Yes | Partial — pause, opening calendar, CLI licences, staff roster built; missing legal/trade names, syndicate no., `PENDING_CHANGE`, push target health, owner screens |
| `catalogue` | Yes | Partial — KMCA import + trigram/brand search + controlled block built; missing Rx/OTC, cold-chain, pack size, `EquivalenceGroup`, recalls, CSV/admin CRUD, pharmacist confirmation gate (`NFR-SAF-03`) |
| `discovery` | Yes | Partial — multi-line ask, broadcast, full/unavailable answers, amend, close, request expiry built; missing `PARTIAL`/`ALTERNATIVE`, typed unlisted names (`CR-36`), cancel, duplicate request, Rx/emergency notices, Issue 92 `P-11` fix |
| `reservation` | Yes | Partial — reserve, confirm, decline, cancel, plaintext pickup lookup/collect built; missing deadlines (`LAPSED`/`EXPIRED`), `NOT_DISPENSED`, pharmacy cancel, partial collect, encrypted/HMAC codes, `P-27` lookup throttle, `FR-RES-024`, `P-09` quota |
| `administration` | Yes | Minimal CLI-only integer params (11 of ~70 Appendix B params); missing feature flags (`FR-ADM-030`), emergency text `P-41`, recalls (`FR-ADM-040`, `042`, `044`), ops dashboard (`FR-ADM-008`), admin/patient suspension (`FR-ADM-007`) |
| `audit` | Yes | Partial — append-only triggers + daily HMAC keys + CLI CSV export; missing DB role separation (`FR-AUD-003`/`NFR-SEC-09`), `P-19` key deletion blocked by trigger |
| `notification` | **Yes (Critical)** | **Absent** — no `notify` schema/module, no Web Push VAPID, no delivery receipts (`FR-NOT-015`), no opening-time check alert, no patient discreet push |
| `trust` (`packages/abuse-policy`) | **Yes (Critical)** | **Absent** — no `trust` schema/module, no quotas (`P-06`..`P-09`, `P-53`, `INV-29`), no reports/sanctions (`FR-ABU-021`..`FR-ABU-040`), no TS `tools/leakage-sim` |
| `research` | **Yes (Critical)** | **Absent** — no `research` schema/module, no opt-in/withdrawal consent (`FR-RSH-001`..`004`), no pseudonymised CSV/JSON export + manifest (`FR-RSH-010`..`014`) |
| `redistribution` (B2B) | No (`B2B-OFF`) | Absent — built last per CR-35, switched off until written authority confirmation (`D-11`) |
| `ROLE=worker` + `pg-boss` | **Yes (`SAD §20.2`)** | **Absent** — 3 in-process `setTimeout(10_000)` loops run inside every API & CLI boot |
| PWA + Service Worker + Offline | **Yes (`NFR-REL-07`, `NFR-PORT-02`)** | **Absent** — no `vite-plugin-pwa`, no manifest, no Workbox SW, no IndexedDB active reservation cache |
| Observability (OTel + Sentry) | **Yes (`F.4`, `NFR-OBS-*`)** | **Mostly absent** — allowlisted Pino JSON logs exist, but zero OTel metrics, zero Sentry, zero `/v1/client-reports`, missing `span_id`/`event`/`role`/`version` |
| `Dockerfile` + Least-Privilege DB Roles | **Yes (`NFR-PORT-04`, `NFR-SEC-09`)** | **Absent** — dev-only `docker-compose.yml`, single table-owner/superuser connection |

### 1.3 Pilot-Blocking Functional Gap Checklist (Gate `G1-06`)

- **Reservations (`RES`):** `FR-RES-010` / `FR-RES-015` / `NFR-PERF-06` (`confirm_by` → `LAPSED` + reopen; `expires_at` → `EXPIRED` + release); `FR-RES-005` / `INV-15` / `FR-RES-021` (AES-256-GCM + HMAC pickup code + `P-27` 5/15m throttle); `FR-RES-002` / `FR-RES-003` (partial qty + explicit alternative acceptance); `FR-RES-012` / `INV-29` (`P-09` max 3 active reservations); `FR-RES-014` (`P-44` 20m expiry reminder); `FR-RES-019` / `FR-RES-020` / `FR-RES-022` / `FR-RES-023` (partial collect, pharmacy cancel, `NOT_DISPENSED`, took nothing); `FR-RES-024` (show confirmed packs already held); `FR-RES-011` (live countdowns).
- **Discovery & Responses (`REQ`, `RSP`):** `FR-RSP-002` / `FR-RSP-003` (`PARTIAL`, `ALTERNATIVE`, bulk all/none UI); `FR-RSP-005` (channel + latency); `FR-REQ-017` / `FR-RSP-014` / `ADR-0026` (`CR-36` typed unlisted names, `P-68`, `P-69`, `P-70`, 3-script controlled block + contact filter, daily review per `FR-CAT-021` F.3); `FR-REQ-015` / `FR-REQ-016` / `FR-REQ-040` (duplicate request, Rx + `P-41` emergency notice, patient cancel); `FR-RSP-021` / `FR-RSP-024` (real trade names replacing `"Demo Pharmacy {n}"`, lifetime `P-11` cap for Issue 92).
- **Notifications (`NOT`, `PHA`):** `FR-NOT-001`, `FR-NOT-003`…`005`, `FR-NOT-011`…`015`, `FR-NOT-020`, `FR-NOT-021`, `FR-NOT-032` + `FR-PHA-037`, `FR-PHA-038` (VAPID Web Push, delivery receipts within `P-61`, backoff retries `P-45`, permanent-failure owner warning, opening-time check alert, dashboard-only fallback, discreet patient push coalesced `P-46`, pre-send stale discard).
- **Abuse & Leakage Controls (`ABU`):** `FR-ABU-001`…`004`, `FR-ABU-021`, `FR-ABU-030`, `FR-ABU-031`, `FR-ABU-033`, `FR-ABU-034`, `FR-ABU-040` (`P-06`, `P-07`, `P-08`, `P-53`, auto-flags `P-55`..`P-57`, reports, sanctions + notifications + lift).
- **Catalogue, Pharmacy, Accounts & Admin (`CAT`, `PHA`, `ACC`, `ADM`):** `FR-CAT-001`…`004`, `FR-CAT-006`…`008`, `FR-CAT-014` (`EquivalenceGroup`, Rx/cold-chain/pack, history, admin CRUD/CSV, `NFR-SAF-03` pharmacist verification); `FR-ADM-040`, `FR-ADM-042`, `FR-ADM-044` (recalls + pickup batch ack + retrospective warning); `FR-PHA-001`, `FR-PHA-006`, `FR-PHA-008`…`010`, `FR-PHA-018`, `FR-PHA-033` (legal/trade names, syndicate no., `PENDING_CHANGE`, owner notices, `P-34` warning, deactivation, contact edit, owner transfer); `FR-ACC-021`…`023`, `FR-ADM-007`, `FR-ADM-008`, `FR-ADM-024`, `FR-ADM-030` (patient JSON export/deletion, admin/patient suspension, ops dashboard, `P-41` text, feature flags).
- **Research & Retention (`RSH`, `AUD`, `NFR-PRIV-05`):** `FR-RSH-001`…`004`, `FR-RSH-010`…`014`, `FR-RSH-020`…`023` (opt-in/withdrawal consents, consented CSV+JSON export + manifest + `NFR-PRIV-08` coarsening, offline TS leakage simulator); `FR-AUD-006` / `INV-31` / `NFR-PRIV-05` (rehearsed end-of-pilot deletion + `P-69` typed-name purge).

### 1.4 Invariants (`INV-01`–`INV-31`) & ADRs (`ADR-0001`–`ADR-0028`) Compliance Summary

- **Fully enforced in DB & API (11):** `INV-02`, `INV-04`, `INV-05`, `INV-08` (missing `LAPSED`/`EXPIRED`/`NOT_DISPENSED`/`PENDING_CHANGE` states), `INV-16`, `INV-17` (missing `phone_bidx`/`staff_linked`), `INV-21`, `INV-23`, `INV-25`, `INV-28` (relies on alphabetical trigger order).
- **Partially enforced or buggy (11):** `INV-01` (pause in JS only, no push health), `INV-03` (`StaffController` lacks `@Answers`, no typed names), `INV-06` (`ReservationService` uses `new Date()`, deadlines unchecked), `INV-07` (trigger misses `answer_until > now()` on `UPDATE`; `CloseRequestHandler` doesn't close `answer_until`), `INV-09` (no typed-name blocklist or recalls), `INV-11` (`P-11` Issue 92 lifetime leak; `markShown` outside tx), `INV-14` (missing triggers on `broadcast`/`response`/`reservation_line`/`product`, no DB role isolation), `INV-15` (plaintext pickup codes, no `P-27` throttle), `INV-18` (no legal name/location columns), `INV-22` (DB connection doesn't set `timezone = 'UTC'`), **`INV-27` (DB trigger bug: `line_matches_response()` does not verify `NEW.product_id = request_line.product_id`, and `reservation` lacks composite FK `(request_id, patient_id)`)**.
- **Not yet implemented (9):** `INV-10`, `INV-12`, `INV-13`, `INV-19`, `INV-24` (`B2B-OFF` / recall), `INV-20` (`notification`), `INV-26` (H3/radius `R1-L`), `INV-29` (`trust` quotas), `INV-30` (`phone_bidx` exclusion), `INV-31` (retention/key destruction).
- **ADR Governance:** Only `ADR-0001` is `Accepted`; `ADR-0002`–`ADR-0028` remain `Proposed`. Implemented today (fully or partially): `0002`, `0003`, `0004`, `0007`, `0008`, `0009` (single-origin dev mode), `0012`, `0013` (without PWA/SW/offline), `0014`, `0016` (pilot append-only triggers only), `0022`, `0023`, `0024`, `0025`, `0027`, `0028`. Not yet implemented: `0005`, `0006` (reservations), `0010`, `0011`, `0015`, `0017`, `0018`, `0019` (metrics/tracing/Sentry), `0020`, `0021` (OTP/TOTP), `0026`.

### 1.5 Spec & Document Contradictions Register

**A. Editorial fixes applied in Workstream 0 (no requirement change):**
- `SAD.md` header (`v0.6.1` → `v0.6.3`), §1.2 & Appendix B (`v0.5.1` → `v0.6.3`), §1.4 diagram (`ADR-0001…0028`, `CR-01…CR-36`), §21.7 (`28 ADRs`), §22 (`ADR-0028` added), `docs/README.md`, `ADR-0007` (`31` invariants), and `ADR-0028` (`.agents/ignore` + `.agents/skills/`).

**B. Normative contradictions / decisions requiring human author & supervisor sign-off (not altered silently):**
1. **`FR-REQ-043`/`FR-REQ-044` vs `INV-07`/`FR-RSP-011` (`SATISFIED` amendment leak):** `FR-REQ-044` silently accepts new responses while `request.state = 'SATISFIED'`, whereas `INV-07`/`FR-RSP-011` allows response amendments only when `request.state = 'OPEN'`. A pharmacy amending a response during `SATISFIED` receives a rejection while its broadcast is still open, leaking reservation status. **Recommended CR:** allow silent amendment during `OPEN` or `SATISFIED` while `answer_until > now()` and unreserved at that pharmacy.
2. **ADR acceptance & overdue `NFR-ORG-12` review:** `ADR-0002`–`ADR-0028` must be reviewed (`G1-01`), and both authors must complete the overdue `NFR-ORG-12` code review of `identity` and `audit`.
3. **Rate-limit storage (`ADR-0004` / `SAD §13.8` vs `ADR-0025`):** Reconcile in-memory `@nestjs/throttler` (`ADR-0025`) with PostgreSQL `UNLOGGED` throttler storage (`SAD §13.8`) so multi-instance deployments remain stateless (`NFR-CAP-02`).
4. **Open Issue 92 (`INV-11` / `FR-RSP-024`):** Cap revealed pharmacies to `P-11` across the **entire request lifetime** (pinning the `P-11` shown pharmacies), prioritising open pharmacies and uncovered lines.
5. **`FR-CAT-021` (F.2 `R1-L` vs F.3 Pilot daily script)** and **`NFR-USE-02` (`CR-32` multi-line vs F.4 1-medicine)** stage wording alignment in [`SRS.md`](SRS.md).
6. **Auto-refreshing staff board vs `NFR-SEC-10` 12h idle timeout**, and `IdentityModule` per-role session TTL cleanup.

---

## Part 2 — Concrete Bugs, Security Flaws & Concurrency Hazards

### 2.1 Backend & Database Defects (`apps/api`, `packages/database`, `packages/contracts`)

| Sev | Defect | Location | Impact |
|---|---|---|---|
| **P0** | **`INV-27` DB trigger & FK gap:** `reservation.line_matches_response()` does not verify `NEW.product_id = request_line.product_id`; `reservation.reservation` lacks composite FK `(request_id, patient_id)`. | [`0013_several_medicines.sql`](../packages/database/migrations/0013_several_medicines.sql#L169-L181), [`0001_requests_and_reservations.sql`](../packages/database/migrations/0001_requests_and_reservations.sql#L97-L112) | DB permits reserving the wrong product or another patient's request. |
| **P0** | **Reservation deadlines unenforced:** `confirm()` skips `confirm_by > now()`, `findByCode()`/`collect()` skip `expires_at > now()`, no `LAPSED`/`EXPIRED` sweeper or delayed job exists. | [`drizzle-reservation.repository.ts`](../apps/api/src/modules/reservation/infrastructure/repositories/drizzle-reservation.repository.ts#L169-L217) | Holds never expire; violates `FR-RES-010`, `FR-RES-015`, `NFR-PERF-06`. |
| **P0** | **Plaintext pickup codes & no `P-27` throttle:** Codes stored as plaintext `text`; `POST /pickup-lookup` has no `5 / 15m / staff` rate limit. | [`0001_requests_and_reservations.sql`](../packages/database/migrations/0001_requests_and_reservations.sql#L103-L104), [`pharmacy-reservation.controller.ts`](../apps/api/src/modules/reservation/interface/controllers/pharmacy-reservation.controller.ts) | Violates `INV-15`, `ADR-0015`, `FR-RES-021`. |
| **P0** | **Global lock-order violation (deadlock hazard):** `ReserveHandler.execute()` locks `request` (`takeOffers`) → inserts `reservation_line` (whose `inv09` trigger locks `catalogue.product FOR SHARE` last). | [`reserve.handler.ts`](../apps/api/src/modules/reservation/application/commands/reserve.handler.ts#L31-L55) | Violates `SAD §10.5` lock order (`product → … → request → … → pharmacy`); deadlocks with recalls. |
| **P0** | **Production CSP & HTTP regressions:** `style-src 'self' 'unsafe-inline'`, `frame-ancestors 'self'` in prod, missing COOP / Trusted Types / `Permissions-Policy` / `Cache-Control: no-store`, and `bodyLimit: 16KB` below `newPasskey`'s `24KB` contract max. | [`create-app.ts`](../apps/api/src/create-app.ts#L17-L44), [`identity.ts`](../packages/contracts/src/identity.ts#L55-L65) | Fails `NFR-SEC-01`/`11`, `SAD §13.8`, and risks breaking large WebAuthn attestations. |
| **P1** | **Node wall-clock (`new Date()`/`Date.now()`) used instead of DB `Time.now()`** in `identity` (`InvitationService`, `SignIn`, `SessionAuthentication`) and `RecentlyConfirmedGuard`, plus missing `timezone = 'UTC'` & `lock_timeout` in DB client. | [`sign-in.ts`](../apps/api/src/modules/identity/application/services/sign-in.ts#L91), [`recently-confirmed.guard.ts`](../apps/api/src/app/access/recently-confirmed.guard.ts#L14), [`client.ts`](../packages/database/src/client.ts#L154-L185) | Clock skew breaks SQL `now()` invariants (`Rule 03`, `NFR-REL-06`, `INV-22`). |
| **P1** | **Unbounded SSE DoS & all-device sign-out bug:** Zero per-session stream limit (≤3), zero per-instance cap, zero idle timeout, no `retry` hint on shutdown; `SignIn.endPlace` broadcasts `signed-out <accountId>`, disconnecting all devices instead of one session. | [`live.service.ts`](../apps/api/src/app/live/live.service.ts#L94-L109), [`sign-in.ts`](../apps/api/src/modules/identity/application/services/sign-in.ts#L99) | Connection-exhaustion DoS (`SAD T-16`) + broken single-device revocation. |
| **P1** | **Direct `node:crypto` (`randomInt`) in `application/`:** `ReserveHandler`, `SubmitRequestHandler`, and `InvitationService` import `node:crypto` directly instead of a `Random` port. | [`reserve.handler.ts`](../apps/api/src/modules/reservation/application/commands/reserve.handler.ts#L1) | Prevents deterministic unit testing without mocking Node internals. |
| **P1** | **Multi-pharmacy staff removal revokes unrelated invitations:** `withdrawInvitationsOf(accountId)` revokes open invitations issued by that user across all pharmacies. | [`staff.service.ts`](../apps/api/src/modules/pharmacy/application/services/staff.service.ts#L61), [`drizzle-account.repository.ts`](../apps/api/src/modules/identity/infrastructure/repositories/drizzle-account.repository.ts#L103-L114) | Breaks multi-pharmacy owners/staff (`FR-PHA-031`, `032`). |
| **P1** | **`CloseRequestHandler` & `INV-07` `answer_until` gap:** `CloseRequestHandler` doesn't update `broadcast.answer_until = now()`; `response_replaceable` trigger omits `answer_until > now()` on `UPDATE`. | [`close-request.handler.ts`](../apps/api/src/modules/discovery/application/commands/close-request.handler.ts#L19-L31), [`0013_several_medicines.sql`](../packages/database/migrations/0013_several_medicines.sql#L148-L166) | Diverges from `SAD §10.4` & `INV-07`. |
| **P1** | **Silent pool errors & uncaught `LISTEN` crash:** `pool.on('error', () => {})` swallows errors; `client.on('error', (e) => { throw e })` crashes Node directly. | [`client.ts`](../packages/database/src/client.ts#L183-L196) | Unplanned crashes & invisible pool degradation. |
| **P1** | **Incomplete `ProblemFilter` DB map & non-canonical `@Once()` hash:** 10+ DB rules (`INV-04`, `05`, `07`, `08`, `15`, `17`, `18`, `25`, `27`, `NFR-PERF-06`) fall through to `500`; `Repeats` hashes `JSON.stringify([address, body])` (key-order sensitive). | [`problem.filter.ts`](../apps/api/src/app/errors/problem.filter.ts#L58-L67), [`repeats.ts`](../apps/api/src/app/commands/repeats.ts#L31) | Race rejections surface as 500s; valid retries with reordered keys get `422`. |
| **P1** | **Broken `dependency-cruiser` regex + raw SQL cross-module read:** `domain-is-plain-typescript` uses unbound `$1`; `DrizzleAuditTrail` queries `identity.account` in raw SQL; `identity/index.ts` & `pharmacy/index.ts` export `interface/` files. | [`.dependency-cruiser.mjs`](../apps/api/.dependency-cruiser.mjs#L75-L81), [`drizzle-audit-trail.ts`](../apps/api/src/modules/audit/infrastructure/repositories/drizzle-audit-trail.ts#L48-L55) | Architecture fitness check `FF-01` has silent blind spots. |
| **P2** | **CLI & startup hazards:** `openCommand()` boots full `AppModule` (starting `LISTEN`, 3 clocks, ~4k-row `ListImport`); `invite-administrator.ts` lacks `try/finally { await app.close() }`; `openDatabase()` runs `migrate()` on every boot; `NODE_ENV` defaults to `'development'` (typo bypasses prod checks). | [`open-command.ts`](../apps/api/src/cli/open-command.ts#L10-L16), [`invite-administrator.ts`](../apps/api/src/cli/invite-administrator.ts#L12-L18), [`settings.ts`](../apps/api/src/app/config/settings.ts#L15) | Fragile CLI ops & risky multi-instance rollouts. |
| **P2** | **`GET /v1/requests` mutates `shown_at` outside a transaction** using `IN (SELECT ... FOR UPDATE)` (non-deterministic lock order), and `drizzle-catalogue.repository.ts:54` fetches the entire `controlled_name` table per search. | [`drizzle-request-reader.ts`](../apps/api/src/modules/discovery/infrastructure/repositories/drizzle-request-reader.ts#L90-L108), [`drizzle-catalogue.repository.ts`](../apps/api/src/modules/catalogue/infrastructure/repositories/drizzle-catalogue.repository.ts#L54-L56) | Deadlock risk on concurrent polls + unnecessary search DB load. |

### 2.2 Frontend & i18n Defects (`apps/web`, `packages/i18n`)

| Sev | Defect | Location | Impact |
|---|---|---|---|
| **P0** | **Infinite redirect loop for `researcher` or 0-pharmacy `staff`:** `homeOf()` returns `'/'`, and `FirstPage` at `'/'` renders `<Navigate to={homeOf(person)} replace />`. | [`session.ts`](../apps/web/src/lib/session.ts#L42-L47), [`router.tsx`](../apps/web/src/app/router.tsx#L64-L68) | Infinite client redirect loop. |
| **P0** | **Zero Error Boundaries or Router Error Fallbacks:** No React `ErrorBoundary` and no `defaultErrorComponent`. | [`main.tsx`](../apps/web/src/main.tsx#L50-L58), [`router.tsx`](../apps/web/src/app/router.tsx#L227-L237) | Blank white screen on any render throw or Zod parse mismatch. |
| **P0** | **`JoinPage` module-level `#code` extraction + `URIError` crash:** `const given = takeCode()` runs once at module load, and malformed `%` encoding crashes the lazy chunk permanently. | [`join-page.tsx`](../apps/web/src/features/account/pages/join-page.tsx#L25-L41) | Breaks SPA `/join#CODE` navigation and crashes onboarding. |
| **P1** | **Mantine `DirectionProvider` RTL desync on runtime language switch:** `setLanguage()` mutates `<html dir>` without updating Mantine's `useDirection().setDirection()`. | [`main.tsx`](../apps/web/src/main.tsx#L51), [`i18n.ts`](../apps/web/src/lib/i18n.ts#L55-L59) | Menus/drawers/switches keep stale LTR/RTL layout after switching language. |
| **P1** | **Invalid CSS timing functions using `--ink-soft` (color) instead of `--soft` (easing):** dropped by browsers. | [`layout.css`](../apps/web/src/theme/layout.css#L127) | Broken transitions/animations at lines 127, 179, and 444. |
| **P1** | **Stale pack count in `AskDock`:** `Dock` is not keyed by `kept.id` when switching medicine strengths directly. | [`ask-dock.tsx`](../apps/web/src/features/patient/components/ask-dock.tsx#L35-L42) | Patient can submit wrong pack quantity. |
| **P1** | **SSE 2s reconnect storm + blanket `invalidateQueries()`:** Fixed 2s loop forever with no backoff or `SharedWorker` `onerror`, invalidating all queries on every tick. | [`live-source.ts`](../apps/web/src/lib/live-source.ts#L40-L44), [`use-live.ts`](../apps/web/src/hooks/use-live.ts#L18-L55) | Reconnect storm during outages + redundant refetches. |
| **P1** | **Hardcoded demo pharmacy names & invented-data notice:** `t('pharmacy.name', { number })` (`"Demo Pharmacy {n}"`) and `t('pharmacy.invented')` rendered everywhere. | [`messages.ts`](../packages/i18n/src/messages.ts#L138), [`pharmacy-facts.tsx`](../apps/web/src/components/pharmacy-facts.tsx#L27) | Blocks real Pilot pharmacy display. |
| **P2** | **Rule 06 / i18n / budget gaps:** Hardcoded hex colors ([`qr-code.tsx`](../apps/web/src/components/qr-code.tsx#L24), [`parts.css`](../apps/web/src/theme/parts.css#L1194)); physical padding ([`layout.css`](../apps/web/src/theme/layout.css#L388), [`parts.css`](../apps/web/src/theme/parts.css#L305)); `post()` instead of `command()` in `use-account.ts`/`use-people.ts`; direct `kind === 'admin'` & missing `useMay('pharmacy.pause')` checks; missing loaders/error UI on Admin & Settings; unhandled clipboard rejection ([`issued-code.tsx`](../apps/web/src/components/people/issued-code.tsx#L37)); ICU plural bugs (`"1 pharmacies asked"` in [`messages.ts`](../packages/i18n/src/messages.ts#L447)); `chunkSizeWarningLimit: 700` vs ADR-0013 250 KB budget (`FF-06`). | Multiple (linked) | Violates Rule 06, `design.md`, `FF-06`, and `NFR-LOC-01`. |

---

## Part 3 — Benchmark Against `scmp401-2026-team-sigma` & `nestjs-boilerplate`

- **Agent governance:** Dawa's `.github/scripts/agents.mjs` (path & `pnpm` script verification + 60 KiB cap) and `.github/scripts/check-docs.py` are stronger than both references. However, `scmp401` is far more thorough in rule precision (`.agents/ignore`, `.agents/skills/`, dedicated frontend-testing rule, explicit request pipeline, RFC 9457 field `errors[]`, RFC 8785 canonical idempotency, DB least-privilege roles, `RangeError` vs `DomainError`, and ≥85% coverage across both `domain/` and `application/`). Workstream 0 adopts these strengths while preserving Dawa's healthcare/privacy rules and script checks.
- **Code & tooling parity gaps:** Missing Value Objects (`*.vo.ts`), remaining non-handler services (`StaffService`, `catalogue`, `administration`, `identity`, `audit`, `demo`), 0 backend handler unit tests + 0 React/RTL/MSW component tests, no `mock-factory.ts` / `domain-fixtures.ts`, no `drizzle` oxlint plugin (`enforce-update-with-where` / `enforce-delete-with-where`), no `stylelint` for CSS logical properties/tokens, no CodeQL SAST workflow, no interactive `/docs` Scalar endpoint, and no production `Dockerfile`.

---

## Part 4 — Phased Engineering Remediation Plan (Workstreams 0–6)

> **Execution policy:** `WS-0` through `WS-5` are required for **Pilot Launch Gate 1 (`G1-01`–`G1-12`)**. `WS-6` covers the post-Pilot `CR-35` (`R1-L` & `B2B-OFF`) build scope without endangering the Pilot freeze.

### WS-0 — Governance, Agent Rules Upgrade & Spec Reconciliation *(Current Workstream)*
- **Actions:** Save this document (`docs/audit-and-remediation-plan.md`); reconcile editorial drift in `docs/SAD.md`, `docs/README.md`, `docs/adr/0007-*`, and `docs/adr/0028-*`; add `.agents/ignore` + `.agents/skills/` + upgrade `.github/scripts/agents.mjs` & `agents.test.mjs`; upgrade `AGENTS.md`, `.agents/rules/00`–`07`, and add `.agents/rules/08-frontend-testing.md`; record normative CRs in §1.5 for human author/supervisor sign-off.
- **Verify:** `pnpm agents:sync && pnpm agents:check && node --test .github/scripts/agents.test.mjs && python3 .github/scripts/check-docs.py && pnpm format:check && pnpm lint`.

### WS-1 — Stop-the-Bleed: Fix All Existing P0/P1 Bugs & Security Flaws
- **Backend & DB:** Migration `0015` fixing `INV-27` (`line_matches_response` product check + `(request_id, patient_id)` FK), `INV-07` (`answer_until > now()` on `UPDATE` + `CloseRequestHandler`), `INV-01` pause trigger, and role-gated `audit.patient_key` deletion (`P-19`); fix `ReserveHandler.execute()` lock order (`product → request → pharmacy`); inject `Time` port into `identity` & `RecentlyConfirmedGuard` (`new Date()`/`Date.now()` removed); add `timezone = 'UTC'` + `SET LOCAL lock_timeout = '5s'` in `packages/database/src/client.ts`; fix pharmacy-scoped `withdrawInvitationsOf` + transactional `markShown()` + PG pool/`LISTEN` error handling; harden `create-app.ts` CSP/COOP/`no-store`/64 KiB `bodyLimit`, `settings.ts` strict `NODE_ENV`, SSE stream limits + per-session `signed-out`, `ProblemFilter` full DB rule map + `errors[]`, RFC 8785 `@Once()` hashing, and lightweight `CliModule`.
- **Frontend:** Fix `researcher`/0-pharmacy `homeOf()` infinite loop, root `ErrorBoundary` + `defaultErrorComponent`, `JoinPage` `useEffect` + `URIError` guard, Mantine `DirectionProvider` runtime sync, `--ink-soft` → `--soft` & logical CSS padding & token colors, `AskDock` `key={kept.id}`, SSE exponential backoff + scoped query invalidation, `useMay()` checks, `command()` for mutations, clipboard `try/catch`, and ICU plural strings.
- **Verify:** Failing regression test written first for each fix; `pnpm check && pnpm test:browser`.

### WS-2 — Close Architectural Debt (`Issue 105`) & Production Foundations
- **Actions:** Split `StaffService`, `catalogue`, `administration`, and `demo` into single-use-case command handlers + VOs (`PickupCode`, `LicenceNumber`); restructure `identity` & `audit` into standard hexagonal folders and migrate all legacy `input.ts` routes to Zod + `@Answers()` + `@Once()`; remove all `.dependency-cruiser.mjs` & `answers.spec.ts` exemptions, fix `$1` capture group, forbid `index.ts` exporting `interface/`, add `web-no-backend` + negative fixtures; replace `DrizzleAuditTrail` raw SQL cross-schema query with an `identity` port; inject `Random` port instead of `node:crypto` in `application/`; sync Drizzle schemas + `db:check-parity`. Provision least-privilege PostgreSQL roles (`migrator`, `app_api`, `app_worker`, `audit_retention`, `export_reader`) + `DatabaseRoleVerifier`; add `pg-boss` (`JobEnqueuer` port) + `ROLE=api|worker` entrypoint; add multi-stage production `Dockerfile` + `docker compose config` check; add `drizzle()` oxlint rules, `stylelint`, CodeQL SAST workflow, dev Scalar `/docs`, and `turbo.json` task deps.
- **Verify:** `pnpm check`, PG role-permission integration tests (`dawa_app_api` denied `UPDATE`/`DELETE` on `audit.*`), `docker build` smoke check for both `ROLE=api` and `ROLE=worker`.

### WS-3 — Core Pilot Functional Completeness (`RES`, `REQ`, `RSP`, `CAT`, `PHA`, `ADM`)
- **Actions:** Complete reservation deadlines (`confirm_by` → `LAPSED` + `FR-REQ-045` reopen; `expires_at` → `EXPIRED`; `P-44` reminder; delayed `pg-boss` jobs + sweeper + guarded SQL), `NOT_DISPENSED`, `CANCELLED_BY_PHARMACY`, partial collection, `FR-RES-024` promised-packs warning, `AES-256-GCM` + `HMAC-SHA256` pickup codes (`INV-15`), and `P-27` lookup throttle. Complete `PARTIAL` & `ALTERNATIVE` responses, bulk actions, typed unlisted medicines (`ADR-0026` / `CR-36`), patient cancel, duplicate request, Rx/`P-41` notices, and Issue 92 lifetime `P-11` cap (`INV-11`). Complete `EquivalenceGroup` ("any brand"), Rx/cold-chain/pack metadata, admin catalogue CRUD/CSV scripts + `NFR-SAF-03` pharmacist verification gate, `catalogue.recall` + pickup acknowledgement (`FR-ADM-040`/`042`/`044`), real pharmacy legal/trade names & `PENDING_CHANGE` & owner transfer & multi-pharmacy UI switcher, and `administration` flags / `P-41` / ops dashboard (`FR-ADM-008`).
- **Verify:** Named `INV-xx` & `FR-*` tests on PG 18, `pnpm openapi`, 3-language Playwright flows.

### WS-4 — Missing Pilot Bounded Contexts (`notification`, `trust`, `research`) & PWA Offline
- **Actions:** Build `notification` module (`notify` schema, `ChannelGateway` port, VAPID Web Push with SSRF domain allowlist, receipts `P-61`, opening-time check alert, backoff retries `P-45`, owner alert on broken targets, patient discreet push coalesced `P-46`). Build `trust` module (`trust` schema, pure-TS `packages/abuse-policy`, `P-06`/`P-07`/`P-08`/`P-09`/`P-53` quotas, `INV-29` `FOR UPDATE`, flags/reports/sanctions, PG `UNLOGGED` `@nestjs/throttler` store, isolated `tools/leakage-sim`). Build `research` module (`research` schema, separate patient & pharmacy consent/withdrawal, consented CSV+JSON export + manifest + `NFR-PRIV-08` coarsening), patient JSON export & account deletion (`FR-ACC-021`..`023`), and rehearsed end-of-pilot deletion + `P-69` typed-name purge. Add `vite-plugin-pwa`, Workbox SW, `manifest.webmanifest`, and IndexedDB offline active reservation (`NFR-REL-07`).
- **Verify:** Staging rehearsal export, overnight Web Push receipt test (`G1-09`), offline Playwright test, leakage-sim run.

### WS-5 — Testing Pyramid, All 8 Fitness Functions & Launch Gate 1 Hardening
- **Actions:** Add `mock-factory.ts` + `domain-fixtures.ts`, unit tests for every `application/commands/*.handler.ts`, `fast-check` property tests, and expand [`apps/api/vitest.config.mts`](../apps/api/vitest.config.mts) to **≥80% lines/branches on `domain/` + `application/` and ≥60% overall** (`NFR-MNT-02`; for `apps/api` done with issue 139). Add Vitest + Testing Library + MSW (`onUnhandledRequest: 'error'`) component tests in `apps/web`, `@axe-core/playwright`, WebKit/Firefox smoke runs, runtime language-switch & offline E2E specs. Enforce all 8 fitness functions (`FF-01`–`FF-08`, including `FF-04` test-name traceability & `FF-06` ≤250 KB compressed initial JS). Implement OTel metrics (14 metrics, ≤5,000 series), Sentry errors only, `/v1/client-reports`, sentinel redaction CI test (`NFR-OBS-06`), `docs/security/asvs-checklist.csv` (`NFR-SEC-01`), OWASP ZAP baseline, 2× pilot peak k6 load test, backup PITR restore drill (`G1-07`), and `docs/runbooks/` (`G1-12`).
- **Verify:** `pnpm check`, `pnpm test:browser`, k6/ZAP/restore evidence signed off for Gate `G1-01`–`G1-12`.

### WS-6 — Post-Pilot Horizon (`CR-35` Public Launch `R1-L` & `B2B-OFF`)
- **Actions (after Pilot freeze or on isolated branches):** PostGIS 3.6 + client `h3-js` snapping + radius expansion + MapLibre/self-hosted PMTiles (`ADR-0010`, `ADR-0018`); WhatsApp/SMS `OtpSender` + Turnstile + staff Argon2id/TOTP/recovery + `phone_bidx`/`staff_linked` (`INV-17`, `INV-30`, `ADR-0021`) + 3-origin SPA split (`ADR-0009`); full Admin self-registration/ClamAV/moderation/audit-sealer hash chain + GitHub anchor (`ADR-0016`) + OTel distributed tracing (`ADR-0019`) + digests + no-show restrictions; B2B `redistribution` module (`FR-B2B-001`…`044`, `INV-10`, `INV-12`, `INV-13`, `INV-19`, `INV-24`) behind `D-11` feature flag.

---

## Part 5 — The findings, checked against the code

Parts 1 to 4 are the audit as it was written. This part says which findings of Part 2 hold on `develop` at `bc375f2`. **Read** means read in the code. **Tried** means that a throwaway test showed it, against the embedded database or the built web app; that was at `2d3041f`, and the code in question is the same. Nothing was repaired here. Line numbers in Part 2 are partly older than the code.

### Server and database

| Finding | Holds? | Proof | Issue |
|---|---|---|---|
| `INV-27`: a reservation line with another product than the request | **Yes.** Tried: the database accepts it. SAD §10.3 promises the check. The API cannot do it, because the product comes from the offer | `0013_several_medicines.sql:162-181` | none |
| `INV-27`: a reservation of a request of another patient | **Yes.** Tried: the database accepts it. The API loads the request with the ID of the patient | `0001_requests_and_reservations.sql:102-104` | none |
| Deadlines of reservations are not kept | **Yes, known.** Tried: setting aside and collecting an hour too late both answer 200 | `reservation.ts` says so itself | 54 |
| Pickup codes in plain text, no limit of wrong tries (`P-27`) | **Yes, known** | `reservation.pickup_code` | 56 |
| Lock order of `ReserveHandler` | **Yes, but no deadlock today:** nothing that holds a product for a change waits for a request. **Answering has the same order,** which the audit did not see | `inv09_reservation_line`, `inv09_response` in `0003_official_medicines.sql` | none; before recalls |
| `'unsafe-inline'` for styles; no COOP, no `Permissions-Policy` | **Yes, known** | `apps/api/src/app/http/headers.ts`, SAD §20.1 | 60 |
| `frame-ancestors 'self'` in production, no `no-store` | **No longer** (pull request 144) | `apps/api/src/app/http/headers.ts` | — |
| `bodyLimit` of 16 KB is below what the shape of a passkey allows | **Yes** by the numbers. Not tried with a real device; the shape allows far more than devices send | `create-app.ts:26`, `identity.ts:56-70` | none |
| Clock of the server in `identity` and `RecentlyConfirmedGuard` | **Partly.** Invitations: yes. Sessions and the guard: on purpose, because the sign-in package writes those times with the same clock | `invitation.service.ts:115`, Rule 03 | 105, step E2 |
| No `timezone = 'UTC'`, no `lock_timeout` | **Yes.** No wrong date comes from it today: every date in SQL names its zone | `client.ts` | none |
| No limit of live streams | **Yes, known** | `live.service.ts` | 133 |
| Signing out one place signs out all devices | **No.** Only the open streams of the account end, and the pages connect again. The other sessions stay valid | `sign-in.ts`, `live.service.ts` | — |
| `node:crypto` in `application/` | **In two files still.** `SubmitRequestHandler` uses the port `Random` since pull request 147 | `reserve.handler.ts:1`, `invitation.service.ts:1` | 105 |
| Removing a person from one pharmacy withdraws the invitations they sent for another | **Yes** | `staff.service.ts` `remove`, `drizzle-account.repository.ts:101-113` | none; sign-in, so both authors |
| `CloseRequestHandler` does not move `answer_until`, and the trigger for changed answers does not check it | **Yes, without an effect.** Tried: the database lets an answer be taken back too late, but the new one is refused, and the API answers 409. SAD §10.4 describes it differently | `0004_request_time_limits.sql`, `0013_several_medicines.sql:139-160` | none; SAD or code |
| Errors of the pool are swallowed, a lost `LISTEN` ends the server | **Both on purpose,** with the reason beside them. What is missing is a line in the log | `client.ts` `connectToServer` | 61 |
| Ten rules of the database answer 500 | **Yes.** Most cannot be reached, because the code refuses earlier. Which ones can is not known | `RULES` in `problem.ts` | none |
| The key of a repeat depends on the order of the fields | **Yes, without an effect** for our web app, which sends the same text again | `repeats.ts` | none |
| `$1` without a group in `domain-is-plain-typescript` | **No longer** (pull request 147) | `.dependency-cruiser.mjs` | — |
| The audit search reads `identity.account`; `index.ts` exports from `interface/` | **Yes,** the second is known | `drizzle-audit-trail.ts:51` | 105 |
| Commands start the whole server; `invite-administrator.ts` does not close it after an error; migrations at each start; a typing mistake in `NODE_ENV` counts as development | **Yes,** all four | `open-command.ts`, `client.ts`, `settings.ts` | 60 for the last two |
| Listing requests writes `shown_at` outside a transaction | **Yes.** It is one statement, so nothing is half done | `drizzle-request-reader.ts` `markShown` | none |
| … and locks in an order that is not fixed | **No.** It locks in the order of the IDs | the same | — |
| Every search reads the whole list of controlled names | **Yes.** What it costs was not measured | `drizzle-catalogue.repository.ts:57-60` | none |

### Web app

| Finding | Holds? | Proof | Issue |
|---|---|---|---|
| Endless loop for a researcher, or staff without a pharmacy | **An empty page, no loop that can be seen.** Tried. Nobody can reach it today: researchers cannot be invited, and the last removal suspends the account | `session.ts` `homeOf`, `router.tsx` `FirstPage` | none; before 59 and 85 |
| No error page, so a white screen | **Partly.** Tried: the router shows "Something went wrong!" in English, in every language, and no way on | `router.tsx` | none |
| A broken link `/join#…` stops the page | **Yes.** Tried with `/join#%zz` | `join-page.tsx` `takeCode` | none |
| Menus keep the old direction after a change of language | **No.** Tried. Mantine watches `dir` on `<html>` | `DirectionProvider` of `@mantine/core` | — |
| `--ink-soft`, a colour, stands where `--soft` belongs | **Yes,** in three places | `layout.css:132, 184, 434` | none |
| The dock keeps the number of packs when the medicine changes | **The code allows it.** Whether a person can change the medicine without closing the dock was not tried | `ask-dock.tsx` | none |
| New connection every 2 seconds, and everything is asked again | **Yes.** The 2 seconds count only after an error answer; otherwise the browser waits by itself | `live-source.ts`, `use-live.ts` | none |
| Names of demo pharmacies | **Yes, known** | `messages.ts` | 73 |
| Colours outside the theme; padding that does not turn around | **Yes.** `qr-code.tsx:24`, `parts.css:1194`; `layout.css:350`, `parts.css:325` | `apps/web/src/theme/` | none |
| `post()` where `command()` belongs | **No.** Those routes have no `@Once()`, with a reason in `repeats.spec.ts` | `api.ts` | — |
| `kind === 'admin'` decides, and nothing asks for `pharmacy.pause` | **Yes.** The server decides anyway | `team.tsx:31` | none |
| No sign of loading on the pages of an administrator | **Yes.** Errors are shown | `admin-pages.tsx` | none |
| A refused clipboard is not caught | **Yes** | `issued-code.tsx` | none |
| "1 pharmacies asked" | **Yes** | `messages.ts` `patient.progress` | none |
| No limit for the size of the first page (`FF-06`) | **Yes, known** | SAD §17.4 | none |

### Two statements of Part 1

- **`P-11` over the lifetime of a request** is a proposal, not what the documents say: SRS F.3 and SAD §10.3 count what is shown at one time, and issue 92 asks the authors.
- **`SATISFIED` and changed answers** (§1.5, B1) holds, but `INV-07` and `FR-REQ-044` do not contradict each other: one is about changing an answer, the other about giving one, and the code does both. The problem is `FR-REQ-043`: a change that is refused while the broadcast still looks open tells the pharmacy that the medicine was reserved elsewhere. It needs the authors.
