# All error codes

Open this before you add, change or handle an error. The two tables are checked: a code, a status, a place or a text that differs from the code fails a test.

## What the server sends

Every refusal is a problem (RFC 9457, ADR-0014) with the type `application/problem+json`:

| Field | Content |
|---|---|
| `code` | One of the codes below. It never changes its meaning |
| `status` | The HTTP status |
| `type`, `title` | The code again: as an address, and as it is |
| `detail` | English, for developers. Never shown, and never with a name, a code, a phone number or a medicine |
| `instance` | A number for this one answer. If the request came as far as our own code, the log and the audit record have the same number |
| `until` | Only sometimes: the same wish is refused until then. It is the end of the last rule that refuses. Without it, more than time stands against the wish. A 429 says it in `Retry-After` too |
| `requestId` | Only sometimes: the person's own request that is there already. Never one of somebody else |
| `line` | Only sometimes: which line of the question it is about, counted from 0. The name itself stands nowhere |

The server does not know the language of the person. It sends the code, and the web app has the texts (`apps/web/src/lib/error-texts.ts` and `packages/i18n/src/messages.ts`).

Three answers are not problems: `/health/ready` says 503 in its own shape, and Fastify answers by itself, with a fixed text, a request that is not valid HTTP (400, 408, 431) or that arrives while the server closes (503).

## Codes of the server

"Comes from" names the folders that throw the code, and the rules of the database that turn into it (`apps/api/src/app/errors/problem.ts`).

| Code | Status | When | Comes from | What the person reads |
|---|---|---|---|---|
| `request-invalid` | 400 | The input does not have the agreed shape, an answer to a request leaves out a medicine, a parameter is out of its bounds, a recall is from a later day, or a pharmacy would lie outside Iraq. Also with 413 (too large), 414 (a part of the address is too long) and 415 (not JSON) | `app` `administration` `catalogue` `discovery` `pharmacy` `FR-ADM-040` | This was not accepted. Check what you entered and try again. |
| `too-many-packs` | 400 | More packs of one medicine than `P-23` allows | `discovery` | You cannot ask for that many packs. Choose fewer. |
| `too-many-medicines` | 400 | More medicines in one request than `P-05` allows | `discovery` | You cannot ask for that many medicines at once. Remove one. |
| `medicine-twice` | 400 | The same medicine stands in a request twice | `discovery` `FR-REQ-003` | The same medicine is in your list twice. Remove one. |
| `name-controlled` | 400 | A typed name contains the name of a controlled medicine (INV-09) | `discovery` `INV-09 typed name` | This medicine cannot be asked for here. Please ask your doctor or a pharmacist directly. |
| `name-nearly-controlled` | 400 | A typed name is nearly the name of a controlled medicine. The person may have mistyped another one (H-11) | `discovery` | This is very close to the name of a medicine that cannot be asked for here. Check the spelling, or ask a pharmacist directly. |
| `name-not-a-medicine` | 400 | A typed name has a telephone number, a link, letters of other alphabets, or no name in it | `FR-REQ-017` | Write only the name of the medicine, its strength and its form. Phone numbers, links and unusual signs are not possible. |
| `wrong-hours` | 400 | Opening hours overlap, are too many for one day, or are for a day that is too far away. The owner changes them on a page, or an administrator with `pnpm pharmacy hours` | `pharmacy` | These opening hours cannot be saved. Check the times and the dates. |
| `push-unknown` | 400 | A browser names an address for its alerts that belongs to no known push service (T-26) | `notification` | Dawa cannot send alerts to this browser. Try an up-to-date Chrome, Edge, Firefox or Safari. |
| `signed-out` | 401 | Nobody is signed in, or the session has ended | `app` `identity` | You are signed out. Please sign in again. |
| `passkey-refused` | 401 | The passkey is unknown, was used wrongly, or its question is too old. At sign-in always the same answer | `identity` | This key does not work here. If you have an invitation, use it first. |
| `forbidden` | 403 | This person has no right to it, or the request comes from another website | `app` `identity` `pharmacy` `shared-kernel` `FR-PHA-036` | You are not allowed to do this. |
| `confirm-first` | 403 | The step needs a passkey from the last minutes | `app` | Nothing was confirmed. Please try again. |
| `adults-only` | 403 | A patient who joins has not said that they are 18 or over | `identity` | Only people of 18 or older can take part. |
| `wrong-address` | 403 | The account belongs to the address of another group, for example staff at the address of patients (ADR-0009) | `identity` | This account belongs to another address of Dawa. Open the link of your invitation. |
| `asking-paused` | 403 | The patient did not collect `P-10a` reservations in 30 days, so there is a pause of `P-10b` days (FR-ABU-020) | `discovery` | Several times you did not collect medicines that were set aside for you. So you cannot ask for new ones for some days. |
| `not-found` | 404 | The address does not exist, or the thing does not exist for this person. A request of somebody else looks the same as none | `app` `administration` `catalogue` `discovery` `identity` `notification` `pharmacy` `reservation` | This has already changed. The page now shows the newest state. |
| `code-unknown` | 404 | No reservation that is set aside here has this pickup code. A wrong code and a wrong state look the same | `reservation` | This code is not right for this pharmacy. Check it with the patient. |
| `invitation-invalid` | 404 | The invitation is mistyped, used, withdrawn or too old. Always the same answer | `identity` `FR-ACC-025` | This code does not work. It may be mistyped, used or too old. Ask for a new one. |
| `already-answered` | 409 | A colleague of this pharmacy was faster | `discovery` | This has already changed. The page now shows the newest state. |
| `already-reserved` | 409 | The medicine has an active reservation (INV-04) | `discovery` `reservation` | This has already changed. The page now shows the newest state. |
| `last-passkey` | 409 | It is the only passkey of the account | `identity` | This is your only key. Add another one first. |
| `licence-taken` | 409 | The licence number belongs to another pharmacy that takes part or waits | `inv18_one_licence` | Another pharmacy already has this licence number. |
| `name-listed` | 409 | A typed name is one of the list | `discovery` | This medicine is in the list. Choose it there, so that every pharmacy knows exactly what you mean. |
| `name-recalled` | 409 | A typed name belongs only to medicines of which all packs are recalled (FR-ADM-042) | `discovery` | This medicine was recalled, so it cannot be asked for now. Ask a pharmacist what you can do. |
| `name-not-blockable` | 409 | The name that an administrator wants to block has fewer than three letters, or stands in the name of a medicine that everybody can ask for, or in a form or route of the list | `catalogue` | This name cannot be blocked. It is too short, or it also stands in the list, as a medicine or a form. Write the whole name, without strength and form. |
| `no-pharmacy-available` | 409 | No pharmacy that is open and takes part can be asked | `discovery` `INV-01` | No pharmacy takes new requests at the moment. Please try again later. |
| `not-offered` | 409 | The pharmacy does not offer this medicine, or no longer | `discovery` `INV-09` `INV-28` | This has already changed. The page now shows the newest state. |
| `offer-changed` | 409 | The medicine or the packs that the patient has accepted are not what the pharmacy offers now. Only for an offer that this patient has seen | `discovery` | The pharmacy has changed its answer. Look at the medicine again before you reserve it. |
| `owner-exists` | 409 | A second owner would join | `pharmacy` | This pharmacy already has an owner. |
| `owner-needed` | 409 | Staff would join before the owner, or the owner would leave staff behind | `pharmacy` `INV-16` | A pharmacy with staff needs its owner. The owner joins first and leaves last. |
| `recall-unchecked` | 409 | A recall was recorded or has ended, and nobody has confirmed yet that the packs were checked for exactly the recalls in force (FR-ADM-044) | `reservation`, rule `FR-ADM-044` | The recalls of these medicines have changed. Read them and check the packs again. |
| `all-recalled` | 409 | All packs of everything in this reservation are recalled, so nothing can be handed over (FR-ADM-044, CR-40) | `reservation` | All packs of these medicines were recalled, so nothing can be handed over. |
| `recalled-already` | 409 | The same packs of this medicine are recalled already (FR-ADM-040) | `catalogue` | The same packs are recalled already. |
| `asked-already` | 409 | The patient asked for the same medicines less than `P-08` minutes ago (FR-ABU-003). `requestId` says in which request | `discovery` | You have just asked for exactly these medicines. |
| `too-many-open` | 409 | The patient has `P-07` open requests (FR-ABU-002, INV-29) | `discovery` `INV-29 requests` | You cannot have more open requests at the same time. Close one, or wait until one is over. |
| `too-many-reserved` | 409 | The patient has `P-09` active reservations (FR-RES-012, INV-29) | `reservation` `INV-29 reservations` | You cannot have more reservations at the same time. Collect or cancel one first. |
| `pharmacy-closed` | 409 | The pharmacy is closed at this moment | `discovery` `FR-RSP-025` | This pharmacy has just closed. Choose another one, or ask again when it is open. |
| `pharmacy-not-active` | 409 | The pharmacy is suspended, or its licence has ended | `discovery` `reservation` `INV-21` | Your pharmacy is not taking part at the moment. |
| `wrong-state` | 409 | The request, reservation, answer or pharmacy is not in a state that allows this step. Mostly somebody or the time was faster | `NFR-PERF-06` `administration` `catalogue` `discovery` `notification` `pharmacy` `reservation` | This has already changed. The page now shows the newest state. |
| `too-many-devices` | 409 | A person wants alerts on more than 10 devices | `notification` | You get alerts on too many devices. Remove one that you do not use any more. |
| `key-used` | 422 | The `Idempotency-Key` was already used for something else. The web app never does this | `app` | This was not sent. Open the page again and repeat it. |
| `too-many-tries` | 429 | Too many requests from one address, or `P-27` wrong pickup codes of one member of staff in 15 minutes (FR-RES-021). `Retry-After` says when to come back | `app`, `reservation` | Too many attempts. Please wait a few minutes. |
| `too-many-requests` | 429 | The patient has asked `P-06` times in 24 hours, or for `P-53` different medicines in 7 days (FR-ABU-001, FR-ABU-004) | `discovery` | You have asked for as much as is possible in such a short time. |
| `too-many-typed-names` | 429 | More typed names in 24 hours than `P-68` allows | `P-68` | You can ask with only a few typed names in one day. Try again tomorrow, or choose from the list. |
| `unexpected` | 500 | Our mistake. The cause is only in the log, under the number in `instance` | `app` | Something went wrong. Please try again. |

If there is an `until`, the app adds: "You can try again from 14:20."

Two texts can be different in one place. `confirm-first` is normally not seen at all, because the app asks for the passkey and tries again. `wrong-state` says something better where a pharmacy changes its answer: "This answer cannot be changed now."

## Codes of the web app

They never come from the server.

| Code | When | What the person reads |
|---|---|---|
| `offline` | The server did not answer | No connection. Check the network and try again. |
| `passkey-stopped` | The person closed the question for the passkey, or it took too long | Nothing was confirmed. Please try again. |
| `passkey-exists` | The device already has a passkey for this account | This device already has a key for this account. |
| `passkey-unsupported` | The browser has no passkeys, or refuses to make one | This browser cannot make a key. Set a screen lock and use an up-to-date Chrome or Safari. |
| `alerts-blocked` | The person or the browser does not allow notifications | This browser blocks the alerts of Dawa. Allow notifications for this page in the settings of the browser, and open the page again. |
| `alerts-failed` | The browser could not subscribe to its push service | This browser could not switch on alerts. Check the internet connection and try again. |

A code that the app does not know, for example from a newer server, shows the text of `unexpected`.

## Which code to choose

1. **Is there one already?** Take it if the person would do the same next. A code is for what the person can do, not for each `if`.
2. **Would the difference tell something?** Then use the same code for all reasons. A wrong and a used code, or a missing request and one of somebody else, must look the same (rule 04).
3. **Whose fault is it?** What the input alone shows is 400. What depends on the state at this moment is 409. What we did wrong is not a `DomainError`: throw a `RangeError` or a `TypeError`, and it becomes `unexpected`.

## Where to throw it

| Layer | Throws |
|---|---|
| `domain/` | `DomainError` when a rule of the aggregate or a policy is broken |
| `application/` | `DomainError` when something is not there, or when somebody was faster: a save that changed no row |
| `infrastructure/` | Nothing of its own. It returns `undefined` or `false`, and the handler decides what that means. The one exception is the sign-in package, whose refusals become `passkey-refused` |
| `interface/`, `app/` | `DomainError` for input, sign-in, permission, limits and repeats |
| The database | `RAISE EXCEPTION 'INV-NN: …'`. If a person can cause it, its rule stands in the table in `apps/api/src/app/errors/problem.ts` |

## Add a code

1. `packages/contracts/src/problem.ts`: the code.
2. `apps/api/src/shared-kernel/domain-error.ts`: its status.
3. `packages/i18n/src/messages.ts`: a text in three languages that says what happened and what to do (NFR-USE-04). Kurdish and Arabic are drafts until a native speaker has read them (NFR-LOC-05).
4. `apps/web/src/lib/error-texts.ts`: which text belongs to the code. It does not compile without.
5. This guide: a line in the table.
6. `pnpm openapi`, and a test that causes the error.

What fails if you forget one: the compiler for 2 and 4, `apps/api/src/app/errors/error-codes.spec.ts` and `apps/web/src/lib/error-texts.spec.ts` for the others. Nothing sees that the test of step 6 is missing.
