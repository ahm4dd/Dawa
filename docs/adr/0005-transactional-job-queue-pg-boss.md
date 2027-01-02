# ADR-0005: Transactional job enqueue with pg-boss instead of a broker

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** FR-NOT-011/012, NFR-REL-03, NFR-CAP-03, SAD §7.5, §8.2.2

## Context and problem statement

Most state changes have side effects: Telegram sends, pushes, SMS, research events, timers. If the side effect is queued in a different system from the state change, a crash between the two loses or duplicates work ("dual write"). How do we make side effects reliable?

## Decision drivers

- "Never drop a broadcast silently" (FR-NOT-011, NFR-CAP-03).
- Atomicity of state change and its side-effect intent.
- Delayed jobs for deadlines (ADR-0006), priorities (ADR-0011), retries with back-off, dead-letter handling.
- No new infrastructure (AP-01).

## Considered options

1. pg-boss on the operational database, enqueued inside the business transaction.
2. Graphile Worker on the operational database.
3. BullMQ on Redis plus a transactional outbox table and relay.
4. RabbitMQ plus outbox.
5. Temporal workflows.

## Decision outcome

**Chosen: option 1.** pg-boss (version 12.17 or later) lets `send()` run inside an existing ORM transaction through its Drizzle adapter, so the job commits or rolls back with the state change; this is the outbox pattern without a separate relay. Jobs use `startAfter` for deadlines, `singletonKey` for de-duplication, priorities, retry with back-off, and dead-letter queues. All handlers are idempotent because delivery is at-least-once. The port `Jobs` hides pg-boss from application code.

### Consequences

- Good: no dual writes; no relay; one backup covers jobs.
- Good: queue state is queryable with SQL for metrics and debugging.
- Bad: throughput is bounded by PostgreSQL, adequate by a wide margin at design load (SAD §15.4.1).
- Bad: dependence on a single open-source project (R-04) — Graphile Worker scored within 2% and can replace it behind the port.
- Rule: every call site passes the transaction; a lint rule flags `boss.send` calls without the `db` option outside its adapter in `apps/api/src/app/jobs/`.

## Confirmation

Integration test: a transaction that enqueues a job and then rolls back leaves no job; a worker killed mid-job sees the job retried and the handler's effect applied once.
