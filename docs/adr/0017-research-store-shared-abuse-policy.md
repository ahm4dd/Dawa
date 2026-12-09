# ADR-0017: Separate research store and a shared abuse-policy package for the simulator

- **Status:** Proposed
- **Date:** 2026-12-09
- **Relates to:** FR-RSH-010…023, NFR-ETH-03, NFR-PRIV-08, SQ3, SAD §10.11, §14.5

## Context and problem statement

The thesis must report (a) participation and latency metrics from consented pilot data, and (b) inventory leakage under adversarial probing. Research data must be separated from operations. Leakage results are only meaningful if they describe the controls actually deployed.

## Decision drivers

- Ethics: separation, minimisation, pseudonymisation.
- Validity: the simulator must use production logic, not a re-implementation.
- The simulator must never touch production data (FR-RSH-023).

## Considered options

1. Separate research database fed by an export job; abuse-control rules in a pure TypeScript package imported by both the server and the simulator.
2. Researchers query read replicas of the operational database.
3. Simulator written separately in Python.

## Decision outcome

**Chosen: option 1.** Exports filter to consenting participants, pseudonymise with per-export salts that are then discarded, coarsen timestamps where needed, and include a manifest with parameter versions and software version. `packages/abuse-policy` contains pure functions (`evaluateSubmission`, `selectVisibleResponses`, `isDuplicate`, `flagRules`) used by Trust & Safety in production and by `tools/leakage-sim`, which also reuses Discovery's domain logic through in-memory adapters. Analysis and figures are produced in Python from simulator outputs.

### Consequences

- Good: leakage numbers in the thesis correspond to deployed code and parameters.
- Good: researchers have no operational access (FR-RSH-015).
- Bad: the pure-function boundary constrains how abuse rules are written — a healthy constraint.

## Confirmation

The simulator's CI job imports the same package version as the API; no production credentials exist for research roles.
