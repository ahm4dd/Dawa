# ADR-0002: Modular monolith with hexagonal modules, one image in two roles

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** C-06, NFR-MNT-01, NFR-CAP-02, NFR-PORT-03, SAD §6–§7, §8.2.1

## Context and problem statement

Dawa has eleven bounded contexts, strict cross-entity invariants (SRS §7.1), several channels (web, Telegram, push, future native apps), and a team of two. What overall structure lets two people build it correctly in a year while keeping a path to a larger product?

## Decision drivers

- Invariants such as INV-04, INV-05, INV-12 and INV-29 span entities that would sit in different services.
- Operability by two people (C-06); low cost (BG-4).
- Channel independence of the domain (NFR-MNT-01) and an API that native apps can use later (NFR-PORT-03).
- Horizontal scaling without session state (NFR-CAP-02).

## Considered options

1. Modular monolith; hexagonal (ports and adapters) inside each module; one image run as `api` or `worker`.
2. Microservices per bounded context.
3. Serverless functions per endpoint and job.
4. Conventional layered monolith without enforced module boundaries.

## Decision outcome

**Chosen: option 1.** One NestJS application with one module per bounded context and one PostgreSQL schema per module. Modules talk only through public facades (synchronously, inside the caller's transaction) or through persisted jobs (asynchronously). Inside each module, `domain/` is pure TypeScript, `application/` holds one command handler per use case and the authorisation policies, and `infrastructure/` and `interface/` hold adapters. The same container image runs as `ROLE=api` (HTTP, SSE, webhook) or `ROLE=worker` (jobs, timers, dispatcher). Weighted score 51/55 versus 28 for microservices (SAD §8.2.1).

### Consequences

- Good: invariants are single database transactions; no sagas or distributed locks.
- Good: one build, one deployment pipeline, one set of dependencies to patch.
- Good: module boundaries are future service boundaries (Notification first, SAD §19).
- Bad: one bad deploy affects all modules — mitigated by rolling deploys, readiness gates and automatic rollback.
- Bad: boundaries can erode — mitigated by dependency-cruiser rules in CI (FF-01).
- Neutral: API and worker scale independently but share a release cadence.

## Confirmation

FF-01 fails the build on any cross-module import outside facades, any dependency against the context-map direction, or any framework import in `domain/`.
