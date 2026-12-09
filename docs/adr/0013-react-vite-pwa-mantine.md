# ADR-0013: React 19 + Vite PWA with Mantine for RTL

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** C-01, C-05, D-01, NFR-PERF-05, NFR-LOC-*, NFR-ACC-01, NFR-REL-07, SAD §8.2.4

## Context and problem statement

Three web clients (patient PWA, staff dashboard, admin/research console) must be fast on low-end phones, fully RTL in Arabic and Kurdish, accessible, installable and partly offline.

## Decision drivers

- RTL and i18n maturity; accessibility.
- Small initial bundle (≤ 250 KB); offline support.
- Ecosystem for maps, QR, charts.
- Team familiarity; longevity.

## Considered options

1. React 19 SPA built with Vite, vite-plugin-pwa, Mantine, TanStack Query/Router, i18next.
2. Next.js with server rendering.
3. Angular.
4. Vue 3.

## Decision outcome

**Chosen: option 1** (58/60). Static builds served from the CDN; Mantine for accessible components with direction support; CSS logical properties enforced by lint; MapLibre loaded lazily on the request-builder route; Workbox service worker and IndexedDB persistence for the active reservation; shared `packages/ui` and `packages/i18n` across the three apps.

### Consequences

- Good: no front-end server to run or secure; strict CSP possible.
- Good: one component system and one translation catalogue for all apps.
- Bad: SPA first load depends on JS — mitigated by budgets, code splitting and edge caching.
- Bad: three builds to maintain — mitigated by Turborepo and shared packages.

## Confirmation

FF-06 bundle budget; Playwright screenshots in `ar`/`ckb`/`en`; axe checks; offline test in airplane mode (QS-09).
