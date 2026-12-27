# Rule 00: How to work

> **Applies to:** every change.

**MUST** and **MUST NOT** are binding. **SHOULD** needs a written reason to do otherwise.

## Before the first line of code

1. Read the issue, the requirements it names in `docs/SRS.md`, the ADRs, and the section of `docs/SAD.md`. Appendix F says whether the feature is built now.
2. Read the module you will change, one finished module beside it, and the matching part of the reference projects (Rule 01). MUST NOT write a structure from memory.
3. Look for what exists: a port, a shape in `packages/contracts`, a component. Then look at what NestJS, PostgreSQL or an installed package offers. Own code comes last.
4. For more than a small fix, write a short design first: states, ports, tables, lock order, tests, what stays the same. Somebody else, a person or a second agent, checks it before the code.
5. If two documents disagree, follow the higher one and say so in the pull request. The order is in `AGENTS.md`.

## While working

- One issue, one purpose. What you find on the way becomes an issue, not a part of the change.
- A refactoring MUST NOT change an assertion of a test. Only its wiring may change. Check also that each test still reaches what it was written for: the same assertion can prove less when the code takes another way.
- MUST NOT guess about medicines, law or requirements. Say what is unknown.
- MUST NOT silence a check: no `any`, no `@ts-ignore`, no disabled lint rule or skipped test without a reason beside it.
- Comments say why, in plain words. The code says what.

## Before you say "done"

- Run every part of `pnpm check` except the API tests in full, then the API and browser test files that belong to the change (Rule 05). GitHub runs all of them before the merge.
- Break the code on purpose once and see the new test fail. A test that cannot fail proves nothing.
- Update SRS, SAD, ADR, guide and rule in the same pull request.
- Report what was not tested. MUST NOT call something approved, checked or verified that is not.
