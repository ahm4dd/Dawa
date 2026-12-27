# Shared Agent Skills

Put each reusable workflow skill in its own folder: `.agents/skills/<skill-name>/SKILL.md`.

Codex, Gemini CLI and OpenCode read `.agents/skills/` natively. Claude Code reads `.claude/skills/`, so `pnpm agents:sync` mirrors every skill folder there. Never edit `.claude/skills/` by hand; `pnpm agents:check` fails in CI when the mirror drifts (ADR-0028).
