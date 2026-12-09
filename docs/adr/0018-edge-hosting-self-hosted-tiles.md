# ADR-0018: Cloudflare edge with tunnel, self-hosted map tiles, and hosting criteria

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** NFR-SEC-02/06, NFR-PRIV-07, NFR-LEG-02, TBD-04, TBD-07, TBD-08, SAD §12

## Context and problem statement

The service needs TLS, DDoS and bot protection (especially for OTP), static hosting, and a map — cheaply and without leaking patient locations. The hosting region is open (TBD-04) and may be constrained by residency law (TBD-07).

## Decision drivers

- Protection of OTP endpoints against automation and SMS pumping.
- No inbound exposure of the origin.
- No third party learning patient map areas.
- Regional resilience and residency.

## Considered options

1. Cloudflare (DNS, TLS, CDN, WAF, rate limits, Turnstile, Access) with `cloudflared` tunnel to a private origin; MapLibre + self-hosted PMTiles; European primary region with cross-region backups unless residency requires otherwise.
2. Provider load balancer only; commercial map API; Gulf region.
3. Self-managed reverse proxy (nginx) with Let's Encrypt; hosted OSM tiles.

## Decision outcome

**Chosen: option 1.** The tunnel removes inbound ports; Access adds a second gate to the admin origin; Turnstile protects OTP and failed logins. Tiles are a single PMTiles file in object storage behind the CDN, so map requests are first-party (resolves TBD-08, CR-06). For hosting, the criteria in SAD §12.4 favour a European region with managed PostgreSQL/PostGIS and PITR, and backups in a second region and account, because of the March 2026 damage to Gulf cloud regions; this is revisited if TBD-07 requires in-country storage.

### Consequences

- Good: strong edge protection at no or low cost; origin invisible.
- Good: map privacy and no per-load fees.
- Bad: Cloudflare terminates TLS and sees traffic (L-08) — recorded in the DPIA, with the provider load balancer as fallback.
- Bad: European latency is somewhat higher than Gulf regions — within budgets.

## Confirmation

External scan shows no open origin ports; DPIA records processors; restore drill exercises cross-region backups.
