# ADR-0006: Deadline-driven timers: stored deadline, delayed job, sweeper, guarded transitions

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** NFR-PERF-06, INV-06, UC-26, SAD §9.5

## Context and problem statement

Requests, reservations, listings, offers and pauses have deadlines (`expires_at`, `confirm_by`, `respond_by`, `handover_by`, …). They must take effect within 60 s and must never allow a late action (NFR-PERF-06). Timers in any system can be late, lost or duplicated. How do we make deadlines exact?

## Decision drivers

- No late acceptance, ever.
- Transition and notifications within 60 s.
- Survive worker crashes and restarts.
- Deadlines fixed at creation (INV-06).

## Considered options

1. Stored deadline as the source of truth + delayed job at the deadline + periodic sweeper + guarded commands.
2. In-process `setTimeout` timers.
3. Cron-only polling every minute.
4. Lazy expiry only (evaluate on read).

## Decision outcome

**Chosen: option 1.** (a) Deadlines are columns written once at creation from the parameter snapshot. (b) Every command that depends on a deadline includes `AND deadline > now()` in its guarded `UPDATE`, so a late action matches zero rows. (c) A delayed pg-boss job (`startAfter = deadline`) applies the transition and side effects with a guarded `UPDATE … AND deadline <= now()`. (d) A sweeper every minute finds overdue rows in active states and enqueues the same idempotent handler, bounding lateness when a job is lost.

### Consequences

- Good: correctness does not depend on timer precision; timers only drive side effects.
- Good: handlers are idempotent, so job and sweeper can overlap safely.
- Bad: a little redundant work (sweeper queries) — cheap with partial indexes on deadline columns.
- Note: the database clock decides, not application clocks.

### Implementation so far

For requests (issue 47) and reservations (issue 54): (a) and (b) are built, and the sweeper of (d) runs in the server every 10 seconds instead of every minute. The delayed job of (c) is not built yet: it needs the separate worker, and with a sweep every 10 seconds it would only make the news a few seconds faster. A reservation that was over while the server was away ends with the time of its deadline, and the request gets its extra minutes from that moment (FR-REQ-045). The function `discovery.state_now` is the one place that says which state a request has at this moment, and database triggers refuse late answers, late reservations, late steps of a reservation and an end before its time.

## Confirmation

Tests with a controllable clock and a stopped worker show zero late acceptances and transitions applied within one sweep interval of restart (QS-05).
