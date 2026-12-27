# Rule 05: Tests

> **Applies to:** `**/*.spec.ts`, `apps/web/e2e/**`

| What | Kind | Where |
|---|---|---|
| Rules, aggregates, mappers | unit test, no database, no NestJS | beside the file: `request.ts`, `request.spec.ts` |
| Routes, permissions, SQL, constraints | the real application and a real database | `apps/api/src/__tests__/` |
| Two people at the same moment | the same, on PostgreSQL | `apps/api/src/__tests__/race.spec.ts` and similar |
| What a person sees and touches | Playwright, in three languages | `apps/web/e2e/` |

- The name begins with the rule: `INV-04 one active reservation per line`. Every invariant and every Must requirement has one (NFR-MNT-03).
- For a rule, write the test first and see it fail.
- The states of an aggregate and the trigger in the database are compared with each other for every step, as in `apps/api/src/__tests__/request-state.spec.ts`.
- A race needs a test that waits at the dangerous moment. Repeating it many times and hoping is not one.
- MUST NOT replace the database with a fake to test a rule that the database guarantees. A fake is right for a port to the outside, such as a clock or a message service.
- A handler with decisions of its own, such as an order of steps, SHOULD also have a unit test with fakes of its ports.
- Statements that go around the API run in `bySystem(server, …)`, because the audit record wants to know who acts.
- A test MUST NOT depend on random values being different or in order. Give it fixed ones.
- `apps/web/e2e/licences-server.mjs` and `apps/web/e2e/accounts-server.mjs` use the built API. Types do not notice when a name there is old, so search `apps/web/e2e/` after renaming something.

## Running them

```bash
pnpm check          # lint, format, types, borders, unit tests, build, API tests
pnpm test:api       # embedded database; with TEST_DATABASE_URL on PostgreSQL
pnpm test:browser   # after pnpm build
```

On a laptop, run a few API test files at a time: each one starts servers with a database inside. GitHub runs all of them on both databases.

**Known gap:** coverage is measured for `domain/` only. SRS NFR-MNT-02 asks for `application/` and the whole as well.
