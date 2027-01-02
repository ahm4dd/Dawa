---
name: deliver-issue
description: End-to-end engineering workflow for delivering a Dawa issue from repository sync, issue intake and labeling, branching, design, test-first implementation, documentation sync, verification, and PR submission.
---

# End-to-End Issue Delivery Workflow

Follow every phase in order. Never skip ahead to coding before syncing, claiming/labeling an issue, branching from `origin/develop`, and reading the specs.

## Phase 0 — Sync & Orient (Before Everything Else)

1. Check local workspace cleanliness (`git status -s`). Never mix work across branches.
2. Fetch and prune remote refs, then fast-forward `develop`:
   ```bash
   git fetch origin --prune
   git switch develop
   git pull --ff-only origin develop
   ```
3. Inspect recent merged commits (`git log -n 10 --oneline`) and open PRs (`gh pr list --state open`) so you do not duplicate or collide with active work.

## Phase 1 — Issue Intake, Labeling & Claiming

1. Search open issues (`gh issue list --state open --limit 50`).
2. **If opening a new issue:**
   - Never file security vulnerabilities publicly (follow `SECURITY.md`) and never paste real patient/pharmacy data.
   - Use `.github/ISSUE_TEMPLATE/feature.yml`, `.github/ISSUE_TEMPLATE/bug.yml`, or `.github/ISSUE_TEMPLATE/requirement-change.yml` (naming Goal, SRS/ADR/INV IDs, Appendix F stage, and testable acceptance criteria).
   - Apply labels strictly from `.github/labels.tsv` across all four axes:
     - **Type (1):** `type: feature` | `type: bug` | `type: docs` | `type: chore` | `type: requirement` | `type: epic`
     - **Module (1+):** `module: catalogue` | `module: pharmacy` | `module: request` | `module: reservation` | `module: notification` | `module: account` | `module: research` | `module: web` | `module: repo`
     - **Priority (1):** `priority: P0` | `priority: P1` | `priority: P2` | `priority: P3`
     - **Stage (1):** `stage: prototype` | `stage: pilot` | `stage: launch` | `stage: later`
     - Add `status: blocked` if waiting on another issue or human decision.
3. **If picking up an existing issue (recommended CLI):**
   ```bash
   pnpm issue:check <n>
   pnpm issue:start <n>
   ```
   Or manually: inspect (`gh issue view <n>`), stop if closed, `status: blocked`, `stage: later` (Later or optional in `docs/SRS.md` Appendix F), or already assigned/claimed in an open PR. Keep WIP = 1 open claimed issue per person/agent (`gh issue edit <n> --add-assignee @me`).

## Phase 2 — Branch from Fresh `origin/develop`

Create a work branch matching `.github/scripts/check-conventions.sh` (`<type>/<issue>-<slug>`):

```bash
git switch --create <type>/<issue>-<slug> origin/develop
```

Allowed `<type>` values: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `perf`. Never commit directly to `main` or `develop`.

## Phase 3 — Spec, Rules & Reference Deep-Read

1. Read the named requirements (`FR-*`, `NFR-*`, `INV-*`, `P-*`) and Appendix F stage/reductions (F.3, F.4) in `docs/SRS.md`.
2. Read relevant ADRs in `docs/adr/`, matching sections of `docs/SAD.md`, `.agents/rules/00`–`08`, `docs/standards/*`, and `docs/audit-and-remediation-plan.md`.
3. Inspect the target module, the golden standard module (`apps/api/src/modules/discovery/`, `docs/standards/golden-module.md`), and local references (`scmp401-2026-team-sigma/`, `nestjs-boilerplate/`) while enforcing `AGENTS.md` §4 overrides. Never copy legacy `identity/`, `audit/`, or `staff.service.ts` patterns.

## Phase 4 — Design & Stop-and-Ask Gate

1. Write a concise design first: states, Value Objects, ports, tables/migrations, global lock order (`product -> patient -> request -> reservation -> offer -> listing -> pharmacy`), `@dawa/contracts` schemas, 3-language `packages/i18n/` keys, test matrix, and exact file list.
2. **Stop and ask a person** before crossing any `AGENTS.md` §9 boundary (new dependency/table/schema/role/permission/stage/module, SRS/ADR change, sign-in/audit/consent/retention/research export per `NFR-ORG-12`, external data transmission, or document contradiction).

## Phase 5 — Test-First Implementation (`Red -> Green -> Break-Once -> Refactor`)

1. Write failing tests named with `INV-xx` / `FR-*` first and observe them fail (`FF-04`).
2. Implement cleanly in vertical order: `domain/` → `application/commands/` → `infrastructure/` + SQL migration → `interface/` + `packages/contracts/` → `apps/web/` + `packages/i18n/`.
3. Break the implemented rule once on purpose to confirm the new test fails, restore it, and refactor cleanly without weakening any assertion.

## Phase 6 — Document & Contract Sync (Same PR)

1. Run `pnpm openapi` if HTTP routes or `@dawa/contracts` changed.
2. Update `docs/SAD.md`, `docs/adr/`, `docs/audit-and-remediation-plan.md`, `docs/standards/`, and `.agents/` (`pnpm agents:sync`) in the same PR when architecture, contracts, or rules change.

## Phase 7 — Local Verification Gate

Run all relevant checks after the final edit (`pnpm verify:fast` for quick inner loop, `pnpm verify:pr` before pushing):

```bash
git fetch origin develop   # verify:pr compares with the origin/develop you fetched last
pnpm verify:pr
pnpm check
# For DB/concurrency changes, also test against PostgreSQL 18 (docker compose up -d):
TEST_DATABASE_URL=postgres://dawa:dawa@localhost:5432/dawa pnpm test:api
# For UI/API changes:
pnpm build && pnpm test:browser
# For documentation changes:
python3 .github/scripts/check-docs.py
```

Record exact observed output and explicitly report anything not tested.

## Phase 8 — Commit, Rebase onto `origin/develop`, Push & Open PR

1. Stage only files belonging to the issue. Commit using Conventional Commits (`<type>(<scope>): <lowercase summary>`, ≤ 72 chars, no trailing period, **zero AI trailers or attribution lines**).
2. Re-sync with latest `origin/develop` (`.github/rulesets/develop.json` requires branches to be up to date):
   ```bash
   git fetch origin develop
   git rebase origin/develop
   ```
   Re-run affected checks if the rebase changed any files.
3. Push and open the pull request into `develop`:
   ```bash
   git push -u origin <branch>
   gh pr create --base develop --title "<type>(<scope>): <summary>" --body-file <filled copy of the template>
   ```
4. Fill EVERY section of a copy of `.github/pull_request_template.md` before that, because the convention check wants the issue number (`Closes #<n>`, SRS/ADR traceability, exact verification output, UI screenshots, Not covered, Checklist, and AI assistance).
5. Verify all 5 required checks pass (`gh pr checks <pr>`): Standards, Conventions, Code, API tests, Browser tests. Obtain review from `@ahm4dd` / `@lawand2233` (`.github/CODEOWNERS`), and require **both authors** before merging `NFR-ORG-12` paths. Never merge with failing or running checks.
