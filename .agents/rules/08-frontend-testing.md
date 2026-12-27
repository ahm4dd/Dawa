# Rule 08: Frontend Testing

> **Applies to:** `apps/web/src/**`, `apps/web/e2e/**`, `packages/i18n/**`

## Strategy

| Layer | Scope | Location | Tools |
|---|---|---|---|
| Pure unit | API retry/idempotency, clock, opening calendar, passkeys, request-state helpers, i18n parity | Colocated `*.spec.ts` | Vitest |
| Component & hook integration *(WS-5 target; Testing Library and MSW are new dependencies, so a person says yes first)* | Feature screens, forms, dialogs, hooks with providers & simulated HTTP errors | Colocated `*.spec.tsx` | Vitest + Testing Library + MSW (`onUnhandledRequest: 'error'`) |
| Browser E2E | Full patient, pharmacy, admin & onboarding journeys in `ckb`, `ar`, `en`; visual/a11y gates (offline: planned) | `apps/web/e2e/*.spec.ts` | Playwright + built API |

## Unit & Component Integration Rules

- Colocate unit and component tests beside the module they verify (`apps/web/src/lib/api.spec.ts`).
- When Testing Library + MSW are installed (WS-5):
  - Configure a shared `renderWithProviders` helper providing a fresh `QueryClient` (`retry: false`, `staleTime: 0`), memory router, Mantine `DirectionProvider`, and `i18next`.
  - Intercept HTTP requests with MSW using `onUnhandledRequest: 'error'` so unexpected requests fail loudly. MUST NOT mock `fetch`, `apps/web/src/lib/api.ts`, or TanStack Query hooks. (`apps/web/src/lib/api.spec.ts` replaces `fetch`, because `api.ts` itself is what it tests.)
  - Type MSW handler payloads directly from `packages/contracts/src/` schemas, and return real RFC 9457 `application/problem+json` bodies (`code`, `status`, `detail`, `instance`) on error paths.
  - Drive interactions with `userEvent` and query elements by ARIA role and accessible name (`getByRole('button', { name: ... })`) — avoid `data-testid` or CSS class selectors.
  - Assert SRS safety and UX invariants: pending submit buttons disabled while mutating, `Idempotency-Key` reused on retry, `role="alert"` error banners rendered on errors, restricted controls absent when `may` lacks capability, and zero PII written to `localStorage`/`sessionStorage`.
  - Run automated `axe-core` accessibility assertions on every form and dialog test.
- MUST NOT commit `.skip`, `.only`, or arbitrary `setTimeout` waits (`findBy*` / `waitFor` only).

## Browser E2E Rules (`apps/web/e2e/`)

- Every journey that a person goes through from start to end MUST run in all three languages (`ckb`, `ar`, `en`), as `apps/web/e2e/flow.spec.ts` does with `for (const language of languages)`. Every new screen, menu and question is checked for contrast in light **and** dark, as in `apps/web/e2e/comfort.spec.ts`. A test of one detail, such as a gesture, runs once. Target: one test of **runtime language switching** between LTR and RTL; none does it yet.
- Verify responsive geometry, zero horizontal overflow, zero clipping/overlap (`expectToFit`), pixel-level WCAG luminance contrast (`expectContrast`), >= 44x44 px touch targets, 320/360 px viewports, 200% text zoom, and reduced-motion transitions (`apps/web/e2e/comfort.spec.ts`).
- Playwright starts the built server with an embedded database (`apps/web/playwright.config.ts`), so run `pnpm build` first. Every test resets the one shared demo, so there is one worker.
- WS-5 mandatory E2E additions: `@axe-core/playwright` WCAG 2.2 AA scans (a new dependency), WebKit and Firefox smoke runs, and airplane-mode offline active-reservation verification (`NFR-REL-07`).
- After renaming any API endpoint, contract field, or CLI helper, search `apps/web/e2e/` (`apps/web/e2e/accounts-server.mjs`, `apps/web/e2e/licences-server.mjs`), because `.mjs` E2E harnesses are not checked by `tsc`.
