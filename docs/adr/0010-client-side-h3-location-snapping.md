# ADR-0010: Client-side H3 location snapping

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** D-06, FR-REQ-005…008, P-21, NFR-PRIV-07, SAD §14.4, CR-01

## Context and problem statement

Matching needs the patient's approximate location; privacy requires that the exact location is not kept (D-06, FR-REQ-006). If raw coordinates reach the server, "snap and discard" depends on code correctness and log hygiene. How should location be coarsened?

## Decision drivers

- The strongest feasible guarantee that the operator never holds exact locations.
- Uniform cells with predictable neighbours for analysis and abuse limits (`P-54`).
- Library support in browser and database.

## Considered options

1. H3 hexagonal cells computed in the browser (`h3-js`); only the cell index is sent.
2. Square grid in a projected coordinate system, snapped on the server.
3. Geohash prefixes.
4. Server-side snapping of any grid.

## Decision outcome

**Chosen: option 1.** Default resolution 8 (average hexagon area 0.737 km²), with 7 and 9 allowed. The server validates that the submitted index is a valid cell at the configured resolution inside the service polygon, derives the cell centre for distance and banding, and stores the index and centre only. CR-01 redefines `P-21` as an H3 resolution (applied in SRS v0.2.0).

### Consequences

- Good: raw coordinates never exist on the server, in logs or in backups.
- Good: hexagons have uniform adjacency; the research data can be aggregated by coarser parent cells.
- Bad: distance error up to about one edge length (~0.5 km) at the radius boundary — accepted and visible to the patient before submission.
- Bad: a malicious client can choose any valid cell — acceptable; it could equally place the pin anywhere, and `P-54` limits cell hopping.

## Confirmation

API contract tests reject payloads containing latitude/longitude fields; FF-08 forbids `lat`/`lng` in request schemas.
