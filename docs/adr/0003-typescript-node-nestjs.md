# ADR-0003: TypeScript on Node.js 26 LTS with NestJS (Fastify adapter)

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** C-01, NFR-MNT-04, SAD §8.2.5, §8.3

## Context and problem statement

C-01 fixes TypeScript on Node.js and names NestJS as the candidate. Which runtime line and which framework shape the back end?

## Decision drivers

- One language and one set of schemas across server and clients.
- Structure that maps to bounded contexts and ports (ADR-0002).
- Long support window covering development and the pilot (2027) and beyond.
- Guards/interceptors for cross-cutting concerns (authentication, authorisation, idempotency, logging).

## Considered options

1. NestJS on the Fastify adapter, Node.js 26 LTS.
2. Plain Fastify with hand-rolled structure.
3. Express.
4. Node.js 24 LTS instead of 26.

## Decision outcome

**Chosen: option 1.** Node.js 26 entered Active LTS in October 2026 and is supported until April 2029, which covers the pilot and early commercial use; Node.js 24 LTS (maintenance until April 2028) is the fallback if a dependency lags. NestJS's module system and dependency injection give each bounded context a module and each port a provider token, and its guard/interceptor pipeline gives one place for authentication, policy checks, idempotency and correlation IDs. The Fastify adapter is used for its performance and schema-friendly request handling.

### Consequences

- Good: shared zod contracts between server and clients (ADR-0014).
- Good: conventional structure that new contributors recognise.
- Bad: NestJS adds decorators and indirection; mitigated by keeping `domain/` framework-free so business logic stays plain TypeScript.
- Bad: Node.js is single-threaded per process; CPU-heavy work (image re-encoding, exports) runs in the worker role, never in the API.

## Confirmation

`engines.node` pinned to `>=26 <27`; CI runs on the same image as production.
