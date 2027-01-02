# ADR-0023: Prototype in its own folder, with embedded PostgreSQL

- **Status:** Proposed
- **Date:** 2026-12-26
- **Relates to:** SRS Appendix F, SAD §17.1, §20.1, ADR-0004, ADR-0007, ADR-0008, ADR-0012, ADR-0013

## Context and problem statement

The prototype is shown on a laptop and a few phones by 10 January 2027. It must start with one command, also where there is no internet, and the pilot should grow out of it instead of starting again.

## Decision drivers

- Nothing to install or start besides Node.
- The invariants of ADR-0007 are real, not simulated.
- The demo code cannot be mistaken for the pilot.

## Considered options

For the place: (a) the final layout of SAD §17.1 at the root; (b) **a workspace of its own in `prototype/`**.
For the database: (c) PostgreSQL in Docker; (d) **PGlite, PostgreSQL compiled to run inside Node, with PostgreSQL 18 in CI**; (e) SQLite or memory.

## Decision outcome

**Chosen: (b) and (d).** One set of plain SQL migrations runs on both databases. `DATABASE_URL` selects PostgreSQL; without it, PGlite stores its data in `prototype/.data/`. A small database port hides the difference, including `LISTEN/NOTIFY`.

One web application holds the patient, pharmacy and demo pages. The pilot splits it into the applications of SAD §17.1, which is why each audience has its own folder under `features/`.

Roles come from a picker, not from sign-in. The server refuses to start with `NODE_ENV=production`.

### Consequences

- Good: the demo needs no Docker, server or internet.
- Good: constraints, triggers and notifications are tested on real PostgreSQL 18 in every pull request.
- Bad: PGlite has one connection, so simultaneous access is only tested in CI.
- Bad: PostGIS is not used. The prototype has no locations.
- When the pilot starts, `apps/` and `packages/` move to the root with `git mv`. **Done on 2026-12-26** (CR-32). The embedded database stays for the demo and the tests; the demo keeps the role picker until sign-in exists.

## Confirmation

The API tests run on both databases in CI. The race of NFR-REL-05 runs on PostgreSQL 18.
