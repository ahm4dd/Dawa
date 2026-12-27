# Rule 02: Web API

> **Applies to:** `apps/api/src/**/interface/**`, `apps/api/src/app/**`, `packages/contracts/**`

## Routes

- Addresses begin with `/v1/`, in kebab-case, with plural nouns. What a person has only once is singular: `/v1/session`, `/v1/account`. Joining is the exception: `/v1/join`. An action is a `POST` on a path below the thing: `POST /v1/requests/:requestId/close`. Only `/health` has no version.
- Every route says who may use it with `@Allow('…')`, or `@Public()`. A route with neither answers nobody. The table is `apps/api/src/app/access/permissions.ts`; it follows SRS §5.13.
- A route for one pharmacy has `:pharmacyId` in its address, and the acting person comes from `@ActingMember()`, or from `@Me()` where an administrator may act too. The patient comes from `@PatientId()`. MUST NOT take a person's ID from the body.
- What an administrator does with a destructive effect also has `@RecentlyConfirmed()` (NFR-SEC-13). So has, as our own practice, what gives or takes access: invitations, staff, new devices, passkeys. Withdrawing an invitation does not have it, and the authors still decide whether it should (issue 71). Not the daily work of a patient or a pharmacy.
- Every route that changes something has `@Once()`, so that a repeat does nothing twice, or its reason not to in `apps/api/src/__tests__/repeats.spec.ts`. A secret answer is such a reason, because the answer is stored.

## A controller does three things

It reads checked input, calls one handler or one query, and turns the result into a shape. No rule, no transaction, no second handler.

## Shapes

- In and out, in `packages/contracts/src/`, with `z.strictObject`. The web app uses the same ones. Only two kinds use `z.object`: what a browser itself makes, such as a passkey, and what says nothing about a person, such as a medicine or a problem.
- An answer to a pharmacy MUST NOT have a field about the patient. `strictObject` refuses it, so never loosen one to get past an error.
- Times are ISO 8601 in UTC, IDs are UUIDs. A number that a person counts by, such as the number of a pharmacy, is not an ID.
- After a change run `pnpm openapi` and read the difference in `docs/openapi.json`. That is what other programs notice.

## Errors

- Business code throws `DomainError(code, detail)`. A new code goes into `ERRORS` with its status, its text into `packages/i18n/src/messages.ts` in three languages, and its line into `apps/web/src/components/error-notice.tsx`. No test sees yet that one is missing. `request-invalid`, `medicine-twice`, `wrong-hours` and `key-used` have none and show the general text; `confirm-first` needs none, because the app then asks for the passkey.
- `detail` is for developers and MUST NOT contain a name, code, phone number or medicine.
- One answer for all reasons where a difference would tell something: wrong, used and expired codes look the same.
- When the database refuses, `apps/api/src/app/errors/problem.filter.ts` turns the name of the rule into a code. Extend its table. Never read the text of an error elsewhere.
