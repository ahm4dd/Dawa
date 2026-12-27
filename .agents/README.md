# Rules for AI tools

`rules/` holds the rules that an AI tool gets at the start of every session. `AGENTS.md` loads them, together with the guides in `docs/standards/`.

- **Details stand in one place.** How the API is built, how a screen looks and how we work stand in `docs/standards/`. A rule here covers only what has no guide.
- **New rule or new file:** the first line is `# Rule NN: title`, then `> **Applies to:** …`. Run `pnpm agents:sync` afterwards. It writes the list in `AGENTS.md` and `opencode.json`.
- **`pnpm agents:check`** runs in CI. It fails when a rule names a file, folder or command that does not exist, when a rule is not loaded, or when all of it together gets too long to be read carefully. It sees only paths from the root of the repository, such as `apps/api/src/main.ts`. It cannot see whether a sentence is true: that is the work of whoever reviews it.
- A rule that a linter, a type, a border rule or a test can hold belongs there first (ADR-0028).
