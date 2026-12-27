# Rule 02: Web API, RFC 9457 Errors, Idempotency, Sessions & Logging

> **Applies to:** `apps/api/src/**/interface/**`, `apps/api/src/app/**`, `packages/contracts/**`

## URLs, Versioning & OpenAPI (`ADR-0014`)

- All business endpoints live under `/v1/` in lowercase kebab-case with plural nouns (`/v1/requests`, `/v1/pharmacies/:pharmacyId/reservations`). Singleton resources per actor are singular (`/v1/session`, `/v1/account`, plus `/v1/join`). Actions use `POST` sub-paths (`POST /v1/requests/:requestId/close`). Only `/health/live` and `/health/ready` are unversioned.
- Every route and contract change MUST regenerate `docs/openapi.json` via `pnpm openapi` in the same PR. CI fails on drift (`NFR-MNT-05`). Target WS-2: serve interactive Scalar API docs at `/docs` when `!production` (new dependency: a person says yes first) and eliminate all legacy route exemptions in `apps/api/src/__tests__/openapi.ts`.

## Request Pipeline

**Read `docs/guides/api.md` before you add or change a route, or anything in `apps/api/src/app/`.** It has the exact order of all steps with file and refusal, and a recipe for a new route. `apps/api/src/__tests__/order.spec.ts` compares that table with the server; run it after a change of a global guard or of the imports in `apps/api/src/app/app.module.ts`. In short:

```text
 1. Fastify                  reads the address (-> 400, too long 414)
 2. CSRF protection          app.enableCsrfProtection(): Fetch Metadata / Origin (-> 403), before every hook
 3. onRequest hook           headers: CSP, nosniff, Referrer-Policy, Cache-Control: no-store
 4. Fastify                  body: JSON only (-> 415), bodyLimit 16 KB (-> 413), readable (-> 400)
 5. preHandler hook          ActingContext.forRequest() + AccessLog.remember() (correlation ID)
 6. LimitsGuard              @nestjs/throttler: 600 in a minute, @FewTries() 100 in 15 minutes (-> 429)
 7. AuthenticationGuard      opaque __Host-dawa_sid cookie + address of the audience (ADR-0009, ADR-0025) (-> 401)
 8. AuthorizationGuard       @Allow(capability) / @Public() against PERMISSIONS, deny by default (-> 403)
 9. RecentlyConfirmedGuard   @RecentlyConfirmed(): passkey in the last 15 minutes, NFR-SEC-13 (-> 403)
10. OnceInterceptor          @Once(): `idempotency-key` UUID (-> 400), fingerprint in kernel.command (-> 422); opens the transaction
11. Validation pipes         @Body({ schema }), @Query({ schema }), @Param('id', ID) with packages/contracts (-> 400)
12. Controller + handler     one command handler or query
13. @Answers                 checks the answer (-> 500); ProblemFilter turns every error into application/problem+json
```

- `@Allow` knows the role and the pharmacy, not whose request or reservation it is. The handler asks for the row together with its owner, and what belongs to somebody else is `not-found`, not `forbidden`.
- A code, name or phone number MUST NOT stand in an address or a query: addresses end up in histories and logs. Send it in the body.
- Every text and every list that comes in MUST have a `.max(…)`.
- A new field in an answer breaks a web app that is still open, because its shapes are strict. Say so in the pull request.

## Thin Controllers & Contracts

- A controller does ONLY three things: receive Zod-validated input (`@Body({ schema })`, `@Query({ schema })`, `@Param('id', ID)`), invoke **one** handler or query, and return a shape checked by `@Answers(schema)`. MUST NOT contain business logic, transactions, or multi-handler orchestration. With `@Once()` the work is saved before the answer is checked, so such a route answers only with `done` or an ID.
- Request and response shapes live once in `packages/contracts/src/` using `z.strictObject` (unknown keys rejected). Only browser-generated WebAuthn credentials (`newPasskey`, `usedPasskey`, `passkeyOptions`) and non-person shapes (`medicine`, `Problem`) may use `z.object` / `z.looseObject`.
- **Anti-leakage by construction (`INV-03`, `FF-08`):** Pharmacy-facing and channel-facing shapes MUST NOT define `patientId`, `phone`, `name`, `lat`, `lng`, or `cell`. Never loosen `strictObject` to bypass a validation failure.
- MUST NOT use legacy `apps/api/src/app/http/input.ts` on new or refactored endpoints (remaining `identity` and `StaffController` exemptions close in WS-2).
- Times are ISO 8601 UTC strings (`timestamptz`); IDs are UUID v4 (`z.uuid()`). Numeric pharmacy numbers (`number: z.int()`) are display identifiers, not internal IDs.

## Security Headers, Body Limits & Caching (`NFR-SEC-10`, `NFR-SEC-11`, `SAD §13.8`)

- `apps/api/src/create-app.ts` sets the headers of `apps/api/src/app/http/headers.ts`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, and `Content-Security-Policy` (with `frame-ancestors 'none'` outside `settings.demo`). Never loosen one.
- **Target production hardening (WS-1 / Issue 60):** eliminate `style-src 'self' 'unsafe-inline'` (currently needed for Mantine dynamic styles & scroll lock), add `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy` and HSTS, and raise `bodyLimit` from `16 KiB` to `>= 64 KiB`: `newPasskey` in `packages/contracts/src/identity.ts` allows four texts of 12,000 characters, and a larger body is refused (`413`).

## RFC 9457 Problem Details (`apps/api/src/app/errors/problem.ts`)

Every `4xx`/`5xx` HTTP error MUST return `Content-Type: application/problem+json` and `Cache-Control: no-store`:

```json
{
  "type": "https://dawa.example/problems/wrong-state",
  "title": "wrong-state",
  "status": 409,
  "code": "wrong-state",
  "detail": "This reservation is not waiting",
  "instance": "urn:uuid:0194..."
}
```

- `code` and HTTP `status` MUST come from `ERRORS` in `apps/api/src/shared-kernel/domain-error.ts`. Every code also has a text in `packages/i18n/src/messages.ts` (`ckb`, `ar`, `en`) and a line in `apps/web/src/lib/error-texts.ts`; without it the web app does not compile. Read `docs/guides/errors.md` before you add, change or handle a code: it lists all of them, and tests compare it with the code.
- `detail` is developer diagnostics only and MUST NOT contain personal names, pickup/invitation codes, phone numbers, medicine names, coordinates, or raw SQL. Unknown/unexpected errors and `RangeError`/`TypeError` return `500 unexpected` without leaking internal causes.
- Invalid, expired, and already-used invitation/pickup/OTP codes MUST return one indistinguishable error response (`code-unknown` / `invitation-invalid`) so callers learn nothing.
- Validation failures SHOULD return RFC 6901 `errors: [{ pointer, detail }]` without echoing rejected field values (target WS-1; today only `detail` names the field).
- `RULES` in `apps/api/src/app/errors/problem.ts` MUST map every PostgreSQL rule that a person can run into when somebody else was faster, so concurrency rejections map to 4xx instead of `500`. Eight have a code today: `INV-01`, `INV-09`, `INV-16`, `INV-21`, `INV-28`, `FR-ACC-025`, `FR-PHA-036`, `FR-RSP-025`. The code refuses earlier what the others forbid, but nobody has proven that a race cannot reach one: whoever finds a way writes the test first and adds the code. Until then it answers `500`, with a line in the log. The filter reads what stands before the first `:`, so a trigger begins its message with the ID.

## Idempotency (`@Once()`, `apps/api/src/app/commands/repeats.ts`)

- Every state-changing `POST` MUST carry `@Once()` (expecting a UUID v4 in `idempotency-key` from `packages/contracts/src/command.ts`), or document its security/secret reason in `apps/api/src/__tests__/repeats.spec.ts` (e.g., invitation issuance or pickup-code lookup).
- `Repeats.once()` inserts `(accountId, key, fingerprint)` inside the same PostgreSQL transaction (`kernel.command`, 24h TTL cleaned by `RepeatsClock`):
  - Same key + same fingerprint → returns cached response without re-running work.
  - Same key + different route/body fingerprint → throws `422 key-used`.
  - Rolled-back transaction → key row rolls back so the client can safely retry.
- Fingerprinting SHOULD use RFC 8785 canonical JSON serialization rather than key-order-sensitive `JSON.stringify([address, body])` (target; our own web app repeats the same text).

## Authentication, Origins & Access Control (`ADR-0009`, `ADR-0025`, `SRS §5.13`)

- Sessions use `@nestjs/authentication` opaque random tokens stored hashed in `identity.session` and delivered in `__Host-dawa_sid` (`Secure; HttpOnly; SameSite=Lax; Path=/`).
- Production requires 3 distinct `https://` origins (`PATIENT_ORIGIN`, `STAFF_ORIGIN`, `ADMIN_ORIGIN`) under `PASSKEY_DOMAIN`, validated fail-closed in `apps/api/src/app/config/settings.ts`; in development all three are one address.
- Every route MUST use `@Allow('<capability>')` or `@Public()`. `apps/api/src/app/access/permissions.ts` is the single RBAC policy matrix matching `docs/SRS.md` §5.13.
- Extract caller identity only from `@PatientId()`, `@ActingMember()`, or `@Me()`.
- Destructive admin actions and credential/access changes (invitations, staff roles, new devices, passkeys) MUST enforce `@RecentlyConfirmed()` (`<= 15 min`, `NFR-SEC-13`). Withdrawing an invitation does not have it; whether it should is open (Issue 71).
- Session idle/absolute lifetimes MUST match `NFR-SEC-10`: Patient `P-29` (30d) / 180d; Staff 12h / 7d; Admin & Researcher 30m / 12h.

## Live Updates (SSE + `LISTEN/NOTIFY`, `ADR-0012`) & Logging (`ADR-0019`)

- `apps/api/src/app/live/live.service.ts` emits ID/topic-only notifications (`changed <topic>`); browsers refetch authorised endpoints. `dawa_heartbeat` runs every 15s and fails `/health/ready` (`apps/api/src/app/health/readiness.ts`) if silent `> 60s` (`NFR-OBS-03`).
- **Target SSE hardening (WS-1):** enforce `<= 3` streams/session, per-instance connection cap, idle timeout, `retry` hint before SIGTERM close, and session-scoped sign-out events (`sessionId`, not `accountId`).
- Structured Pino JSON logs allowlist ONLY `apps/api/src/app/logging/log-line.ts` fields (`module`, `correlationId`, `method`, `route`, `status`, `durationMs`, `err`, `msg`). Always log errors via `failureOf(err)` and keep `msg` free of names, codes, phones, medicines, coordinates, and pharmacy IDs (`NFR-OBS-06`).
