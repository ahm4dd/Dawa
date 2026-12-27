# Architecture Decision Records

Decisions for Dawa, in [MADR](https://adr.github.io/madr/) format (ADR-0001). Each record is immutable once accepted; changes are made by a new ADR that supersedes it.

| ADR | Title | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions in MADR format | Accepted |
| [0002](0002-modular-monolith-hexagonal-modules.md) | Modular monolith with hexagonal modules, one image in two roles | Proposed |
| [0003](0003-typescript-node-nestjs.md) | TypeScript on Node.js 26 LTS with NestJS (Fastify adapter) | Proposed |
| [0004](0004-postgresql-postgis-single-system-of-record.md) | PostgreSQL 18 + PostGIS 3.6 as the single system of record | Proposed |
| [0005](0005-transactional-job-queue-pg-boss.md) | Transactional job enqueue with pg-boss instead of a broker | Proposed |
| [0006](0006-deadline-driven-timers.md) | Deadline-driven timers: stored deadline, delayed job, sweeper, guarded transitions | Proposed |
| [0007](0007-enforce-invariants-in-database.md) | Enforce invariants in the database | Proposed |
| [0008](0008-drizzle-orm-sql-migrations.md) | Drizzle ORM with reviewed SQL migrations (expand/contract) | Proposed |
| [0009](0009-opaque-sessions-per-audience-origins.md) | Opaque server-side sessions in host-only cookies, one origin per audience | Proposed |
| [0010](0010-client-side-h3-location-snapping.md) | Client-side H3 location snapping | Proposed |
| [0011](0011-telegram-paced-priority-dispatcher.md) | Telegram behind a channel port with a paced, prioritised, leader-elected dispatcher | Proposed |
| [0012](0012-sse-with-listen-notify.md) | Server-Sent Events fed by PostgreSQL LISTEN/NOTIFY | Proposed |
| [0013](0013-react-vite-pwa-mantine.md) | React 19 + Vite PWA with Mantine for RTL | Proposed |
| [0014](0014-rest-openapi-zod-contracts.md) | REST + OpenAPI 3.1 generated from shared zod contracts; RFC 9457 errors | Proposed |
| [0015](0015-field-encryption-blind-index.md) | Field-level envelope encryption with a blind index for phone numbers | Proposed |
| [0016](0016-hash-chained-audit-async-sealing.md) | Trigger-written audit with asynchronous hash-chain sealing and external anchors | Proposed |
| [0017](0017-research-store-shared-abuse-policy.md) | Separate research store and a shared abuse-policy package for the simulator | Proposed |
| [0018](0018-edge-hosting-self-hosted-tiles.md) | Cloudflare edge with tunnel, self-hosted map tiles, and hosting criteria | Proposed |
| [0019](0019-observability-opentelemetry-privacy-bounded.md) | Privacy-bounded observability: OpenTelemetry through a Collector, Sentry for errors only | Proposed |
| [0020](0020-staff-web-push-primary-channel.md) | Staff web app with Web Push as the primary alert channel; Telegram optional | Proposed |
| [0021](0021-sign-in-codes-passkeys-recovery.md) | Sign-in codes by WhatsApp or SMS, passkeys, and account recovery | Proposed |
| [0022](0022-toolchain-oxlint-dependabot.md) | oxlint, oxfmt, Dependabot and CI-side commit checks | Proposed |
| [0023](0023-prototype-folder-embedded-postgresql.md) | Prototype in its own folder, with embedded PostgreSQL | Proposed |
| [0024](0024-official-medicine-list.md) | The national master list as the source of the catalogue | Proposed |
| [0025](0025-nestjs-authentication-and-roles.md) | Sign-in and roles with the official NestJS packages | Proposed |
| [0026](0026-asking-for-an-unlisted-medicine.md) | Asking for a medicine that is not in the list | Proposed |
| [0027](0027-names-people-know.md) | Brands and Arabic and Kurdish names from public registers | Proposed |
| [0028](0028-one-set-of-rules-for-ai-tools.md) | One set of rules for every AI tool, loaded and checked | Proposed |

## Template

```markdown
# ADR-NNNN: <decision title>

- **Status:** Proposed | Accepted | Deprecated | Superseded by ADR-NNNN
- **Date:** YYYY-MM-DD
- **Relates to:** <SRS IDs, SAD sections>

## Context and problem statement
## Decision drivers
## Considered options
## Decision outcome
### Consequences
## Confirmation
```
