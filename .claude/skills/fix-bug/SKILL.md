---
name: fix-bug
description: Deterministic test-first bug-fixing workflow for Dawa backend, database, and frontend defects.
---

# Fixing a Bug Safely in Dawa (`Red -> Green -> Break-Once -> Verify`)

1. **Sync & claim**
   - Run `pnpm issue:check <n>` and `pnpm issue:start <n>` (or follow `.agents/skills/deliver-issue/SKILL.md` Phases 0–2) on a clean tree from `origin/develop`.

2. **Locate root cause against the spec**
   - Check the defect against `docs/SRS.md` (`FR-*`, `INV-*`, `NFR-*`), `docs/SAD.md`, and `docs/audit-and-remediation-plan.md`.
   - Identify whether the bug breaks a database invariant (needs SQL migration + trigger/constraint), an application handler rule, or a frontend contract/UI behaviour.

3. **Write a failing reproduction test FIRST (Red)**
   - Add a test named after the invariant or requirement (`INV-27 ...`, `FR-RES-010 ...`, or Playwright E2E in `apps/web/e2e/`).
   - Run the targeted test and **observe it fail for the exact bug reason** before changing production code.

4. **Apply the minimal, spec-compliant fix (Green)**
   - Follow `docs/standards/golden-module.md` (`apps/api/src/modules/discovery/`) for backend fixes and `Rule 06` / `docs/standards/design.md` for frontend fixes.
   - Keep the diff strictly scoped to the bug; never weaken existing assertions or silence lint/type checks.

5. **Break once & run full gates**
   - Temporarily revert or break the fix once to prove your new test catches it, restore, then run `pnpm verify:pr` (plus `pnpm test:api` on PostgreSQL 18 and `pnpm build && pnpm test:browser` when API or UI changed).
