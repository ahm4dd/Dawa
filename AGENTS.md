# DAWA — AI AGENT CONSTITUTION & ENGINEERING ROUTER

**Project:** Dawa — Privacy-Aware Medicine Discovery and Near-Expiry Redistribution Platform
**Stack:** Node.js 26 · NestJS 12 (Fastify 5) · Zod 4 · Drizzle ORM · PostgreSQL 18 + PGlite · React 19 · Vite 8 · Mantine 9 RTL + Leraw · TanStack Query v5 & Router v1 · i18next ICU · Turborepo · pnpm 12 · TypeScript 7 (checker) / TypeScript 6 (API) · oxlint/oxfmt · Vitest 5 · Playwright — exact versions in [`pnpm-workspace.yaml`](pnpm-workspace.yaml).

You are operating inside a clinical/healthcare and privacy-sensitive platform repository. Every artifact, SQL migration, contract, test, and line of code you generate MUST conform to the documents below. This file is the single entry point for every AI tool (Claude Code, Gemini CLI, OpenCode, Codex). Normative keywords (**MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT**, **MAY**) follow BCP 14 (RFC 2119 / RFC 8174).

---

## 1. Source-of-Truth Precedence

When two documents disagree, the higher one wins. **Stop and report the conflict** in the pull request — never pick silently.

1. **Requirements & Scope:** [`docs/SRS.md`](docs/SRS.md) (`SRS-DAWA` v0.7.1) — functional requirements (`FR-*`), non-functional requirements (`NFR-*`), invariants (`INV-01`–`INV-31`), parameters (`P-*`), state models (§7.3), permission matrix (§5.13), and release stages (Appendix F).
2. **Decisions:** [`docs/adr/`](docs/adr/README.md) (`ADR-0001`–`ADR-0028`) — binding architectural decisions (`ADR-0001` Accepted; `ADR-0002`–`ADR-0028` Proposed working defaults pending supervisor review per `G1-01`).
3. **Architecture:** [`docs/SAD.md`](docs/SAD.md) (`SAD-DAWA`) — bounded contexts, runtime flows, physical data model, concurrency & lock order (§10.5), security (ASVS 5.0.0 L2, §13), privacy (§14), observability (§18), and delivery phases (§20).
4. **Agent Rules & Guides:** this file, [`.agents/rules/`](.agents/README.md) (`00`–`08`), and [`docs/standards/`](docs/standards/architecture.md) (`architecture.md`, `contributing.md`, `design.md`).
5. **Audit & Backlog:** [`docs/audit-and-remediation-plan.md`](docs/audit-and-remediation-plan.md) — baseline gap analysis, P0/P1/P2 defect register, and sequenced Workstreams `WS-0`–`WS-6`. The register is a list of claims about one day; Part 5 says which of them hold.
6. **Local reference copies:** `scmp401-2026-team-sigma/` and `nestjs-boilerplate/` (gitignored). Read for structural patterns; never import from them or copy defaults that conflict with §4.

> **Current state:** `apps/api` (9 modules: `discovery`, `reservation`, `pharmacy`, `catalogue`, `identity`, `administration`, `audit`, `notification`, `demo`), `apps/web`, `packages/{abuse-policy,contracts,database,i18n,medicines}`, 26 SQL migrations (`0000`–`0025`), and `docs/openapi.json` exist. Missing for Pilot (`G1-06`): alerts for requests and reservations (`notification` sends only tests so far), `trust`, `research`, `ROLE=worker`, offline storage, least-privilege DB roles, and closing P0/P1 bugs and remaining Issue 105 debt in [`docs/audit-and-remediation-plan.md`](docs/audit-and-remediation-plan.md).

---

## 2. Agent Rules: One Source for Every Tool

Every rule lives once in `.agents/rules/`. Long guides in `docs/guides/` are not loaded; a rule says for which work each one has to be opened. **Every agent MUST read all listed files before planning or changing anything.**

<!-- agents:start -->

- @./.agents/rules/00-how-to-work.md (Dawa Constitution & How to Work)
- @./.agents/rules/01-structure-and-references.md (Monorepo Boundaries, Hexagonal Modules & DDD)
- @./.agents/rules/02-web-api.md (Web API, RFC 9457 Errors, Idempotency, Sessions & Logging)
- @./.agents/rules/03-database.md (Database, Drizzle ORM, Schema Ownership, Locking & Migrations)
- @./.agents/rules/04-privacy-and-safety.md (Domain Invariants, Privacy, Clinical Safety & Error-Code Contract)
- @./.agents/rules/05-tests.md (Git Workflow, Backend Testing, Coverage & CI)
- @./.agents/rules/06-web-app.md (Web App Architecture, RBAC, Trilingual RTL & PWA)
- @./.agents/rules/07-documents.md (Contracts, Specifications & Documentation)
- @./.agents/rules/08-frontend-testing.md (Frontend Testing)
- @./docs/standards/architecture.md (How the API is built)
- @./docs/standards/contributing.md (How we work)
- @./docs/standards/design.md (Design rules)
- @./docs/standards/golden-module.md (Golden standard module (`discovery`))

<!-- agents:end -->

| Tool | Entry point | How it loads rules & restrictions |
|---|---|---|
| Claude Code | `CLAUDE.md` → `@AGENTS.md` | Follows `@` imports above; reads `.claude/settings.json` deny list & `.claude/skills/` |
| Gemini CLI | `AGENTS.md` via `.gemini/settings.json` | Follows `@` imports above; reads `.geminiignore` & `.agents/skills/` |
| OpenCode | `AGENTS.md` + `opencode.json` | Loads `instructions` array & read-deny `permissions` from `opencode.json`; `.agents/skills/` |
| Codex | `AGENTS.md` (≤ 32 KiB limit) | Opens each listed rule/guide explicitly; reads `.agents/skills/` |

Agent configuration is generated, never hand-edited:
- **Sources:** `.agents/rules/*.md` (rules), `.agents/skills/<name>/SKILL.md` (repeatable checklists), and `.agents/ignore` (unreadable secret/private patterns).
- **Generated by `pnpm agents:sync`:** the import block above, `CLAUDE.md`, `.gemini/settings.json`, `.geminiignore`, `opencode.json`, `.claude/settings.json` (including empty commit attribution), and `.claude/skills/`.
- **`pnpm agents:check`** runs in CI and fails on stale outputs, drifted `.claude/skills/`, missing referenced paths or `pnpm` scripts, rule total > 120,000 bytes, `AGENTS.md` > 32 KiB, or tool-specific rule files (`AGENTS.override.md`, `GEMINI.md`, `CLAUDE.local.md`, `.claude/rules/`, `.claude/settings.local.json`). See [`docs/adr/0028-one-set-of-rules-for-ai-tools.md`](docs/adr/0028-one-set-of-rules-for-ai-tools.md).

---

## 3. Non-Negotiable Dawa Rules

1. **Patients stay unknown to pharmacies (`INV-03`, `INV-20`).** Nothing sent to a pharmacy or third-party push/messaging channel may contain a patient ID, name, phone number, or location.
2. **No stock directory / anti-enumeration (`INV-11`, `P-11`).** Only the requesting patient sees positive offers (at most `P-11` at one time); negative answers are counted only. Never expose stock on hand or a pharmacy-by-product directory.
3. **Database-first invariants & lock order (`SAD §10.3`, `§10.5`, `ADR-0007`).** Constraints, partial unique indexes, composite FKs, triggers, `READ COMMITTED` row locks in global order (`product -> patient -> request -> reservation -> offer -> listing -> pharmacy`), and guarded `UPDATE ... WHERE ... RETURNING` — never app checks alone.
4. **Controlled substances excluded (`INV-09`) & pharmacist safety gate (`NFR-SAF-03`, `G1-05`).** Controlled products and names are blocked across search, requests, typed names, alternatives, and listings; unverified catalogue data stays off production patients.
5. **No real people until ethics approval (`G1-02`).** Only invented pharmacies, patients, and requests in code, tests, screenshots, and demos.
6. **Appendix F is the scope (`G1-06`, `CR-35`).** Pilot Gate `G1-06` covers 168 FRs (with F.3/F.4 reductions); `CR-35` covers 256 FRs (with B2B switched off until `D-11`). Never build the 9 **Later or optional** FRs (Telegram, GTIN barcode, device fingerprints).
7. **Trilingual RTL support (`NFR-LOC-01`…`05`).** Every user-facing string exists in Kurdish (`ckb`), Arabic (`ar`), and English (`en`) in `packages/i18n/src/messages.ts` with ICU plurals, CSS logical properties, and `<bdi>` isolation.
8. **Pure domain & strict module boundaries (`FF-01`).** `domain/` is plain TypeScript; modules communicate only through `index.ts` facades and jobs in the same transaction (port `Jobs`); schema ownership and context-map direction are enforced by `pnpm deps`.
9. **Strict contracts & zero-PII observability (`NFR-OBS-06`).** API shapes live in `packages/contracts/src/` (`z.strictObject`), validated in and out (`@Answers`); errors are `DomainError` (or `RangeError`/`TypeError` for internal/DB corruption) → RFC 9457; logs allowlist only `apps/api/src/app/logging/log-line.ts` fields.
10. **Secrets & browser storage discipline (`ADR-0013`, `NFR-REL-07`).** Never commit secrets or read `.agents/ignore` targets; never persist patient, request, medicine, or auth data in `localStorage`/`sessionStorage` (offline active reservation uses IndexedDB only).

---

## 4. Deliberate Dawa Overrides of Reference Projects

Do not "fix" Dawa back toward `nestjs-boilerplate` or `scmp401-2026-team-sigma` defaults:

| Area | Reference Default (`nestjs-boilerplate` / `scmp401`) | Dawa Requirement |
|---|---|---|
| API prefix | `/api` or `/api/v1` | `/v1` (`ADR-0014`); `/health/*` unversioned |
| Ports & DI | Interface + `Symbol('TOKEN')` | Abstract class (port + Nest DI key in one, `SAD §7.4`) |
| Use cases | Multi-method `application/services/` | Single-use-case command handler in `application/commands/` |
| HTTP layer | `presentation/` folder | `interface/` folder (`SAD §7.4`) |
| Async & audit | In-memory events or outbox poller | Trigger-written audit (`ADR-0016`) + `pg-boss` jobs in the same transaction (`ADR-0005`); **no in-memory event bus** |
| Infrastructure | PostgreSQL + Redis | PostgreSQL 18 only (`ADR-0004`); no Redis in R1 (`UNLOGGED` table for throttles planned; in memory today) |
| Auth & sessions | JWT + Passport or double-submit CSRF | `@nestjs/authentication` opaque `__Host-dawa_sid` cookies + 3 origins + Fetch Metadata JSON CSRF (`ADR-0009`, `ADR-0025`) |
| Idempotency | `X-Idempotency-Key`, `409` mismatch | `idempotency-key` header (`@Once()`), `kernel.command`, `422 key-used` (`packages/contracts/src/command.ts`) |
| Errors | `HttpException` or `ERR_*` catalog | `DomainError(code, safeDetail)` (`ERRORS` kebab-case codes) → RFC 9457 (`problem.ts`) |
| API contracts | DTO classes or `@workspace/api-types` | Zod `z.strictObject` in `packages/contracts/src/` checked in & out (`@Answers`) |
| Web UI | Next.js / shadcn + Tailwind | Vite 8 + React 19 + Mantine 9 RTL + Leraw + TanStack Router (`ADR-0013`; PWA and offline planned) |
| Database tests | PostgreSQL container only | Dual embedded PGlite (`@electric-sql/pglite`) + PostgreSQL 18 (`ADR-0023`) |
| Package policy | Standard pnpm catalog | `pnpm-workspace.yaml` catalog + `minimumReleaseAge: 1440` + `blockExoticSubdeps` + `strictDepBuilds` |

---

## 5. Target Repository Layout

```text
ConnectedHealth/
├── AGENTS.md / CLAUDE.md / opencode.json / .geminiignore / .gemini/settings.json / .claude/{settings.json,skills/}
├── .agents/{README.md,ignore,rules/00..08,skills/<name>/SKILL.md}
├── .github/{workflows/,scripts/{agents.mjs,check-docs.py,check-conventions.sh},rulesets/}
├── apps/
│   ├── api/                        # NestJS 12 + Fastify 5 modular monolith (api + planned worker role)
│   │   ├── src/app/                # settings, database, access, audit context, commands, live SSE, logging, errors, health
│   │   ├── src/cli/                # operator CLIs (invite-administrator, manage-parameters, manage-pharmacies, search-audit)
│   │   ├── src/shared-kernel/      # cross-module ports, Actor, DomainError, Parameters, Transactions, Time, LiveNews
│   │   ├── src/modules/<ctx>/      # built: identity, pharmacy, catalogue, discovery, reservation, administration, audit, notification, demo
│   │   │                           # planned (Pilot WS-4 / R1-L): trust, research, redistribution
│   │   ├── src/__tests__/          # real-DB integration, INV-xx, concurrency/race, upgrade & openapi tests
│   │   └── dependency-fixtures/    # one deliberate violation per .dependency-cruiser.mjs rule
│   └── web/                        # React 19 + Vite 8 + Mantine 9 RTL (PWA planned) + Playwright e2e/
├── packages/
│   ├── abuse-policy/               # pure rules: may this patient ask once more?
│   ├── contracts/                  # Zod v4 z.strictObject API contracts
│   ├── database/                   # Drizzle schemas + plain SQL migrations (PostgreSQL 18 & PGlite)
│   ├── i18n/                       # trilingual ckb / ar / en ICU message catalogue
│   └── medicines/                  # KMCA official master list, public brands & controlled-substance scripts
└── docs/                           # SRS.md, SAD.md, adr/0001..0028, standards/, audit-and-remediation-plan.md, openapi.json
```

---

## 6. Commands

```bash
pnpm dev                     # watch API + web in demo mode (demo.env)
pnpm demo                    # build and run offline demo server
pnpm build                   # build all workspace apps/packages
pnpm lint                    # oxlint --deny-warnings across workspace
pnpm format                  # oxfmt --write .
pnpm format:check            # oxfmt --check .
pnpm typecheck               # TypeScript 7 strict check via turbo
pnpm deps                    # dependency-cruiser architecture checks
pnpm test                    # unit tests + coverage gates
pnpm test:api                # real-DB API tests (PGlite, or PostgreSQL 18 via TEST_DATABASE_URL)
pnpm test:browser            # Playwright 3-language visual/layout/a11y suite (after pnpm build)
pnpm openapi                 # regenerate docs/openapi.json from NestJS/Zod metadata
pnpm agents:sync             # sync AGENTS.md, CLAUDE.md, .geminiignore, opencode.json, .claude/*
pnpm agents:check            # CI check for agent rules, byte caps, paths, scripts, and mirrors
pnpm issue:check <n>         # validate issue state, labels, stage, and assignee before work
pnpm issue:start <n>         # claim issue (WIP=1) and branch from fresh origin/develop
pnpm verify:fast             # fast inner loop: agents:check + lint + format:check + typecheck + deps + test
pnpm verify:pr               # pre-push gate: branch, rebase on origin/develop, commits, docs + verify:fast
pnpm medicines:update        # refresh official KMCA list
pnpm medicines:names         # refresh brand and ar/ckb names
pnpm check                   # agents:check + lint + format:check + typecheck + deps + test + build + test:api
```

Operator CLIs: `pnpm invite:administrator`, `pnpm audit:search`, `pnpm parameters`, `pnpm pharmacy`.

---

## 7. End-to-End Agentic Workflow (Sync → Issue → Branch → Test-First → Verify → PR)

Follow `.agents/skills/deliver-issue/SKILL.md` end-to-end on every task:

0. **Sync & Orient:** Check `git status -s`, `git fetch origin --prune`, fast-forward `develop` (`git pull --ff-only origin develop`), and review recent commits + open PRs (`gh pr list --state open`).
1. **Issue Intake & Claiming:** Search open issues first (`gh issue list`). If opening one, use `.github/ISSUE_TEMPLATE/` (`feature.yml`, `bug.yml`, `requirement-change.yml`) and apply all four label axes from `.github/labels.tsv` (`type:*`, `module:*`, `priority: P0..P3`, `stage: prototype|pilot|launch|later`). If claiming an existing issue, run `pnpm issue:check <n>` and `pnpm issue:start <n>` (WIP = 1).
2. **Branch:** Create `<type>/<issue>-<slug>` from `origin/develop` (`pnpm issue:start <n>` or `git switch --create <type>/<n>-<slug> origin/develop`). Never commit to `main` or `develop`.
3. **Spec & Reference Read:** Read `docs/SRS.md` (IDs + Appendix F), `docs/adr/`, `docs/SAD.md`, `.agents/rules/`, `docs/standards/` (especially `docs/standards/golden-module.md`), `docs/audit-and-remediation-plan.md`, `apps/api/src/modules/discovery/`, `scmp401-2026-team-sigma/`, and `nestjs-boilerplate/` (applying §4 overrides).
4. **Design & Stop-Gate:** Draft states, Value Objects, ports, tables, lock order, contracts, i18n keys, tests, and exact files; stop at any §9 trigger before coding.
5. **Test-First Implementation:** Write failing `INV-xx` / `FR-*` tests first, implement vertically (`domain/` → `commands/` → `infrastructure/` → `interface/` → `apps/web/`), break the rule once to verify test failure, and refactor cleanly.
6. **Docs & Contracts Sync:** Update `docs/openapi.json` (`pnpm openapi`), `docs/SAD.md`, ADRs, `docs/audit-and-remediation-plan.md`, and `.agents/` (`pnpm agents:sync`) in the same PR.
7. **Verify:** Run `pnpm verify:pr` and `pnpm check` (plus PG 18 `TEST_DATABASE_URL=... pnpm test:api`, `pnpm build && pnpm test:browser` for UI/API, and `python3 .github/scripts/check-docs.py` for docs). Report exact output and untested gaps.
8. **Commit, Rebase, Push & PR:** Commit with Conventional format (zero AI lines), rebase onto latest `origin/develop` (`.github/rulesets/develop.json` requires up-to-date branches), push, open PR with `Closes #<n>` and full `.github/pull_request_template.md`, and verify all 5 checks via `gh pr checks`.

Checklist before finishing:
- [ ] Synced from `origin/develop`, issue claimed & properly labeled (`.github/labels.tsv`), branch `<type>/<issue>-<slug>`.
- [ ] SRS requirement, stage (`G1-06` vs `CR-35`), ADRs, and rules checked; contradictions reported.
- [ ] `domain/` pure TypeScript; `application/` uses ports (`Time`, `Transactions`, `LiveNews`, `Parameters`, no `new Date()`/`node:crypto`).
- [ ] Tests first (`INV-xx` / `FR-*` titles), boundaries & races covered where relevant, no `any` or `@ts-ignore`.
- [ ] Guarded `UPDATE ... WHERE ... RETURNING`, global lock order (`SAD §10.5`), and `database.inTransaction` used for state writes.
- [ ] Contracts (`z.strictObject` + `@Answers`), `@Allow`/`@Public`, `@Once()`, `@RecentlyConfirmed()`, and trilingual `packages/i18n/` updated.
- [ ] `docs/openapi.json` (`pnpm openapi`), `docs/SAD.md`, and rules updated if contracts/architecture changed.
- [ ] Rebased on `origin/develop`, Conventional Commit (`Closes #<n>`), zero AI trailers, PR template & `gh pr checks` green.

---

## 8. Git & AI Assistance

- Branch from `origin/develop`: `<type>/<issue>-<slug>`, one issue per PR with `Closes #<n>`. Direct pushes to `main` and `develop` are blocked (`.github/rulesets/develop.json` requires squash merge, code-owner review, up-to-date branch, and 5 green checks).
- Conventional commits & PR titles: `type(scope): lowercase summary` (≤ 72 chars, no trailing period), CI-checked by `.github/scripts/check-conventions.sh`.
- **AI `Co-authored-by:` trailers and "Generated with" lines are forbidden in commits** (CI rejects them). Fill in "AI assistance" in `.github/pull_request_template.md`.
- Never claim something is approved or verified unless you ran the check after your final edit and observed it pass.

---

## 9. Stop and Ask

Stop and ask a person before:
- adding a dependency, database table/schema/role, permission, stage, or module;
- changing any SRS requirement (`NFR-ORG-08`), Appendix F stage, or an accepted ADR;
- changing anything touching sign-in, audit, consent, retention, or research export (`NFR-ORG-12` requires both authors before merge);
- sending any data outside the project or resolving a contradiction between two documents.
