# From a request to an answer

Open this before you add or change a route, a shape or anything in `apps/api/src/app/`. It says in which order the server checks a request, what a route needs, and how to add one. Every error code is in `docs/guides/errors.md`.

## The order

Each step sees only what the steps before it let through. A test sends a request with every fault at once, corrects one after the other, and compares the refusals with this table (`apps/api/src/__tests__/order.spec.ts`).

| Step | What happens | Refused with | Where |
|---|---|---|---|
| 1 | The address is read | `400 request-invalid` | Fastify, `apps/api/src/create-app.ts` |
| 2 | A browser that comes from another website is refused | `403 forbidden` | `enableCsrfProtection` of NestJS |
| 3 | The body must be JSON | `415 request-invalid` | Fastify |
| 4 | The body is read | `400 request-invalid` | Fastify |
| 5 | How often has this address asked? | `429 too-many-tries` | `apps/api/src/app/limits/limits.module.ts` |
| 6 | Who is it? | `401 signed-out` | `apps/api/src/modules/identity/interface/auth/session-authentication.ts` |
| 7 | May this person do it, at this pharmacy? | `403 forbidden` | `apps/api/src/app/access/permissions.ts` |
| 8 | Was the passkey used in the last 15 minutes? Only with `@RecentlyConfirmed()` | `403 confirm-first` | `apps/api/src/app/access/recently-confirmed.guard.ts` |
| 9 | Does the command have a key? Only with `@Once()`, like the next step | `400 request-invalid` | `apps/api/src/app/commands/once.ts` |
| 10 | Was the key used before? The same command gets the first answer again, and stops here | `422 key-used` | `apps/api/src/app/commands/repeats.ts` |
| 11 | Do the IDs, the query and the body have the agreed shape? | `400 request-invalid` | `packages/contracts/src/` |
| 12 | The controller calls the handler, and the handler decides | `404 not-found` | the module |
| 13 | Does the answer have the agreed shape? | `500 unexpected` | `apps/api/src/app/http/shapes.ts` |

Step 1 also says 414 for a part of the address that is too long, and step 4 says 413 for a body above 16 KB. The handler has many more codes than `not-found`.

The numbers of a pharmacy have one more question after step 7: does the study still run (`OwnNumbersGuard`, CR-39)? Then everybody but an administrator gets `403 forbidden`. `OWN_NUMBERS=on` ends that.

What follows from the order:

- **Who may not do it does not hear what was wrong with the input.** Only a body that is no JSON at all is refused earlier.
- **What is refused in the steps 1 to 4 is not counted** by the limit in step 5. The same is true of an address that no route has.
- **The limits come before the sign-in,** so a refused sign-in counts too. This holds because `AppModule.with()` returns a dynamic module: NestJS then runs the global guards of the modules that `apps/api/src/app/app.module.ts` imports itself, such as the limits, before those of the modules inside them, such as the sign-in. Within one level, the order of the imports decides. If the rights came before the sign-in, the server would not start.
- **With `@Once()`, the transaction begins in step 10,** before the shape is checked. If a later step refuses, it is undone, nothing is remembered, and the same key can be used again.
- **With `@Once()`, the work is already saved in step 13.** A wrong answer is then a 500 for something that has happened. So a command answers only with `done` or an ID.

Around all of this: `onRequest` in `apps/api/src/create-app.ts` sets the headers, `preHandler` opens the place where the audit record and the log find who acts, and `onResponse` writes one line with the pattern of the route, never the address itself.

## The parts of a route

This is the controller of `apps/api/src/modules/discovery/interface/controllers/patient-request.controller.ts`, shortened:

```ts
@Controller('v1/requests')
@Allow('requests.manage')
export class PatientRequestController {
  constructor(private readonly closeRequest: CloseRequestHandler) {}

  @Post(':requestId/close')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async close(
    @PatientId() patientId: string,
    @Param('requestId', ID) requestId: string,
  ): Promise<Done> {
    await this.closeRequest.execute(patientId, requestId)
    return { done: true }
  }
}
```

| Part | When | If it is missing |
|---|---|---|
| `@Allow('…')` | Always, on the class or the method. Else `@Public()` | The route answers nobody, and `permissions.spec.ts` fails |
| `@Answers(shape)` | Always, except live streams | `answers.spec.ts` fails |
| `@Once()` | Every `POST` that changes something | `repeats.spec.ts` fails, unless the route is there with a reason |
| `@HttpCode(200)` | Every `POST` that creates nothing | It says 201, which is wrong |
| `@RecentlyConfirmed()` | What gives or takes access, and what an administrator does with a destructive effect | Nothing fails. Think of it |
| `@FewTries()` | Where a code or a passkey can be guessed: 100 tries in 15 minutes instead of 600 in one | Nothing fails. Think of it |

### Who asks

| Take | For | It gives |
|---|---|---|
| `@PatientId()` | Routes of patients | The ID of the patient |
| `@ActingMember()` | Routes below `/v1/pharmacies/:pharmacyId` | The person and the pharmacy, after a look at the membership |
| `@Me()` | Routes that several groups use, such as the account | The whole person |

They come from the session, never from the body or a header. `@Allow` looks only at the person and the pharmacy in the address. Whether a request or a reservation belongs to them, only the query can know: give it the ID of the person, and answer `not-found` for what belongs to somebody else.

## Shapes

- `z.strictObject` for everything that a person sends or sees. A field that the shape does not have is then a 400 on the way in and a 500 on the way out. `z.object` lets a wrong field pass in silence, and drops it. Rule 02 says where that is right.
- **Say how much fits:** `.max(…)` for each text and each list that comes in. If a parameter has the limit (`P-NN`), the shape has the end of its range, and the handler asks the parameter.
- **`null` means "there is none"** in an answer, so nobody has to ask whether a field was forgotten. `.optional()` is for input that may be left out.
- **Small words in the contract, such as `confirmed`,** also where the database has `CONFIRMED`. The controller or a mapper translates, so a new state in the database does not reach a phone by itself.
- An ID in the address is `@Param('requestId', ID)`. A query is `@Query({ schema })`, a body `@Body({ schema })`.
- **Adding is safe only in one direction.** A phone can have an older web app than the server for some time. Its shapes are strict too, so also a new field in an answer breaks it until the page is loaded again. A field that a request must have breaks the old app as well. Say so in the pull request.

## Repeats

The browser makes a UUID for each thing that the person wants, and sends it as `Idempotency-Key`. After a lost answer it sends the same command with the same key (`command` in `apps/web/src/lib/api.ts`). The server keeps the key, a fingerprint of the address and the body, and the answer, for a day and for this account only.

No `@Once()` for:

- **a secret answer**, such as an invitation code or a question for a passkey, because the answer would be stored;
- **what only reads**, such as looking up a pickup code. It is a `POST` only because a code must not stand in an address.

Write the reason into the list in `apps/api/src/__tests__/repeats.spec.ts`. "The second time nothing is left to do" was accepted for some routes of signing in. For a new route take `@Once()`.

## Time

- The database has the clock: `Time` in a handler, `now()` in SQL. Never `new Date()` to decide whether something is over. Sign-in and invitations still do, so do not copy them.
- An answer has points in time, `askedAt` or `expiresAt`, as ISO 8601 in UTC. Never "in 5 minutes": it would be wrong when it arrives. The one exception is a setting, such as `ringAgainMinutes`.
- The clock of a phone can be wrong. The web app takes the header `Date` of each answer and corrects its own (`apps/web/src/lib/clock.ts`).

## Limits

600 requests in a minute for each network address and each route, because many phones share one address. `@FewTries()` makes that 100 in 15 minutes. The counters are in the memory of the server, so a restart forgets them. The demo has no limits, so a test of them starts a server without the demo.

`Retry-After` on a 429 says in how many seconds to come back, also for the limits of one patient (`too-many-requests`).

## Headers

`apps/api/src/app/http/headers.ts` has the headers of every answer: what a page may load, no guessing of types, no referrer, and `no-store`, because an answer can say who needs which medicine. Do not set them in a controller. An address in the log is only a pattern, but a browser and a proxy see the whole one. So a code, a name or a phone number never stands in an address.

## Live updates

A page does not ask every few seconds. `GET /v1/streams` says only that something has changed, and the page then asks for the new state, with all checks. So a command that changes what somebody sees calls `LiveNews.publish` with their topics, inside its transaction: they hear of it only if it was saved. The server chooses the topics from the session. The stream ends when the person signs out, and the server looks once a minute whether the session is over.

## Add a route

First: does the current stage have the feature (SRS Appendix F)? A new role, a new right or a new module needs a yes from the authors.

1. **Shape:** in `packages/contracts/src/`, what comes in and what goes out, each with its type.
2. **Right:** take one that fits from `apps/api/src/app/access/permissions.ts`. A new one follows SRS §5.13 and also needs `capability` in `packages/contracts/src/identity.ts`, and the second table in `apps/api/src/__tests__/permissions.spec.ts`.
3. **Work:** one handler in `application/commands/`, or a method of the views in `application/queries/`. How they look is in `docs/standards/architecture.md`. Add a new class to `providers` in the module file.
4. **Controller:** the parts above. A new controller also goes to `controllers` in the module file.
5. **Errors:** existing codes if possible. For a new one, follow the steps in `docs/guides/errors.md`.
6. **Description:** `pnpm openapi`, then read the difference in `docs/openapi.json`.
7. **Tests** in `apps/api/src/__tests__/`, named after the requirement: that it works, that it refuses what the state does not allow, and that somebody else gets `not-found` or `forbidden`. If a pharmacy gets the answer, also that nothing in it is about the patient (INV-03). The tests in the table above find a new route by themselves.
8. **Web app:** `get` or `command` from `apps/web/src/lib/api.ts` with the same shape, in the `use-….ts` file of the feature. After a command, ask again for what may have changed.

## Not there yet

- **Limits for each account** (NFR-SEC-06). Today they are only for each network address.
- **`RateLimit` headers of the IETF draft** (SAD §11.1). Today they are called `X-RateLimit-…`.
- **Few tries at a pickup code** (`P-27`). Looking up a code has only the general limit so far, not `@FewTries()`.
- **Pages for long lists and `If-Match`** (SAD §11.1). No route has them. The first one that needs them brings them, and this guide gets a section.
- **The routes of sign-in, accounts and staff** read input with `apps/api/src/app/http/input.ts`, and the server does not check their answers (issue 105). New routes do not copy this.
