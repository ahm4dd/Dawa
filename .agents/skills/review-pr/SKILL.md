---
name: review-pr
description: Skeptical fresh-context reviewer checklist for verifying any Dawa diff before committing, pushing, or merging.
---

# Skeptical PR Review Checklist (Binary Gate)

Inspect `git diff origin/develop...HEAD` with fresh eyes. Any **NO** bounces the PR back before push or merge.

1. **Scope & stage (`Appendix F`):** Does every change belong to the single linked issue, and is it within Pilot (`G1-06`) / `CR-35` scope (zero **Later or optional** features)?
2. **No golden-standard regressions (`docs/standards/golden-module.md`):** Do new/refactored backend files match `apps/api/src/modules/discovery/` (pure `domain/` + Value Objects, single-use-case `commands/*.handler.ts` with fake-port unit tests, `interface/mappers/`, zero `new Date()`/`Date.now()`/`node:crypto` in `application/`)?
3. **Privacy & anti-enumeration (`INV-03`, `INV-11`, `INV-20`, `NFR-OBS-06`):** Zero patient fields (`patientId`, `phone`, `name`, coordinates) in pharmacy shapes, push payloads, logs, or errors?
4. **Database invariants & lock order (`SAD §10.3`, `§10.5`):** Locks acquired in global order (`product -> patient -> request -> reservation -> offer -> listing -> pharmacy`), `database.inTransaction`, guarded `UPDATE ... WHERE ... RETURNING`, SQL `now()` / `Time.now()`, and migrations tested on both PGlite and PostgreSQL 18?
5. **API contracts & security (`Rule 02`):** `@Allow()` or `@Public()` on every route, `@Once()` on state mutations (or a reason in `apps/api/src/__tests__/repeats.spec.ts`), `@RecentlyConfirmed()` on admin/access changes, `z.strictObject` + `@Answers()`, `docs/openapi.json` updated (`pnpm openapi`)?
6. **Frontend & i18n (`Rule 06`, `Rule 08`):** Permissions via `useMay()`, `lib/api.ts` (`command()` with `@Once()`, otherwise `post()`), trilingual strings (`ckb`, `ar`, `en`) with ICU plurals, CSS logical properties & `tokens.css`, no PII in `localStorage`/`sessionStorage`, and Playwright 3-language checks green?
7. **Test integrity (`Rule 05`):** Failing test written first, `INV-xx`/`FR-*` test names, boundary cases covered, zero `.skip`/`.only`/`any`/`@ts-ignore`?
8. **Git & docs hygiene (`Rule 07`):** Rebased on `origin/develop`, Conventional Commit & PR title (`<= 72` chars), zero AI trailers/attributions, `.github/pull_request_template.md` complete, `NFR-ORG-12` both-author review flagged if sign-in/audit/consent/retention/research changed, and `pnpm verify:pr` green?
