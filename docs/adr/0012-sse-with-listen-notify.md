# ADR-0012: Server-Sent Events fed by PostgreSQL LISTEN/NOTIFY

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** FR-RSP-020, NFR-PERF-02, IF-SW-06, SAD §11.7, CR-04

## Context and problem statement

Patients must see new responses within 3 s without refreshing; staff dashboards must show new broadcasts and reservations immediately. Updates flow only from server to client.

## Decision drivers

- p95 ≤ 3 s; works through CDNs and mobile networks; automatic reconnection.
- No separate pub/sub infrastructure (AP-01).
- No sensitive data in the event channel.

## Considered options

1. SSE; events published with `pg_notify` inside transactions; each API instance `LISTEN`s and fans out; clients refetch.
2. WebSocket with the same fan-out.
3. Polling every ≤ 5 s.
4. SSE with Redis pub/sub.

## Decision outcome

**Chosen: option 1.** Notifications are delivered only on commit, so clients never react to rolled-back changes. Payloads carry only an event type and IDs; clients invalidate their query cache and refetch through authorised endpoints. Heartbeats every 20 s; at most 3 streams per session.

### Consequences

- Good: simple HTTP, works with Cloudflare, reconnects natively (`EventSource`).
- Good: no authorisation logic in the event path.
- Bad: `NOTIFY` payloads are limited to under 8 KB and fan-out is per instance — irrelevant with ID-only payloads and a handful of instances; Redis pub/sub is the scaling step (SAD §19).
- Bad: one extra refetch per event — cheap.

## Confirmation

QS-03 measured in load tests; disconnect/reconnect tests verify no stale screens.
