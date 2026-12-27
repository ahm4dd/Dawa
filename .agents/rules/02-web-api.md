# Rule 02: Web API

> **Applies to:** `apps/api/src/**/interface/**`, `apps/api/src/app/**`, `packages/contracts/**`

## Routes

- Addresses begin with `/v1/`, with plural nouns in kebab-case. An action is a `POST` on a path below the thing: `POST /v1/requests/:requestId/close`. Only `/health` has no version.
- Every route says who may use it with `@Allow('…')`, or `@Public()`. A route with neither answers nobody. The table is `apps/api/src/app/access/permissions.ts`; it follows SRS §5.13.
- A route for one pharmacy has `:pharmacyId` in its address, and the acting person comes from `@ActingMember()`. The patient comes from `@PatientId()`. MUST NOT take a person's ID from the body.
- What has a destructive effect or gives access also has `@RecentlyConfirmed()` (NFR-SEC-13).
- Every route that changes something has `@Once()`, so that a repeat does nothing twice, or its reason not to in `apps/api/src/__tests__/repeats.spec.ts`. A secret answer is such a reason, because the answer is stored.

## A controller does three things

It reads checked input, calls one handler or one query, and turns the result into a shape. No rule, no transaction, no second handler.

## Shapes

- In and out, in `packages/contracts/src/`, with `z.strictObject`. The web app uses the same ones. Only what a browser itself makes, such as a passkey, may have more fields.
- An answer to a pharmacy MUST NOT have a field about the patient. `strictObject` refuses it, so never loosen one to get past an error.
- Times are ISO 8601 in UTC, IDs are UUIDs. A number that a person counts by, such as the number of a pharmacy, is not an ID.
- After a change run `pnpm openapi` and read the difference in `docs/openapi.json`. That is what other programs notice.

## Errors

- Business code throws `DomainError(code, detail)`. A new code goes into `ERRORS` with its status, and its text into `packages/i18n/src/messages.ts` in three languages.
- `detail` is for developers and MUST NOT contain a name, code, phone number or medicine.
- One answer for all reasons where a difference would tell something: wrong, used and expired codes look the same.
- When the database refuses, `apps/api/src/app/errors/problem.filter.ts` turns the name of the rule into a code. Extend its table. Never read the text of an error elsewhere.
