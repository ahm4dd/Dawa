# ADR-0025: Sign-in and roles with the official NestJS packages

- **Status:** Proposed
- **Date:** 2026-12-26
- **Relates to:** SRS D-14, FR-ACC-006, 008, 009, 010, 013, 019, 025, FR-PHA-030, 032, 036, INV-16, INV-17, NFR-SEC-10, NFR-SEC-13, NFR-ORG-12, SRS §5.13; SAD §8.2, §13.6; ADR-0007, ADR-0009, ADR-0021, ADR-0023

## Context and problem statement

The pilot needs personal invitations, passkeys, sessions that can be ended at once, and roles. ADR-0009 and ADR-0021 say how these must behave. This record chooses the packages, and says how the demo without sign-in and real accounts can live in one code base.

## Decision drivers

- Security code that many people maintain, and little of our own.
- The rules of ADR-0009 without exceptions.
- A route that nobody thought about must be closed, not open.
- Any package can be replaced later without a change to the business code.

## Considered options

For passkeys and sessions: (a) **`@nestjs/authentication`**; (b) `@simplewebauthn/server` with our own sessions; (c) `@nestjs/passport`; (d) better-auth.
For roles: (e) **`@nestjs/authorization` with the permission matrix as data**; (f) a hand-made roles guard, as in the reference project `nestjs-boilerplate`; (g) CASL.
For the demo: (h) a role picker beside the sign-in; (i) **a separate mode with a separate database**.

## Decision outcome

**Chosen: (a), (e) and (i), with `@nestjs/throttler` against guessing.** Versions are exact (1.1.0, 1.0.0, 6.8.0), not ranges.

`@nestjs/authentication` does what ADR-0009 asks: random 256-bit tokens of which only the SHA-256 is stored, `__Host-` cookies, a new token at sign-in, and WebAuthn with a one-time challenge bound to the browser. It has no dependencies of its own.

- (b) is older and used far more, but it covers only passkeys. The sessions would be our own code.
- (c) is made for passwords and tokens in the browser, which ADR-0009 excludes.
- (d) brings its own accounts and tables, which do not fit INV-16 and INV-17.
- (f) lets everybody pass where the decorator is missing. (g) adds a language for rules that our matrix does not need.

**Sessions.** The package has one time limit for everybody. The limits of each group (NFR-SEC-10) are checked with the person on every request.

**Roles.** The matrix of SRS §5.13 is one table in `app/access/permissions.ts`. Each route names one capability with `@Allow(…)`. A route without it is refused, and a test lists the few public ones. For capabilities of a pharmacy, the pharmacy in the address must be one where the person works now. Steps that give or take away access need the passkey again if it was last used more than 15 minutes ago (NFR-SEC-13).

**Invitations.** 12 characters without look-alikes (about 59 bits), valid for `P-36` hours, stored only as a hash and used once. The link carries the code after `#`, so it reaches no log. Invitation, account, membership and passkey are stored in one transaction. The first administrator is invited by a command on the server.

**Lost device.** The old passkeys and sessions end when the new invitation is made, not when it is used. Whoever makes that invitation could use it themselves. The person would notice, because their own device stops working, and the database keeps who made it.

**What the database guarantees.** One owner per pharmacy, and none only while it has no staff (INV-16); one final kind per account (INV-17); an invitation ends once; every answer, confirmation, refusal, pickup and pause names a person who worked at that pharmacy at that moment (FR-PHA-036).

**Demo.** `DEMO=on` starts the demo, where each page says itself who it is. The server refuses this in production. Demo accounts are marked, and a trigger refuses both kinds in one database.

### Consequences

- Good: the authentication, the guards and the framework come from one team and are updated together.
- Good: every role is tested against every route.
- Bad: the packages are young. The first version is from 29 September 2026, and version 1.0.0 from 4 December 2026. Few projects use them yet, and npm shows no proof of origin for two of them. The passkey code was read for this decision, and our own tests attack it.
- Bad: passkeys need HTTPS or `localhost`, so phones on the local network can use only the demo until the system is hosted (issue 60).
- Bad: the limits against guessing count in the memory of one process. A second server needs shared counters.
- Bad: a page that is open and refreshes itself counts as activity, so 12 hours without activity rarely end a session of a busy pharmacy. The limit of 7 days does.

**Where the packages are known.** Business code uses two ports of our own, `Passkeys` and `Sessions`. The packages are known only to the adapters: `infrastructure/`, `interface/` and the wiring of `modules/identity`, the global guards in `app/access` and `app/limits`, and the sign-in of the demo. CI refuses them in the application and domain layers.

**Who owns the staff.** The pharmacy module owns staff membership (SAD §7.1). The identity module needs to know where a person works, but must not depend on pharmacies (SAD §7.2). It declares the port `Workplaces`, and the pharmacy module implements it. This costs one more indexed query for each request of a member of staff.

**Way back.** If the packages are abandoned or have an open hole, option (b) replaces them behind the two ports, and the decorators in `app/access` and in the controllers are replaced with our own. The stored passkeys stay usable, because they are standard public keys.

## Confirmation

- The test suite that NestJS publishes for stores runs against our tables.
- Tests with a software authenticator: wrong website, wrong domain, no fingerprint, wrong key, used proof, proof of another browser, copied passkey.
- Tests on PostgreSQL run a lost device against a sign-in, a joining and a confirmation at the same moment. No session is left.
- CI refuses the packages outside the adapters, tables of other modules, and dependencies against the direction of the context map. A deliberate violation proves each rule.
- A test asks every route as every role, at the own pharmacy and at another one.
- Still open: both authors read the code (NFR-ORG-12). It was merged into `develop` before that; nobody real may use it until they have.

## Rules that a review added

An independent review by an AI tool on 2026-12-26 found gaps, which are closed:

- A lost device or a removal also ends the invitations that this account has sent out. Otherwise a thief could come back with one for 72 hours.
- An invitation looks again, under a lock on its sender, whether the sender is still signed in.
- Whoever removes a passkey is signed out on every other device.
- Invented pharmacies are never written into a PostgreSQL database unless `SAMPLE_PHARMACIES=on` asks for them. Production refuses that setting.
