# ADR-0014: REST + OpenAPI 3.1 generated from shared zod contracts; RFC 9457 errors

- **Status:** Proposed
- **Date:** 2026-12-09 (amended 2026-12-27)
- **Relates to:** NFR-PORT-03, NFR-MNT-05, NFR-SEC-11, NFR-USE-04, IF-SW-06, SAD §11.1

## Context and problem statement

All clients (three web apps now, native apps later) need one documented, versioned API. Documentation must not drift from code, and validation must be identical on client and server.

## Decision drivers

- Single source of truth for request/response shapes.
- Strict server-side validation (unknown fields rejected).
- Standard error format with actionable, localised messages.

## Considered options

1. REST with zod schemas in a shared package, OpenAPI 3.1 generated from them, RFC 9457 problem details.
2. REST with hand-written OpenAPI and generated types.
3. GraphQL.
4. tRPC.

## Decision outcome

**Chosen: option 1.** `packages/contracts` defines zod schemas; the server validates with them (`.strict()`), the clients use them for forms and parsing, and CI generates and diffs the OpenAPI document. Errors are `application/problem+json` with stable type URIs and a stable `code`. Non-idempotent `POST`s require `Idempotency-Key`; editable resources use `ETag`/`If-Match`; `/v1` path versioning. tRPC was rejected because R2 native apps and third parties need a language-neutral contract; GraphQL because first-party screens do not need it and it complicates rate limiting and authorisation.

**Texts of errors (amended 2026-12-27).** The server sends the code of an error, and the web app has its text in the three languages. Until now this record asked for titles that the server translates. The reasons: all texts stay in one place, the server need not know the language of the person, and a text can be corrected without the API. A. E. Tariq confirmed this on 2026-12-27 for both authors (issue 137). `docs/guides/errors.md` lists all codes. A channel without the web app, such as a Telegram bot, will take the same texts from `packages/i18n`.

### Consequences

- Good: no drift; one change updates server, clients and docs.
- Good: OpenAPI enables generated clients for native apps.
- Bad: zod → OpenAPI conversion has edge cases — kept simple by avoiding exotic schema features.

## Confirmation

CI fails on OpenAPI drift, and when a code of an error is missing in the API description, in the guide or among the texts; tests validate responses against schemas; FF-08 checks forbidden fields.
