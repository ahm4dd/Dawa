---
name: new-screen
description: Step-by-step checklist for building or updating a trilingual RTL React + Mantine screen in Dawa.
---

# Adding or Updating a Screen in `apps/web`

1. **Check stage & boundaries first**
   - Confirm the screen's `FR-*` belongs to the active stage in `docs/SRS.md` Appendix F.
   - Place audience files strictly inside canonical subfolders of `apps/web/src/features/<audience>/{pages,components,hooks,lib}/` (export routes from `index.ts`). Never import across sibling features (`apps/web/.dependency-cruiser.mjs`); promote shared UI to `apps/web/src/components/`, shared React hooks (`use-*.ts`) to `apps/web/src/hooks/`, and shared non-hook logic to `apps/web/src/lib/`.

2. **Wire server data & permissions safely (`Rule 06`)**
   - Perform all HTTP calls exclusively via `apps/web/src/lib/api.ts` (`get()` for reads, `command()` with per-intent `Idempotency-Key` retry reuse for routes with `@Once()`, `post()` for the few without), typed and runtime-parsed via `packages/contracts/src/`.
   - Hide restricted UI strictly with `useMay('<capability>')`; never compute permissions from raw `kind` or `role`.
   - Invalidate only affected TanStack Query keys by topic/entity — never call blanket `invalidateQueries()`.
   - Never persist patient, request, medicine, or auth data to `localStorage` or `sessionStorage`.

3. **Follow trilingual RTL, Liquid Glass & accessibility rules (`docs/standards/design.md`)**
   - Externalise every user-facing string in `packages/i18n/src/messages.ts` across Kurdish (`ckb`), Arabic (`ar`), and English (`en`) with accurate ICU plurals.
   - Use CSS logical properties (`inline-start`, `padding-inline`, `margin-block`) — never `left`/`right`. Wrap medicine names, strengths, references, and pickup codes in `<bdi>`.
   - Use tokens from `apps/web/src/theme/tokens.css` only (no hardcoded hex outside `tokens.css` and `apps/web/src/components/medicine-picture.tsx`; use easing `--soft`/`--spring`/`--away`, never colour tokens).
   - Handle loading, empty, error (with recovery), and offline states; confirm destructive actions; disable duplicate submits while pending.

4. **Verify across languages, themes & viewports (`Rule 08`)**
   - Add/update Playwright E2E coverage in `apps/web/e2e/` checking `ckb`, `ar`, `en` for a whole journey, light & dark themes, 320/360 px width, 200% text zoom, 44x44 px touch targets, and contrast.
   - Look at the changed screen yourself, in one right-to-left language too, before you say that it is done.
   - Run `pnpm verify:fast && pnpm build && pnpm test:browser`.
