# ADR-0001: Record architecture decisions in MADR format

- **Status:** Accepted
- **Date:** 2026-12-09
- **Deciders:** A. E. Tariq, L. B. Taha (reviewer: Dr. B. Hussien)
- **Relates to:** NFR-MNT-06, NFR-ORG-01, NFR-ORG-08

## Context and problem statement

The project is both a product and a thesis. Decisions must survive team changes, be defensible to examiners, and be traceable to requirements. Decisions scattered across chat messages and commit history are lost.

## Decision drivers

- NFR-MNT-06 requires ADRs in the repository.
- Examiners and future maintainers need the *why*, not only the *what*.
- Low ceremony: two authors, one academic year.

## Considered options

1. MADR (Markdown Architectural Decision Records) in `docs/architecture/adr/`.
2. Nygard's original short ADR format.
3. Decisions only inside the SAD.

## Decision outcome

**Chosen: option 1, MADR**, one file per decision, numbered `NNNN-kebab-title.md`, indexed in `adr/README.md` and SAD §22. Status flow: *Proposed* → *Accepted* → (*Deprecated* | *Superseded by ADR-NNNN*). Accepted ADRs are never edited in substance; a change is a new ADR that supersedes the old one. ADRs change only by pull request with the `docs(adr)` commit scope.

### Consequences

- Good: decisions are reviewable in PRs, linkable from code comments and issues, and citable in the thesis.
- Good: MADR's "considered options" section forces an explicit comparison.
- Bad: small overhead per decision; mitigated by keeping ADRs short and recording only significant decisions (those that are costly to reverse or that affect a quality attribute).

## Confirmation

Every PR that introduces a new runtime dependency or changes a module boundary links an ADR (checked in review via the PR template).
