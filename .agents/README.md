# Rules for AI tools

`.agents/` is the single source of truth for every AI tool (`AGENTS.md`, `CLAUDE.md`, `.gemini/settings.json`, `.geminiignore`, `opencode.json`, `.claude/settings.json`, `.claude/skills/`), as recorded in `docs/adr/0028-one-set-of-rules-for-ai-tools.md`.

- **Details stand in one place.** Guides live in `docs/standards/`; normative rules live in `.agents/rules/`; repeatable checklists live in `.agents/skills/`; unreadable secret/private patterns live in `.agents/ignore`.
- **Long guides** live in `docs/guides/` and are not loaded. A rule says for which work each one has to be opened, and the check fails when no rule names one.
- **New rule or skill:** Rule files begin with `# Rule NN: title` on line 1 and `> **Applies to:** …` on line 3. Run `pnpm agents:sync` after any edit in `.agents/` or `docs/standards/`.
- **`pnpm agents:check`** runs in CI and fails on stale generated files, missing paths or `pnpm` scripts, oversized rules (> 120,000 bytes total or `AGENTS.md` > 32 KiB), drifted `.claude/skills/`, or tool-specific rule files.
- Whatever a linter, type, dependency rule, or test can enforce belongs there first.
