# ADR-0022: oxlint, oxfmt, Dependabot and CI-side commit checks

- **Status:** Proposed
- **Date:** 2026-12-26
- **Relates to:** NFR-MNT-04, NFR-ORG-02…06, NFR-SEC-07, NFR-SEC-08, SAD §8.3, §17.2, §17.5, T-22

## Context and problem statement

SAD §8.3 names ESLint, Prettier, commitlint, Husky and Renovate. The authors have since run a complete project (`scmp401-2026-team-sigma`) with other tools on the same stack: Node 26, NestJS 12, TypeScript 7. Which set should Dawa use?

## Decision drivers

- Two people maintain it; familiar tools cost less.
- The repository is private and has a limited number of free CI minutes.
- The same guarantees as before: zero warnings, checked commits, no secrets, known vulnerabilities found.

## Considered options

1. ESLint, Prettier, commitlint, Husky, Renovate.
2. oxlint, oxfmt, a shell script in CI for conventions, Dependabot.

## Decision outcome

**Chosen: option 2.** It is proven on this stack by the authors and faster. TypeScript 7 checks types; the TypeScript 6 API stays installed for tools that still need it. gitleaks and actionlint run in CI, pinned by version and checksum; actions are pinned by commit.

GitHub code scanning (CodeQL) is not available for a private personal repository. Until the pilot, the dependency audit, the lint rules and review take its place. SAD §13.10 still asks for OSV-Scanner, Trivy and an SBOM; they come with the first image that is deployed, because the prototype builds none.

### Consequences

- Good: lint and format take seconds.
- Bad: oxlint has fewer security and React rules than ESLint with plugins. Checked again before the pilot.
- Bad: no local Git hook, so a bad commit message is found in CI, not on the laptop.

## Confirmation

CI fails on any warning, unformatted file, bad commit message or secret. `check-conventions.test.sh` proves that the convention check rejects bad input.
