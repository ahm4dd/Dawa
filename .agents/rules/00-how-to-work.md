# Rule 00: Dawa Constitution & How to Work

> **Applies to:** every change (always read).

Project-wide principles and hard engineering rules. Every other rule, guide, and agent instruction MUST comply with this document.

## Normative Language

The key words **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT**, and **MAY** follow [BCP 14](https://www.rfc-editor.org/info/bcp14) (RFC 2119, RFC 8174) when written in capitals. "Never" and "always" are equivalent to MUST NOT and MUST.

## Source-of-Truth Precedence

When two documents disagree, the higher one wins:

1. `docs/SRS.md` (`SRS-DAWA` v0.7.11) — functional/non-functional requirements, invariants (`INV-01`–`INV-31`), parameters (`P-*`), state models (§7.3), permission matrix (§5.13), launch gates (§12.5), and stage plan (Appendix F).
2. `docs/adr/` (`ADR-0001`–`ADR-0028`) — binding architectural decisions (`ADR-0001` Accepted; `ADR-0002`–`ADR-0028` Proposed defaults pending supervisor review per `G1-01`).
3. `docs/SAD.md` (`SAD-DAWA`) — system architecture, lock order (§10.5), security (§13), privacy (§14), observability (§18), and delivery roadmap (§20).
4. `AGENTS.md`, `.agents/rules/*`, and `docs/standards/*` — daily engineering rules and guides.
5. `docs/audit-and-remediation-plan.md` — Pilot gap register, P0/P1/P2 defects, and Workstreams `WS-0`–`WS-6`.
6. `scmp401-2026-team-sigma/` and `nestjs-boilerplate/` — local, gitignored references only.

If you find a contradiction between any two documents, **stop, report it, and ask** — never silently resolve it. Fix editorial drift in the same PR or log normative Change Requests for author/supervisor sign-off (`NFR-ORG-08`).

## Core Engineering Principles

- **Library-first:** Reuse existing workspace packages (`packages/contracts/`, `apps/api/src/shared-kernel/`, NestJS, Drizzle, Mantine, `i18next`) before writing bespoke code.
- **Stage-first (`Appendix F`):** Verify whether a feature belongs to Pilot Gate (`G1-06`: 168 FRs with F.3/F.4 reductions), `CR-35` Public Launch (220 FRs), or `B2B-OFF` (36 FRs, switched off until `D-11`). MUST NOT build **Later or optional** items (9 FRs).
- **Test-first:** Red → Green → Refactor. Write a failing test named after its rule (`INV-xx`, `FR-*`) before implementing a fix or rule, then break the code once on purpose to confirm the test catches regressions.
- **Pure-domain & port-isolated:** Keep business rules in pure TypeScript `domain/` and isolate DB, clocks, randomness, push gateways, and live events behind ports.
- **Module & feature isolation:** Backend modules communicate only through `index.ts` facades and jobs in the same transaction (port `Jobs`, `ADR-0005`); frontend features never cross-import.
- **Privacy & safety by default:** Anonymity (`INV-03`, `INV-20`), anti-enumeration (`INV-11`), controlled-substance blocking (`INV-09`), idempotency (`@Once()`), RBAC (`@Allow()`), and allowlisted logging (`NFR-OBS-06`) are part of "done", never follow-up work.
- **Mechanical over manual (`ADR-0028`):** Whatever a linter, TypeScript type, dependency-cruiser rule, PostgreSQL trigger, or CI test can enforce belongs there first.

## Hard Rules

- `domain/` MUST remain plain TypeScript: zero `@nestjs/*`, `drizzle-orm`, `pg`, `node:*`, `@dawa/contracts`, or `zod` imports.
- MUST NOT expose patient identity, phone numbers, or coordinates to pharmacies (`INV-03`) or third-party channels (`INV-20`).
- MUST NOT expose stock quantities on hand or product-holder directories (`INV-11`).
- MUST NOT bypass database invariants (`SAD §10.3`) with application-only checks; state transitions require guarded `UPDATE ... WHERE ... RETURNING` and global lock order (`SAD §10.5`).
- MUST NOT invent medicine names, strengths, brands, translations, legal rules, or requirements (`ADR-0024`, `ADR-0027`, `NFR-SAF-03`).
- MUST NOT silence checks: no `any`, no `@ts-ignore`, no `@ts-expect-error`, no disabled lint rules, and no `.skip`/`.only` tests without a documented issue reason beside them.
- MUST NOT commit secrets, `.env` files, `RESEARCH-GUIDE.md`, or real patient/pharmacy data (`G1-02`).
- MUST NOT push directly to `main` or `develop`, and MUST NOT alter SRS requirements or Appendix F stages without recorded human sign-off (`NFR-ORG-08`).

## End-to-End Agentic Execution Loop (`.agents/skills/deliver-issue/SKILL.md`)

1. **Sync & orient first:** Verify `git status -s` is clean, run `git fetch origin --prune`, fast-forward `develop` (`git switch develop && git pull --ff-only origin develop`), and inspect `git log -n 10 --oneline` + `gh pr list --state open`.
2. **Issue intake, labels & claiming:** Search `gh issue list --state open`. If creating a new issue, use `.github/ISSUE_TEMPLATE/` and apply all four label axes from `.github/labels.tsv` (`type:*`, `module:*`, `priority:*`, `stage:*`); security reports go to `SECURITY.md`, never public issues. If picking up an existing issue (`gh issue view <n>`), verify it is open, unblocked, not `stage: later`, and unassigned, then claim it (`gh issue edit <n> --add-assignee @me`, WIP = 1).
3. **Branch from `origin/develop`:** `git switch --create <type>/<issue>-<slug> origin/develop` (Rule 05). Never commit to `main` or `develop`.
4. **Read specs & references:** Read the named SRS IDs (`docs/SRS.md`), matching ADRs, `docs/SAD.md`, `docs/audit-and-remediation-plan.md`, `apps/api/src/modules/discovery/`, `scmp401-2026-team-sigma/`, and `nestjs-boilerplate/` (Rule 01). MUST NOT write structure from memory.
5. **Design & Stop-Gate:** For more than a small fix, write a short design (states, Value Objects, ports, tables, lock order, tests, and exact files) and check `AGENTS.md` §9 triggers before editing code.
6. **Test-first & scoped diff:** Write failing `INV-xx` / `FR-*` tests first, implement cleanly, break the rule once to verify test failure, and keep diffs strictly scoped to the issue (`NFR-ORG-09`). Refactoring MUST NOT weaken assertions.
7. **Sync docs/contracts, verify & push:** Update `docs/openapi.json` (`pnpm openapi`), `docs/SAD.md`, ADRs, and `.agents/` (`pnpm agents:sync`) in the same PR; run `pnpm check` (plus PG 18 / Playwright / `check-docs.py` as applicable); rebase onto `origin/develop` before pushing; open a PR with `Closes #<n>` and full `.github/pull_request_template.md`, and verify all 5 checks via `gh pr checks`.

## AI-Assisted Work & Quality Gates

- Commits MUST NOT credit an AI tool (no `Co-authored-by:` AI trailers and no "Generated with" lines; CI rejects them). Disclose AI assistance in `.github/pull_request_template.md`.
- MUST NOT report something as approved, checked, or verified unless you ran the command after your final edit and observed it pass. Report what was not tested.

Run before concluding work:

```bash
pnpm check          # agents:check, lint, format:check, typecheck, deps, unit tests, build, test:api
pnpm test:api       # set TEST_DATABASE_URL for PostgreSQL 18 alongside embedded PGlite
pnpm test:browser   # Playwright 3-language suite when UI or API changes
pnpm openapi        # update docs/openapi.json when HTTP routes or contracts change
python3 .github/scripts/check-docs.py   # when docs/ changes
```

## Regulatory & Industry Baselines

- **Domain & Clinical Safety (`DR-01`–`DR-21`):** controlled-substance exclusion (`INV-09`), pharmacist catalogue verification (`NFR-SAF-03`), pack-only quantities (`INV-23`), Rx & emergency notices (`FR-REQ-016`), recall batch acknowledgement (`FR-ADM-044`), and ethics gate (`G1-02`).
- **Privacy & Security:** OWASP ASVS 5.0.0 Level 2 (`NFR-SEC-01`), OWASP API Security Top 10, LINDDUN privacy strategies (`SAD §14`), STRIDE (`SAD §13.4`), RFC 9110 (HTTP), RFC 9457 (Problems), RFC 6901 (JSON Pointer), RFC 8785 (JSON Canonicalization), RFC 8291/8292 (Web Push / VAPID), WCAG 2.2 AA (`NFR-ACC-01`), Conventional Commits 1.0.0, and Twelve-Factor App configuration.
