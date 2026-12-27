# How we work

This page turns SRS §8.3 (NFR-ORG-01…12) into daily steps. The practices are adapted from two projects: the authors' course project `scmp401-2026-team-sigma` and [`oNo500/nestjs-boilerplate`](https://github.com/oNo500/nestjs-boilerplate) (MIT). Where they differ from the SRS or an ADR, the SRS and the ADR win.

## From idea to merge

1. **Issue.** Use a template. Name the requirement and the stage. If the feature is under "Later or optional" in SRS Appendix F, label it for later and stop there.
2. **Branch** from `develop`: `<type>/<issue>-<slug>`, for example `feat/42-reservation-confirm`.
3. **Work.** Write the test for the rule first where you can.
4. **Check** with `pnpm check`.
5. **Pull request** into `develop`, with every section of the template filled in and `Closes #42`.
6. **Merge** when all checks pass. Pull requests into `develop` are squashed, so the title becomes the commit.

`main` holds releases only. A release is a pull request from `develop`, followed by a tag `vMAJOR.MINOR.PATCH`.

## Names

| Thing | Form |
|---|---|
| Types | `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `perf` |
| Product scopes | `acc`, `pha`, `cat`, `req`, `rsp`, `res`, `not`, `b2b`, `abu`, `adm`, `aud`, `rsh` |
| Other scopes | `api`, `web`, `db`, `i18n`, `infra`, `repo`, `deps`, `srs`, `arch`, `report` |
| Commit and title | `type(scope): lowercase summary`, at most 72 characters, no full stop |

[`check-conventions.sh`](../../.github/scripts/check-conventions.sh) checks all of this in CI.

## Review

The rulesets ask for one approval from the other author. Ahmed can merge a pull request without it, because one person cannot approve their own work and the project must not stop when the other author is away. Direct pushes to `main` and `develop` are blocked for everyone. Whoever merges alone asks the other author to read the change afterwards.

**The bypass also skips failed checks.** Before using it, run `gh pr checks <number>` and read the result. Never merge with a failed or running check. This happened once, in pull request 20.

Changes to sign-in, audit or the research export are read by both authors **before** the merge (NFR-ORG-12).

## AI assistance

AI tools may help with code and documents. They all get the same rules: [`AGENTS.md`](../../AGENTS.md), [`.agents/rules/`](../../.agents/README.md) and the guides in this folder ([ADR-0028](../adr/0028-one-set-of-rules-for-ai-tools.md)). After a change there, run `pnpm agents:sync`. The person who opens the pull request is responsible for every line. Commits carry no AI lines; the pull request says which tool was used, what it did and what a person has checked. CI rejects commits with AI credit lines. Commits before 26 December 2026 may still have them.

## Checks in CI

| Check | What it proves |
|---|---|
| Standards | No secrets in the history; workflows are valid; the convention checker works; the rules for AI tools are loaded and name only what exists; SRS, SAD and ADRs agree and every functional requirement has one stage |
| Conventions | Branch, title, commits and issue link |
| Code | Lint, format, types, dependency rules, unit tests, build, no known high or critical vulnerability |
| API tests | The same tests on PostgreSQL 18 and on the embedded database |
| Browser tests | At 360 px: the whole flow in each language, and what can go wrong in it; signing in, staff and licences; notices; contrast, keyboard, large text and small screens |

The last three are skipped when a pull request changes only documents.

## Settings kept in the repository

- Labels: [`.github/labels.tsv`](../../.github/labels.tsv), applied with `.github/scripts/sync-labels.sh`.
- Rulesets: [`.github/rulesets/`](../../.github/rulesets/). GitHub does not read these files by itself. After changing one, apply it with `gh api -X PUT repos/ahm4dd/Dawa/rulesets/<id> --input <file>`.

## Board

| Status | Meaning |
|---|---|
| Backlog | Written down |
| Ready | Clear and not blocked |
| In Progress | Someone is working on it. One issue per person |
| In Review | A pull request is open |
| Done | Merged into `develop` |
