# ADR-0009: Opaque server-side sessions in host-only cookies, one origin per audience

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** NFR-SEC-10, NFR-SEC-13, FR-ACC-006, FR-PHA-032, ASVS V3/V7, SAD §13.6, ADR-0021, ADR-0025

## Context and problem statement

Patients, staff and administrators use different web apps with very different risk levels. Sessions must be revocable immediately (sign out everywhere, staff removal, suspension), resistant to XSS token theft and CSRF, and reusable by native apps later.

## Decision drivers

- Immediate server-side revocation.
- No token readable by JavaScript.
- Isolation between patient, staff and admin contexts.
- Simplicity (no key management for token signing).

## Considered options

1. Opaque random session tokens, hashed in PostgreSQL, sent as `__Host-` cookies; separate origins per audience with a same-origin `/api` proxy.
2. JWT access tokens + rotating refresh tokens.
3. Opaque sessions on one shared origin for all apps.

## Decision outcome

**Chosen: option 1.** 256-bit random tokens; the database stores only `SHA-256(token)` with audience, account, timestamps and device hints. Cookie `__Host-dawa_sid; Secure; HttpOnly; Path=/; SameSite=Lax`. Apps live on `app.`, `staff.` and `admin.`; each calls `/api/*` on its own origin, so cookies are host-only and never shared across audiences, and no CORS is needed. The API rejects a session whose audience does not match the host. CSRF defence: JSON-only bodies, Fetch Metadata `Sec-Fetch-Site: same-origin`, host-only cookies. Tokens rotate at sign-in and privilege change; per-audience idle/absolute timeouts (SAD §13.6). Native apps (R2) send the same opaque token as a bearer header.

### Consequences

- Good: revocation is a row delete; no stale JWTs.
- Good: an XSS on the patient app cannot reach staff or admin sessions.
- Bad: one indexed lookup per request — negligible at this scale; cached per request.
- Bad: three origins to configure — handled once in IaC.

**Implementation (2026-12-26).** `@nestjs/authentication` provides the tokens, cookies and refusals (ADR-0025). The address of a request is compared with the kind of account. In development all three share one address.

## Confirmation

Tests: cross-audience session rejected; revoked session rejected on the next request; CSRF attempts with form content types and cross-site Fetch Metadata rejected.
