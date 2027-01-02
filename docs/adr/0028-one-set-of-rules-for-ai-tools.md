# ADR-0028: One set of rules for every AI tool, loaded and checked

- **Status:** Proposed
- **Date:** 2026-12-27 (amended 2026-12-27)
- **Relates to:** NFR-MNT-04, NFR-ORG-04, NFR-ORG-12, SAD §17.2, ADR-0002, ADR-0022

## Context and problem statement

AI tools write much of the code. `AGENTS.md` had 50 lines and only linked to the guides, so a tool could start without having read them. Two things followed: the inside of the API modules drifted from the SAD (issue 105), and an old copy still said that all code is in `prototype/`. How do we make sure that every tool knows the rules, and that the rules stay true?

## Decision drivers

- The rules are there before the first line is written, not when somebody remembers them.
- Two people cannot keep the same rule in two places.
- A wrong rule is worse than none.
- Whoever joins may use another tool.

## Considered options

1. `AGENTS.md` with links, as before.
2. `.claude/rules/` with paths, as `nestjs-boilerplate` does. Only the rules for the files at hand are loaded, but only by Claude Code.
3. `.agents/rules/`, loaded by all tools, and a second, longer version for people in `docs/standards/`, as `scmp401` does.
4. **`.agents/rules/` for what has no guide, and the guides themselves for the rest, all loaded through one list.**

## Decision outcome

**Chosen: 4.** `AGENTS.md` holds the non-negotiable rules and one generated list containing `.agents/rules/` and `docs/standards/`. Claude Code and Gemini CLI follow `@` imports in `AGENTS.md`, while OpenCode receives the same files in `opencode.json`. Codex opens each listed file. In addition:

- `.agents/ignore` is the single source of unreadable secret/private file patterns, generating `.geminiignore`, `.claude/settings.json` (`permissions.deny` and empty `attribution.commit`), and `opencode.json` (`permissions`).
- `.agents/skills/` holds reusable workflow skills (`SKILL.md`), mirrored to `.claude/skills/` by `pnpm agents:sync` and checked by `pnpm agents:check`.

**Long guides (amended).** Catalogues, recipes and tables, such as all error codes, stand in `docs/guides/` and are not loaded. The rule for that part of the code names the guide and says when to open it. Without this, either the guides stay thin, or the rules get longer than anybody reads with care.

### Consequences

- Good: a person and a tool read the same guide, so the two cannot differ, and all tools enforce the same ignore rules and workflow skills.
- Good: `pnpm agents:check` fails in CI when a rule or a long guide names a file, folder or command that does not exist, when no rule names a long guide, or when generated configs/skills drift.
- Bad: all rules are loaded in every session, also those for other files, about 25,000–30,000 tokens. The check stops at 120,000 bytes total and 32 KiB for AGENTS.md.
- Bad: the check cannot see whether a sentence is true, and it knows only paths that begin with a folder of the repository. It would not have found the old line about `prototype/`. Review has to.
- Bad: a rule is only text. What a linter, a type, a border rule or a test can hold belongs there first.
- Bad: a tool can skip a long guide, because nothing opens it by itself. So what is never broken stands in the rule and not only in the guide.
- Neutral: whether Gemini CLI, OpenCode and Codex really load the files was not tried here. It rests on the check that `scmp401` made of their documentation on 10 December 2026.

## Confirmation

`pnpm agents:check` in the job "Standards", and `.github/scripts/agents.test.mjs`, which proves that the check still finds each fault.
