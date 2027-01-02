# Rule 07: Contracts, Specifications & Documentation

> **Applies to:** `docs/**`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `.agents/**`

## Document Roles & Change Control

| File / Folder | Role | How It Changes |
|---|---|---|
| `docs/SRS.md` | Authoritative requirements (`SRS-DAWA`) | PR bumping version + revision history + `CR-*` with human sign-off (`NFR-ORG-08`); Appendix F stages require both authors |
| `docs/SAD.md` | Architecture description (`SAD-DAWA`) | Updated in the same PR when architecture changes; clearly marks built vs planned (§20) |
| `docs/adr/README.md` | Decision records (`ADR-0001`–`0028`+) | New decisions start `Status: Proposed` from template; immutable once `Accepted` (`ADR-0001`) |
| `docs/standards/` | Human engineering guides | Loaded with `.agents/rules/`; MUST agree with `.agents/rules/*` in the same PR |
| `docs/audit-and-remediation-plan.md` | Audit baseline & Workstreams `WS-0`–`WS-6` | Updated as workstreams close defects or reconcile open CRs |
| `docs/openapi.json` | HTTP contract generated from code | `pnpm openapi`; CI fails on any drift (`NFR-MNT-05`) |
| `packages/database/migrations/` | Physical DB contract | Reviewed plain SQL + Drizzle schema parity (Rule 03) |
| `.agents/` | Single source for rules, skills & ignore | Edit here, then run `pnpm agents:sync` (`ADR-0028`) |
| `RESEARCH-GUIDE.md` | Private researcher notes (gitignored) | Listed in `.gitignore` & `.agents/ignore`; MUST NEVER be committed or read by agents |

## Normative Governance Rules

- MUST NOT edit `docs/SRS.md` requirements, limits, invariants, or Appendix F stage assignments silently to make code fit (`NFR-ORG-08`). Report discrepancies and propose a Change Request instead.
- MUST NOT mark an ADR `Accepted` or write that the supervisor, a pharmacist, or an author approved anything without explicit human confirmation recorded with who and when.
- Survey findings stay out of committed repository docs until the authors close them.
- In thesis chapters (`docs/`), "AI tools" refers to models evaluated in research analysis, not software-engineering coding assistants.
- Agent configuration has one source (`.agents/`). Never hand-edit generated files (`AGENTS.md` rule block, `CLAUDE.md`, `opencode.json`, `.gemini/settings.json`, `.geminiignore`, `.claude/settings.json`, `.claude/skills/`) and never add tool-specific rule files (`GEMINI.md`, `AGENTS.override.md`, `.claude/rules/`, `.claude/settings.local.json`).

## Writing Style & Automated Verification

- Plain English, concise sentences, RFC 2119 capitals for normative requirements, one topic per section, tables for mappings, checklists for procedures.
- Every number, metric, and architectural claim needs a verifiable source or test; code examples MUST compile and obey Dawa rules (no `any`, no `new Date()` in handlers, no `number` money).
- Use relative Markdown links between docs and exact SRS IDs (`FR-*`, `NFR-*`, `INV-*`, `P-*`, `CR-*`). Never leave `TODO` in committed docs without a linked issue number.
- Verify every documentation or rule change with:

```bash
pnpm agents:sync
pnpm agents:check
python3 .github/scripts/check-docs.py
pnpm format:check
```
