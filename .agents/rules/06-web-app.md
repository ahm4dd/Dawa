# Rule 06: Web app

> **Applies to:** `apps/web/**`, `packages/i18n/**`

How a screen looks and moves is in `docs/standards/design.md`. Read it before you change one.

## Where things go

| Folder | What |
|---|---|
| `apps/web/src/features/` | the pages of one audience. They MUST NOT import from each other, so that they can become apps of their own. Whether they do is open until hosting (SAD §17.1) |
| `apps/web/src/components/` | what several audiences use |
| `apps/web/src/lib/` | the server, live news, time, sign-in; no screens |
| `apps/web/src/theme/` | colours, sizes and movement. No colour is written anywhere else, except in the drawings of `apps/web/src/components/medicine-picture.tsx` |

## Rules

- Ask the server through `apps/web/src/lib/api.ts`: `get`, `command` for a route with `@Once()`, because it sends the key and tries again, and `post` for the others: signing in, joining, staff, invitations, looking up a pickup code. Always with a shape of `packages/contracts`.
- The server decides. The page hides what `may` does not contain, but never works out a permission itself.
- MUST NOT keep an answer about a person or a request in the storage of the browser without asking the authors.
- Every text is in `packages/i18n/src/messages.ts` in English, Kurdish and Arabic, with ICU for numbers. New Kurdish and Arabic are drafts until a native speaker has read them (NFR-LOC-05).
- Kurdish and Arabic run from right to left: use `start` and `end`, never `left` and `right`. Names of medicines and codes keep their own direction.
- Every page shows loading, nothing there, an error with a way on, and no connection.
- It works at 360 px, with a keyboard, with a screen reader, in both themes, and with less movement. Colour is never the only sign.
- What ends something asks first. What waits for the server says so.
- Look at the screen yourself, in one language from right to left too, before you say that it is done.
