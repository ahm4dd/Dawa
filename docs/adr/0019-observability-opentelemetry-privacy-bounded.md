# ADR-0019: Privacy-bounded observability: OpenTelemetry through a Collector, Sentry for errors only

- **Status:** Proposed
- **Date:** 2026-12-24
- **Relates to:** NFR-OBS-01…09, NFR-PRIV-04, TBD-07, TBD-13, TBD-14, `P-60`, SAD §16.5, §18, §14.2, T-12, T-23, R-13, ADR-0005, ADR-0011, ADR-0012, ADR-0017

## Context and problem statement

SAD v0.1.1 committed to OpenTelemetry traces, Prometheus/OTLP metrics, pino logs and Sentry (§16.5, §18) but left the parts that decide whether these work, and whether they leak, unspecified:

1. **The critical path is asynchronous.** A request goes HTTP → transaction → pg-boss job → dispatcher → Telegram, and the answer comes back as a separate Telegram webhook, then reaches dashboards through `LISTEN/NOTIFY` and SSE. pg-boss has no OpenTelemetry instrumentation, so without explicit propagation every trace ends at the API.
2. **Default instrumentation records data we must not export.**
   - Telegram Bot API URLs contain the bot token (`https://api.telegram.org/bot<token>/sendMessage`). HTTP client instrumentation records the full URL of outbound calls, and Sentry records fetch URLs as breadcrumbs. The existing redaction (pino paths, Sentry `beforeSend`) covers neither.
   - Catalogue searches carry medicine names in the URL query, which server spans can record.
   - PostgreSQL instrumentation can attach query parameter values if "enhanced reporting" is switched on.
3. **Telemetry is a stock-leakage channel.** The asset that SQ3 protects is pharmacy stock. Spans or metrics that combine a pharmacy identifier with a product or a response outcome would let the operator or the telemetry vendor rebuild the stock map that TBD-13 and R-13 limit in the database.
4. **The correlation ID was client-controlled.** §16.5 adopted any incoming `traceparent` as the correlation ID, so anyone on the internet could choose it.
5. **Two SDKs would fight.** Current Sentry Node SDKs set up OpenTelemetry themselves. Running Sentry's tracing and our own OpenTelemetry SDK side by side duplicates or breaks spans.
6. **No backend, retention, sampling or processor terms were decided.** Logs and traces keep pseudonymous actor IDs and request IDs. If kept longer than `P-19`, they would let the operator re-link requests that the retention job has already pseudonymised.

## Decision drivers

- Follow one broadcast end to end to verify QS-01/QS-02 and debug the dispatcher (§15.4.2).
- No personal data, secrets, medicine identifiers or pharmacy identifiers leave the system in telemetry (NFR-PRIV-04, INV-20, TBD-13).
- Operable by two people: no self-hosted monitoring cluster (AP-07, R-12).
- Vendor-neutral instrumentation, so the backend can change without code changes.
- Telemetry must never fail or slow a user request.
- Research results come only from the consented research store (ADR-0017, FR-RSH-013), never from operational telemetry.

## Considered options

1. **OpenTelemetry SDK → OpenTelemetry Collector → one hosted OTLP backend; Sentry for errors only.**
2. **Sentry for everything** (errors, and tracing through its built-in OpenTelemetry setup).
3. **Self-hosted stack** (Prometheus, Grafana, Loki, Tempo) on the application VM.
4. **Logs and errors only**, no tracing or metrics backend.

## Decision outcome

**Chosen: option 1.** Option 2 ties every signal to one vendor and gives weaker metrics. Option 3 adds four stateful services for two people to run and secure. Option 4 cannot show where time goes on the asynchronous path, so it cannot check QS-01/QS-02.

### Pipeline

- Each API and worker container loads the OpenTelemetry Node SDK before the application starts (`node --import` with the ESM instrumentation hook). Enabled instrumentations: HTTP server and NestJS, `pg`, pino and outbound HTTP (undici), all configured as below. Everything else is off.
- The SDK exports OTLP to an **OpenTelemetry Collector** container on the same host. The Collector batches, applies a second redaction pass (`transform`/`redaction` processors with the same rules as below), samples, and exports to the hosted backend chosen under TBD-14.
- The **backend** must: accept OTLP natively; offer an EU region (or whatever TBD-07 requires); sign a data processing agreement; allow retention of `P-60` days or less for logs and traces; and fit the pilot volume in its free or lowest tier. The Collector keeps the choice swappable.
- **Sentry** receives errors only. Its Node SDK is configured with `skipOpenTelemetrySetup: true` and tracing disabled, and our active trace ID is added to each event as a tag.
- Exporters use bounded in-memory queues. If the Collector or backend is unreachable, data is dropped and a counter is incremented. Requests never wait on telemetry.

### Trace model

- **Trace roots.** Public ingress (patient PWA, staff dashboard, admin console) and Telegram webhooks always start a **new trace on our server**. A `traceparent` sent by a client is not trusted. If it is syntactically valid it is recorded as a span link, and Cloudflare's `cf-ray` is recorded as an attribute.
- **One identifier.** The correlation ID *is* the trace ID (32 hex characters). It appears in logs (`trace_id`, `span_id` injected by the pino instrumentation), in audit rows (`correlation_id`), and as `instance` in problem responses.
- **Across the job queue.** On enqueue, the current W3C context is written into the job's data (`_otel.traceparent`), inside the same transaction as the job (ADR-0005). The worker restores it:
  - a job **expected to start within 60 s** (dispatch sends, digests, immediate follow-ups) runs as a **child** of the enqueuing span, so one trace shows submit → commit → every send of the first round;
  - a job **scheduled later** (deadline timers `P-22`, `P-03`, `P-04`; expansion rounds; retries after back-off beyond 60 s; retention jobs) starts a **new trace with a span link** to the originating trace, so no trace stays open for hours.
- **`NOTIFY` → SSE.** The `NOTIFY` payload carries the `traceparent` (well within PostgreSQL's 8,000-byte payload limit). The SSE push span links to it.
- **Telegram callbacks.** Each broadcast row stores the trace ID of the trace that dispatched it. When a pharmacist's callback arrives, its new trace links to that trace, so response latency can be followed without putting the pharmacy in telemetry.
- **Outbound Telegram calls** are recorded by a manual span in the Telegram adapter. It records the Bot API method, the HTTP status, the Telegram error code, `retry_after` and the priority class. The automatic outbound-HTTP span is suppressed for `api.telegram.org`, so the URL, and with it the token, is never recorded.

### Content policy (what may appear in logs, traces, metrics and error events)

| Allowed | Never |
|---|---|
| Route templates (`http.route`), method, status, module, command and job names, queue and priority, outcome and error type, Telegram method and error code, durations, counts, parameter-set version, release version, `cf-ray` | Phone numbers, OTPs, pickup codes, tokens and secrets (including Bot API URLs), names, coordinates or H3 cells, medicine or product names and IDs, **pharmacy IDs**, per-pharmacy response outcomes, free text, URL query strings, request and response bodies, headers, SQL parameter values |
| Opaque internal IDs (request, broadcast, reservation) on **spans and logs only** | Any internal ID as a **metric label** |
| Pseudonymous actor ID (HMAC with a logging key) on logs | Actor IDs on spans or metrics |

The policy is enforced in four layers:

1. instrumentation settings (no query or header capture; `pg` enhanced reporting off; the Telegram span suppressed as above);
2. a span processor and a pino serializer that drop any custom attribute outside the `dawa.*` allowlist, plus the denylisted standard keys (`url.query`, `url.full` on client spans, `http.request.header.*`, `db.query.parameter.*`);
3. Collector redaction, as a second line of defence;
4. the CI test in *Confirmation*.

### Metrics

Metrics follow OpenTelemetry semantic conventions where they exist (`http.server.request.duration`, `db.client.connection.count`). The application metrics are listed in SAD §18.2. Every label takes values from a fixed set in code. The active-series budget is 5,000, checked against the backend tier before it is chosen.

### Sampling and retention

- **Pilot (30–100 requests a day):** keep 100% of traces (parent-based, always on). Logs at `info` and above.
- **Design load:** tail sampling in the Collector keeps every trace with an error, every trace slower than the QS-01 target, and 10% of the rest.
- **Retention:** logs, traces and Sentry events are kept `P-60` days (default 14, allowed 7–30). This must stay well below `P-19` (90 days), so telemetry cannot re-link requests that the database has already pseudonymised. Aggregate metrics, which carry no identifiers, are kept up to 13 months.

### Clients

The PWA and dashboards load **no third-party telemetry script**, consistent with self-hosted map tiles (ADR-0018). Uncaught errors, and optionally Core Web Vitals (for NFR-PERF-05 in the field), are posted to our own rate-limited endpoint `POST /v1/client-reports`. That endpoint applies the same content policy and records the data as logs and histograms keyed only by route template.

### Health and heartbeats

- Each API instance sends itself a `NOTIFY dawa_heartbeat` every 15 s and exposes the age of the last one it received. If that age exceeds 60 s, the `LISTEN` connection has silently died, so readiness fails and the platform restarts the instance. SSE clients then reconnect to a healthy one.
- Workers expose liveness and readiness on an internal port.
- The dispatcher leader's heartbeat metric is unchanged (ADR-0011).

### Consequences

- Good: one broadcast can be followed from submit to every send of the first round in one trace, with linked traces for timers and pharmacist answers.
- Good: the token, health data and stock information are kept out of telemetry by design and by test, not by convention.
- Good: the backend is replaceable through the Collector; Sentry is limited to what it does best.
- Bad: propagation through pg-boss and `NOTIFY` is our own code (small, but it must be maintained and tested).
- Bad: one more container (the Collector) per host.
- Bad: debugging is harder without pharmacy IDs in telemetry. Investigations that need them go through the database, under the access rules and audit of §14.
- Bad: 14-day retention limits after-the-fact investigation of slow-burning incidents. Aggregate metrics and the audit trail cover longer horizons.

## Confirmation

1. **Redaction test (CI, blocking).** An integration test runs the OTP flow, a catalogue search for a named medicine, and a Telegram send against the fake Telegram server, whose URLs contain a sentinel token. It captures every exported span, log record, metric label and Sentry event (in-memory exporters and a mock Sentry transport) and fails if any contains the token, the phone number, the OTP, the medicine name, an H3 cell, or a pharmacy ID.
2. **Trace-continuity test (CI).** Submitting a request yields one trace containing the HTTP span, the commit and every first-round send span. A deadline-timer job yields a new trace with a link to it.
3. **Cardinality test (CI).** Every metric label is drawn from a declared enum.
4. **Fault injection (staging).** With the Collector stopped, API latency (QS-01) is unchanged and the export-failure counter rises. With the `LISTEN` connection killed, readiness fails within 75 s and the instance is replaced.
5. **Retention check (each release).** The configured retention of the backend and Sentry is at most `P-60`.
