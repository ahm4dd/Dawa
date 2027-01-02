# ADR-0011: Telegram behind a channel port with a paced, prioritised, leader-elected dispatcher

- **Status:** Proposed
- **Date:** 2026-12-09 (amended 2026-12-25)
- **Relates to:** D-02, D-03, FR-NOT-*, NFR-PERF-01, NFR-CAP-03, NFR-PERF-07, SAD §11.2, §15.4.2, ADR-0020

## Context and problem statement

Telegram is an optional staff channel (ADR-0020; it was the main one when this record was first written). This decision applies when it is enabled. Its Bot FAQ limits bots to about one message per second per chat, 20 messages per minute per group, and about 30 messages per second in bulk on the free tier. Broadcasts fan out to up to 30 pharmacies per request. Sends must never be dropped silently, must respect 429 `retry_after`, and must not delay reservation alerts.

## Decision drivers

- Respect global and per-chat limits that Telegram does not publish exactly.
- Persistence across crashes; no silent drops (FR-NOT-011).
- Priority for time-critical messages.
- Domain independent of the channel (NFR-MNT-01); patient data never in messages (INV-20).

## Considered options

1. One dispatcher (leader-elected) pulling from persistent prioritised queues, with global and per-chat token buckets.
2. Send directly from request handlers with a library throttler.
3. Many workers sending in parallel with a shared rate-limit store (Redis).

## Decision outcome

**Chosen: option 1.** A `ChannelGateway` port with a Telegram adapter. Messages are enqueued in pg-boss with priority classes P0 (reservation alerts and edits), P1 (first-ring broadcasts), P2 (response edits, expansion broadcasts), P3 (closure edits, digests, B2B). Exactly one worker holds a PostgreSQL advisory lock and runs the dispatcher; a standby takes over if it dies. Buckets: 25 msg/s global, 1 msg/s per private chat, 20 msg/min per group, all configurable. 429 pauses the relevant bucket for `retry_after`; permanent errors mark targets broken (FR-NOT-013); transient errors retry with back-off up to `P-45`. Per-pharmacy caps and digests (`P-12`, `P-47`) are applied before enqueue. Renderers accept only message-model types without patient fields.

### Consequences

- Good: limits respected globally; reservation alerts never wait behind broadcasts.
- Good: the dashboard (SSE) and Web Push are parallel channels without this limit, so Telegram delays never hide work.
- Bad: one sender bounds throughput at the configured global rate — that is Telegram's limit anyway (R-01, CR-02).
- Bad: rare duplicate message if the leader dies after Telegram accepted a send but before recording it — harmless (buttons resolve to the same state).

## Confirmation

Load test with the fake Telegram server enforcing the same limits; metrics per priority class; QS-02 targets.
