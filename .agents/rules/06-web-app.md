# Rule 06: Web App Architecture, RBAC, Trilingual RTL & PWA

> **Applies to:** `apps/web/**`, `packages/i18n/**`

Visual, Liquid Glass, motion, and Leraw typography rules live in `docs/standards/design.md`. Read it before changing any screen.

## Stack & Feature Organization (`ADR-0013`)

React 19 · Vite 8 · Mantine 9 RTL · TanStack Router v1 · TanStack Query v5 · `i18next` + `i18next-icu` · `@fontsource-variable/leraw` · `qrcode` · Playwright (`packages` in `pnpm-workspace.yaml`).

```text
apps/web/src/
├── app/          # router, layouts, root providers, ErrorBoundary (routing & shell only)
├── features/     # audience workflows: account, admin, demo, patient, pharmacy
│   └── <name>/   # index.ts + canonical subfolders: {pages, components, hooks, lib}
├── components/   # UI shared by >= 2 features (ErrorNotice, Settings, PharmacyFacts, Sheet, etc.)
├── hooks/        # shared React hooks (use-account, use-live, use-now, etc.; no features/ imports)
├── lib/          # non-hook clients & helpers (api, live-worker, clock, session, i18n, passkey)
└── theme/        # tokens.css, glass.css, layout.css, motion.css, parts.css
```

- **Feature boundary (`apps/web/.dependency-cruiser.mjs`):** Features (`features/<name>/`) MUST NOT import from each other so `patient`, `pharmacy`, and `admin` can deploy on separate origins (`ADR-0009`; whether they do is decided with hosting, `SAD §17.1`). Only `index.ts` belongs at `features/<name>/` root; place all files inside `{pages, components, hooks, lib}` (only create non-empty subfolders). Promote code needed by >= 2 features into `components/`, `hooks/` (`use-*.ts`), or `lib/`.
- **Fold vs new feature:** Fold into an existing feature only if it belongs to the same audience/backend domain and shares its shell; create a new feature when it serves a distinct audience or origin.
- **No backend leaks:** `apps/web` MUST NOT import `@dawa/database`, `drizzle-orm`, `@nestjs/*`, or anything from `apps/api/`.
- **Target environment validation (WS-2):** Validate any `import.meta.env` config via Zod at startup; never place secrets in `VITE_*` variables.

## API Client, Server State & Live Updates

- **Single HTTP gateway:** All server calls MUST go through `apps/web/src/lib/api.ts` — `get()` for reads, `command()` for every route with `@Once()` (it sends the `Idempotency-Key` and uses the same UUID again when it retries), and `post()` for the few without it (signing in, joining, keys and places of an account, staff, invitations, pickup lookup), which MUST NOT be repeated automatically. Validate payloads with `packages/contracts/src/` Zod schemas.
- **Scoped cache invalidation:** Invalidate only affected TanStack Query keys by topic/entity on SSE events or mutations — MUST NOT call blanket `client.invalidateQueries()` with no filter in new code. Two places still do (target WS-1): `apps/web/src/lib/ask-again.ts` and `apps/web/src/components/time-left.tsx`.
- **SSE resilience (`apps/web/src/lib/live-source.ts`, `apps/web/src/lib/live-worker.ts`):** Target WS-1: reconnection with bounded exponential backoff + jitter, a stop on terminal auth errors (`401`/`403`), and a `SharedWorker` `onerror` fallback. Today it tries every 2 s after an error answer; after a lost connection the browser reconnects by itself.
- **Error boundaries & loading states:** `apps/web/src/app/crashed-page.tsx` takes the place of what cannot be loaded or shown. A route directly under the root needs `errorComponent: CrashedApp`; the others get `CrashedPage` by themselves. Every page MUST render loading, empty, error-with-recovery, and offline/disconnected states.

## RBAC & Routing Safety

- The server decides authorization. UI MUST hide unauthorized actions via `useMay('<capability>')` (`apps/web/src/features/pharmacy/lib/current-pharmacy.ts`; for the pharmacy that is open) and MUST NOT branch on raw `kind` or `role` strings to compute permissions. Two places do not follow this yet: `apps/web/src/components/people/team.tsx` asks for `admin`, and pausing does not ask for `pharmacy.pause`.
- Every `AccountKind` (`patient`, `staff`, `admin`, `researcher`, including 0-pharmacy `staff`) MUST resolve to a valid route or safe fallback screen — never an empty page or a redirect loop on `/`. `homeOf` in `apps/web/src/lib/session.ts` has no page yet for a researcher or for staff without a pharmacy; nobody can be one before issue 59.

## Trilingual RTL, Design & Accessibility (`NFR-LOC-*`, `NFR-ACC-*`, `FF-06`, `FF-07`)

- **Three languages (`packages/i18n/src/messages.ts`):** Every user-facing text MUST exist in Kurdish (`ckb`), Arabic (`ar`), and English (`en`) with accurate ICU plural forms (`one`, `two`, `few`, `many`, `other` where needed). Mark unreviewed `ckb`/`ar` strings as draft until native speaker review (`NFR-LOC-05`).
- **Runtime direction sync:** Switching language sets `<html dir>` in `apps/web/src/lib/i18n.ts`. Mantine's `DirectionProvider` watches that attribute (`detectDirection`, on by itself), so menus and sheets follow. Never set the direction in a second place.
- **Logical CSS & bidi:** Use CSS logical properties (`inline-start`, `inline-end`, `padding-inline`, `margin-block`) — never physical `left`/`right`. Wrap medicine names, strengths, references, and pickup codes in `<bdi>`.
- **Design tokens only:** Define colours, radii, shadows, and motion curves in `apps/web/src/theme/tokens.css` (`--soft`, `--spring`, `--away`). Never hardcode hex colours outside `tokens.css` and `apps/web/src/components/medicine-picture.tsx`, and never reference colour variables as animation timing functions.
- **UX safety & WCAG 2.2 AA:** Destructive actions require explicit confirmation (`NFR-USE-06`); pending mutations disable duplicate submits; colour is never the only signal; verify 320/360 px widths, 200% text zoom, keyboard navigation, focus management, 44x44 px touch targets, light/dark themes, and reduced motion (`prefers-reduced-motion`).
- **Bundle budget (`FF-06`, `NFR-PERF-05`; no check measures it yet):** Target initial patient JS bundle `<= 250 KB` compressed (lazy-load non-active locales, secondary audiences, and maps).

## Browser Storage, Offline PWA & Web Push (`ADR-0013`, `NFR-REL-07`, `ADR-0020`)

- **Zero PII in web storage:** `localStorage` may store UI preferences only (`language`, `appearance`, `sound`, `calm`), and `sessionStorage` the demo-actor selection in `DEMO=on` and the time of the last automatic reload (`apps/web/src/main.tsx`). MUST NOT persist patient profiles, requests, medicines, tokens, or auth state in `localStorage`/`sessionStorage`.
- **Offline active reservation (`NFR-REL-07`):** Cache the patient's active reservation (pharmacy details, lines, pickup code/QR) solely in IndexedDB via the PWA Service Worker (planned, WS-4; `vite-plugin-pwa` / Workbox are chosen in `ADR-0013`, not installed yet), cleared once ended.
- **Web Push (`ADR-0020`, WS-4):** Subscribe staff/patient devices via Push API + Service Worker delivery-receipt pings; unauthenticated/lock-screen notifications MUST NOT name medicines (`FR-NOT-021`).
