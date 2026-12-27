# Working on Dawa

For people and AI tools. The files below are a part of this page. Claude Code, Gemini CLI and OpenCode load them by themselves. **If your tool has not loaded them, open and read each one before you plan or change anything.**

<!-- agents:start -->

- @./.agents/rules/00-how-to-work.md (How to work)
- @./.agents/rules/01-structure-and-references.md (Structure and reference projects)
- @./.agents/rules/02-web-api.md (Web API)
- @./.agents/rules/03-database.md (Database)
- @./.agents/rules/04-privacy-and-safety.md (Privacy and safety)
- @./.agents/rules/05-tests.md (Tests)
- @./.agents/rules/06-web-app.md (Web app)
- @./.agents/rules/07-documents.md (Documents)
- @./docs/standards/architecture.md (How the API is built)
- @./docs/standards/contributing.md (How we work)
- @./docs/standards/design.md (Design rules)

<!-- agents:end -->

## Which document wins

If two documents disagree, the higher one wins. Say so in the pull request; never choose silently.

1. [`docs/SRS.md`](docs/SRS.md): what the system does. Appendix F says at which stage.
2. [`docs/adr/`](docs/adr/README.md): decisions.
3. [`docs/SAD.md`](docs/SAD.md): how it is built.
4. This file, [`.agents/rules/`](.agents/README.md) and [`docs/standards/`](docs/standards/contributing.md). Details stand in one place only.

`nestjs-boilerplate/`, if present, is a local reference copy. Read it for ideas; never import from it. Rule 01 says what we do as it does, and what not.

## Rules that are never broken

1. **Patients stay unknown to pharmacies.** Nothing sent to a pharmacy contains a patient ID, name, phone number or place (INV-03).
2. **No list of who has which medicine.** Only the patient who asked sees the answers (INV-11).
3. **The database guarantees the rules.** One reservation per medicine, one answer per pharmacy, one use per code: constraints and guarded updates, not only checks in code (SAD §10.3).
4. **No real people.** Only invented pharmacies, patients and requests, in code, tests, screenshots and demos, until the ethics approval is there.
5. **The stage list is the scope.** We are building everything in SRS Appendix F except the row **Later or optional**. A feature that is not on that list is not built. Write an issue instead.
6. **Three languages.** Every text the user sees exists in Kurdish, Arabic and English.

## Code

- The server is in `apps/api`, the web app in `apps/web`, shared code in `packages/`. Run commands in the root folder.
- `domain/` is plain TypeScript: no NestJS, database or Node imports.
- A module uses another module only through its `index.ts`.
- Business errors are `DomainError`; the HTTP layer turns them into RFC 9457 problems.
- Request and response shapes live once, in `packages/contracts`.
- Name a test after the rule it proves: `INV-04 one active reservation per line`.

## Ask a person first

- a new dependency, database table, role, stage or module;
- a change to a requirement or an accepted decision;
- anything about sign-in, consent, retention or the research export;
- anything that sends data outside the project.

## Git

- One issue, one branch from `develop` (`feat/42-short-name`), one pull request with `Closes #42`.
- Commits and titles: `type(scope): summary`. CI checks them.
- No AI lines in commits. Fill in "AI assistance" in the pull request.
- Report what you did not test. Never mark something as approved or verified that is not.
