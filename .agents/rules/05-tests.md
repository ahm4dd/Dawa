# Rule 05: Git Workflow, Backend Testing, Coverage & CI

> **Applies to:** every change (`**/*.spec.ts`, `apps/api/src/__tests__/**`).

Frontend unit, component, and Playwright E2E rules live in `.agents/rules/08-frontend-testing.md`. Human workflow details live in `docs/standards/contributing.md`.

## Repository Sync, Issue Intake & Exact Label Taxonomy

- **Sync before work:** Always run `git fetch origin --prune`, fast-forward local `develop` (`git pull --ff-only origin develop`), and inspect `gh pr list --state open` before opening or claiming an issue.
- **Templates & labels (`.github/ISSUE_TEMPLATE/`, `.github/labels.tsv`):** New issues MUST use `feature.yml`, `bug.yml`, or `requirement-change.yml` (security issues go to `SECURITY.md`, never public issues) and carry labels across all four axes:
  - `type: feature` | `type: bug` | `type: docs` | `type: chore` | `type: requirement` | `type: epic`
  - `module: catalogue` | `pharmacy` | `request` | `reservation` | `notification` | `account` | `research` | `web` | `repo`
  - `priority: P0` (guarantee broken) | `priority: P1` (needed for stage) | `priority: P2` | `priority: P3`
  - `stage: prototype` | `stage: pilot` | `stage: launch` | `stage: later` (plus `status: blocked` when waiting)
- **Claiming & WIP = 1:** Before starting an existing issue (`gh issue view <n>`), confirm it is `OPEN`, not `status: blocked`, not `stage: later`, and unassigned; claim it (`gh issue edit <n> --add-assignee @me`) and finish or hand back one issue before claiming another.

## Branching, PR Rules & Conventional Commits (`.github/scripts/check-conventions.sh`, `.github/rulesets/develop.json`)

- `main` holds releases only (PRs from `develop` or `release/x.y.z` / `hotfix/x.y.z`). `develop` is the integration branch. Direct pushes to either are blocked.
- Work branches: `<type>/<issue>-<slug>` (`feat/42-reservation-confirm`), cut from latest `origin/develop`. One issue per branch and PR.
- Commit subjects & PR titles MUST match `<type>(<scope>): <lowercase summary>` (≤ 72 chars, lowercase or backtick start after `: `, no trailing period):
  - **Types:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `perf`.
  - **Scopes:** `acc`, `pha`, `cat`, `req`, `rsp`, `res`, `not`, `b2b`, `abu`, `adm`, `aud`, `rsh`, `srs`, `arch`, `report`, `infra`, `api`, `web`, `db`, `i18n`, `repo`, `deps`.
- Rebase onto latest `origin/develop` (`git fetch origin develop && git rebase origin/develop`) before pushing: `.github/rulesets/develop.json` requires branches to be up to date, squash merge, code-owner review (`.github/CODEOWNERS`: `@ahm4dd`, `@lawand2233`; either can approve), resolved conversations, and all 5 green checks (`gh pr checks`). GitHub cannot ask for two approvals on some paths only: that both authors read `NFR-ORG-12` changes before the merge is held by the pull request template and by people.
- Every PR into `develop` MUST contain `Closes #<issue>` in the PR body and complete `.github/pull_request_template.md`, including **AI assistance**.
- Commits MUST NOT include AI `Co-authored-by:` trailers or "Generated with" lines; CI rejects them.

## Backend Test Strategy

| Layer | What it proves | Where | Tools |
|---|---|---|---|
| Domain unit & property | Aggregates, Value Objects, state transitions, mappers, search, abuse-policy (planned) | Colocated `*.spec.ts` beside source | Vitest (+ target `fast-check` property tests, a new dependency) |
| Application handler unit | Command orchestration, port calls, error & lock branching via `new Handler(...fakes)` | Colocated `*.handler.spec.ts` | Vitest + typed fakes, as in `apps/api/src/modules/discovery/application/testing/discovery-fakes.ts` (the five handlers of `discovery` have them; the others follow) |
| Real-DB API & invariants | HTTP routes, `@Allow` RBAC, Zod contracts, OpenAPI, SQL triggers & migrations | `apps/api/src/__tests__/*.spec.ts` | Vitest + Nest/Fastify + PGlite & PostgreSQL 18 |
| Concurrency / race (`⚡`) | Parallel transactions paused at the conflict moment | `apps/api/src/__tests__/race.spec.ts` & `suspension-race.spec.ts` | Vitest + PostgreSQL 18 (`TEST_DATABASE_URL`) |

## Mandatory Testing Rules (`NFR-MNT-03`, `FF-04`)

- **Traceability naming:** Every rule test MUST start with its requirement or invariant ID (`INV-04 one active reservation per line`, `FR-RES-010 lapses at confirm_by`). Every invariant (`INV-01`–`INV-31`) and Must FR that is built requires an automated test. No script looks for missing ones yet (`FF-04`): `INV-17` is held by the database, but no test has its name.
- **Red → Green → Break-once:** Write the failing test first and observe it fail. After passing, break the implementation once on purpose to prove the test actually catches regressions.
- **Aggregate-to-trigger parity:** Compare aggregate state transitions step-by-step against PostgreSQL triggers (`apps/api/src/__tests__/request-state.spec.ts`, `apps/api/src/__tests__/reservation-state.spec.ts`, `apps/api/src/__tests__/pharmacy-state.spec.ts`).
- **Deterministic concurrency tests:** Synchronise parallel transactions at the conflict barrier (never retry in a loop and hope). `an invitation that waits while its sender is signed out is refused` in `apps/api/src/__tests__/sign-in.spec.ts` shows how: it holds the lock, and goes on when PostgreSQL says that the other one waits. Locally, PGlite runs serialised on one connection; run real concurrency suites with `TEST_DATABASE_URL` against PostgreSQL 18 (`docker compose up -d`).
- **Never fake PostgreSQL for DB invariants:** Fakes/mocks are ONLY for the ports of a handler (`Time`, `Random`, repositories, facades, push/code gateways) in its unit test, and that proves only the order of the steps and the decisions of the handler, never a rule of the database.
- **System audit context & deterministic inputs:** Direct DB setup in API tests MUST run inside `bySystem(server, ...)` so `INV-14` audit triggers receive an actor. Never rely on random values or wall-clock ordering.
- **Boundary cases are mandatory** for every limit, as soon as it is built (`P-06`..`P-09` and `P-27` are planned): `P-05` (`5` vs `6` lines), `P-23` (`10` vs `11` packs), `P-11` (`5` vs `6` pharmacies), `P-22` (`confirm_by`), `P-04` (`expires_at`), `P-66` (`3` vs `4` reopens), `P-06`..`P-09`, and `P-27` (`5` vs `6` failed pickup lookups).
- **A refactoring keeps every assertion**, and each test still reaches what it was written for.
- **No `.skip`, `.only`, or arbitrary sleeps.** Search `apps/web/e2e/` (`accounts-server.mjs`, `licences-server.mjs`) whenever renaming an API/CLI symbol.

## Vitest & Coverage Gates (`apps/api/vitest.config.mts`, `NFR-MNT-02`)

- Unit project (`pnpm test`) excludes `src/__tests__/**`; API project (`pnpm test:api`) runs `src/__tests__/**/*.spec.ts` on PGlite or PostgreSQL 18.
- **Required (`NFR-MNT-02`):** **>= 80% of the lines across `domain/` AND `application/`**, and **>= 60% overall**. Two gates for `apps/api`: `pnpm test` asks for 85% lines/branches of `domain/` and `settings.ts` from unit tests alone; `pnpm test:coverage` (`apps/api/vitest.measure.config.mts`, in CI) asks unit and API tests together for what they reached: 99% of the lines of both layers, 96% of all. Raise a number when it has risen; lower one only with a reason in the pull request.
- **Gap (WS-5):** `apps/web` and `packages/` are not measured. A line that was reached is not a rule that was proven.

## CI Pipeline & Architecture Fitness Functions (`SAD §17.4–§17.5`)

`.github/workflows/ci.yml` and `.github/workflows/conventions.yml` enforce:

| Job / Check | Scope |
|---|---|
| `standards` | `gitleaks` whole-history secret scan, `actionlint`, `shellcheck`, `check-conventions.test.sh`, `check-docs.py`, `agents.test.mjs`, `pnpm agents:check` |
| `conventions` | Branch name, PR title, commit subjects, no AI trailers, `Closes #<n>` in PR body |
| `code` | `pnpm lint`, `pnpm format:check`, `typecheck`, `deps`, `test`, `build`, `pnpm audit --audit-level high` |
| `api` | Full API suite on embedded PGlite AND PostgreSQL 18 service container side-by-side |
| `browser` | Built app Playwright suite in 4 parts; a part is a quarter of the tests, not a language |

Fitness Functions (`FF-01`–`FF-08`, state in `SAD §17.4`: today `FF-01`, `FF-03`, the missing keys of `FF-07` and, in another way, `FF-08` run in CI; the rest is planned): `FF-01` (`dependency-cruiser` boundaries), `FF-02` (no `sql.raw` interpolation or `dangerouslySetInnerHTML`), `FF-03` (`@Allow`/`@Public` coverage), `FF-04` (`INV-xx`/Must FR test traceability), `FF-05` (migration hygiene), `FF-06` (≤ 250 KB patient JS bundle), `FF-07` (3-language i18n parity), `FF-08` (zero forbidden patient fields in staff/channel contracts).

## Definition of Done

- Implementation matches `docs/SRS.md` stage, `docs/adr/`, `docs/SAD.md`, and rules.
- Failing tests written first; happy path, boundaries, error codes, and races covered.
- `pnpm check` passes (and `pnpm test:browser` when UI/API changes), `pnpm openapi` up to date, zero PII/secrets in logs/errors, PR template complete.
