# Dawa demo

Shows one idea: a patient asks pharmacies for a medicine, they answer, the patient reserves it and collects it with a code. The pharmacies, the patients and the requests are invented. The medicines are real: they come from the [national master list](https://blazor.kmcakrg.org/master-list) of the Kurdistan Medicines Control Agency. Controlled medicines cannot be found, and a pharmacist has not checked the list yet.

**It is not a real service.** The demo has no sign-in, so anyone who can open it can choose any role. Use it only on your own network, never with real people's data. It refuses to start with `NODE_ENV=production`.

## Start

You need Node 26.15 or newer and pnpm 12.

```bash
pnpm install
```

```bash
pnpm demo
```

Then open <http://localhost:4000/demo>. No Docker, database or internet is needed. Stop it with `Ctrl+C`. The data stay in `.data/`; **Reset demo** clears them.

### With phones

1. Connect the laptop and the phones to the same Wi-Fi.
2. Scan the codes at the bottom of the demo page: one phone as the patient, others as pharmacies.

If a phone cannot open the page:

- University and café networks often block devices from reaching each other. Share a hotspot from one phone and connect the laptop and the other phones to it.
- The page offers another address if the laptop has several. Try that one.
- A firewall on the laptop may block port 4000.

## Show it in two minutes

| Step | Who                      | What to do                                             | What to say                                     |
| ---- | ------------------------ | ------------------------------------------------------ | ----------------------------------------------- |
| 1    | Patient                  | Search _Insulin glargine_, open it, choose a strength, 2 packs, **Ask pharmacies** | "Today I would phone or visit them one by one." |
| 2    | Pharmacies               | The request appears by itself                          | "They see the medicine, not who is asking."     |
| 3    | Pharmacy 1 and 2         | **Available**, **Not available**                       | "One tap. Nobody has to publish a stock list."  |
| 4    | Patient                  | **Reserve**                                            | "Only I see who has it."                        |
| 5    | Pharmacy 1               | It rings. Touch the notice, **Set aside**              | "I am told at once, with a sound."              |
| 6    | Patient, then Pharmacy 1 | Read out the code. **Pickup**, type it, **Collected**  | "The code works once, only at this pharmacy."   |

Touch each page once before you start, because a browser allows sound only after that. **Settings** (for a pharmacy: **Pharmacy**) can turn it off.

Press **Reset demo** before the next person.

If they ask "what if…", you can show:

| Question                                | Where                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------- |
| I type the name in Kurdish or wrongly   | Patient, **Find**: for example _سالبوتامۆڵ_ or _salbutmol_                                  |
| I know only the brand | Patient, **Find**: for example _Panadol_ or _Augmentin_ |
| I want a controlled medicine | Patient, **Find**: for example _Xanax_. Dawa says clearly that it cannot be asked for |
| I need several medicines | Patient: choose a medicine, **Add another medicine**, choose the next. **My list** asks for all of them at once. Pharmacy: mark each one, or **All available** |
| Where is the pharmacy?                  | Patient: touch the name of a pharmacy that has the medicine                                 |
| The patient changes their mind          | Patient, below the request: **Cancel reservation**, **Close request**                       |
| The pharmacy sold the last pack         | Pharmacy, **Reserved**: **Can't hold**. The patient is told and can choose another pharmacy |
| The pharmacist touched the wrong button | Pharmacy, **Requests**, **Answered**: change the answer. Not once it is reserved            |
| Who said yes, and when?                 | Patient, **Activity**: open a request, **What happened**                                    |
| Several patients reserve at once        | The notices form a deck. **+2** unfolds it                                                  |
| Nobody is looking at the screen         | Reserve and wait: the pharmacy rings again every 2 minutes, and the tab shows a number      |
| The pharmacy is closed                  | See [opening hours](#opening-hours): it is not asked, and nobody can reserve there           |
| The pharmacy is too busy                | Pharmacy, **Pharmacy**: **Pause**. New requests go to the others only                       |

Someone may ask why pharmacy 3 still sees the request. That is on purpose: other pharmacies must not find out that it was reserved elsewhere (FR-REQ-043).

**With pharmacists:** let them finish the survey before they see the demo, or the demo changes their answers. Write down what they say, without names.

## Not included

Time limits for reservations, alerts on a locked phone or a closed page, map, prices, administration, hosting. A request ends after 60 minutes, but a reservation stays until someone ends it. [SRS Appendix F](SRS.md) says when each feature comes.

The prototype does not show that the system is fast on a server, that alerts arrive, or that it is secure. The pilot has to show that.

## Real sign-in

The same application with invitations, passkeys and roles instead of the role picker ([ADR-0025](adr/0025-nestjs-authentication-and-roles.md)). The pharmacies are still invented. Until the ethics approval it is only for the authors, never for real patients.

1. Stop the server, and invite the first administrator. The command prints a link that works once, for 72 hours.

   ```bash
   pnpm invite:administrator "Your name"
   ```

2. Start the server.

   ```bash
   pnpm start
   ```

3. Open the link **on this computer**, in Chrome or Edge. Then invite an owner for a pharmacy, and patients.

Each person needs their own browser profile or a private window, because a browser is signed in as one person. Safari refuses the cookie on `http://localhost`.

**Phones cannot use it yet.** A passkey works only over HTTPS or on the same computer, so phones need the hosted version (issue 60). The demo works on phones as before.

With `DATABASE_URL`, no invented pharmacies are added, because a server may have real ones. For your own test database set `SAMPLE_PHARMACIES=on`.

The data of the demo are in `.data/database`, the accounts in `.data/accounts`. They can never be mixed. If nobody can sign in any more, invite a new administrator with the command.

## Licences of pharmacies

Only a pharmacy whose licence somebody has checked is asked and can answer. On the day after the licence ends it is out, without anybody doing anything (FR-PHA-009). Administrators decide on the page of the pharmacy. The demo has no such page, because nobody signs in there; for it there is a command on the server. Stop the server first; with PostgreSQL it can go on, if it runs the same version.

```bash
pnpm pharmacy list
```

```bash
pnpm pharmacy suspend 2 --as "Your name" --reason safety
```

This only shows what would happen, for example how many reservations would end. The other author looks at it, and then the same command with `--yes` does it. `pnpm pharmacy` without anything lists all commands.

- The name after `--as` is written into the record, but it proves nothing. Whoever can run commands on the server can type any name.
- A suspension ends the reservations at this pharmacy. The patients are told not to go there, as soon as they have the page open. They can choose another pharmacy if one has the medicine and there is time.
- A new pharmacy needs two administrators: one registers it, the other one compares the licence and verifies it (FR-ADM-003).
- `deactivate` cannot be undone. The pharmacy has to be registered again. In the demo, neither **Reset demo** nor a restart brings back a pharmacy that was suspended or ended: use `reinstate`, or delete `.data/database`, which holds only invented data.
- With real sign-in, administrators do all of this in the app under **Pharmacies**, also registering one. There it begins without opening hours, which its owner sets.
- `register` also asks for the names, the pharmacist, the number in the syndicate, the district and the place, for example `--place 35.5600,45.4300`: on a map, press long on the door and copy the two numbers. `correct` changes one of them after a look at the new paper. Administrators read all of it in the app under Pharmacies.
- Type only what stands on the licence and the other papers. Never store a picture of them (SRS F.4).

## Opening hours

Only a pharmacy that is open is asked, and only there can a patient reserve (INV-01, INV-28). What has begun before closing time goes on. The invented pharmacies are open day and night, so that a demo works at any time. The owner changes that in the app: **Pharmacy → Opening hours**. Administrators have a command. Stop the server before you use it:

```bash
pnpm pharmacy hours 1
```

```bash
pnpm pharmacy hours 1 --as "Your name" --weekdays all --open 08:00-13:00,16:00-22:00
```

```bash
pnpm pharmacy hours 1 --as "Your name" --day 2027-03-21 --open closed --duty 22:00-08:00
```

- The first command shows the hours. The others only show what would change; add `--yes` to do it.
- These commands change the data with real sign-in. For the demo write `DEMO=on` in front, and the name is `Demo administrator`: `DEMO=on pnpm pharmacy hours 1 --as "Demo administrator" --weekdays all --open closed --yes`.
- `22:00-02:00` ends the next day, and `00:00-00:00` is 24 hours. A holiday does not end a shift that began the evening before.
- Night duty is added to the other hours, also on a holiday.
- **Reset demo** opens the invented pharmacies day and night again.

## Limits and times

How long a pharmacy may take, how many packs a patient can ask for and similar limits are in one place, with the ranges of [SRS](SRS.md) Appendix B. Stop the server before you change one:

```bash
pnpm parameters list
```

```bash
pnpm parameters set P-04 90 --as "Your name" --reason "Shorter evenings"
```

- The second command only shows what would change; add `--yes` to do it. The record keeps the old value, the new value, the name and the reason.
- A request or reservation that has begun keeps its deadline. The list says which limits count for everything at once.
- **Reset demo** does not change limits. For the demo write `DEMO=on` in front.

## Correct a translation

All texts are in [`packages/i18n/src/messages.ts`](../packages/i18n/src/messages.ts), with the three languages side by side. Change only the text between the quotes and keep the parts in `{braces}`. Then run `pnpm test`. Kurdish and Arabic are drafts until a native speaker and a pharmacist have read them.

## How it looks

It follows the light or dark setting of the device; people can choose under **Settings**. **Fewer effects** there switches off the glass and the movement, for example on an old phone. The rules are in [`docs/standards/design.md`](standards/design.md).

## For developers

| Command             | What it does                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`          | Demo server on port 4000 and web app on <http://localhost:5173>, both reload on changes                           |
| `pnpm check`        | Everything CI checks, except PostgreSQL 18 and the browser tests                                             |
| `pnpm test:browser` | Browser tests. Needs `pnpm build` first, and once `pnpm --filter @dawa/web exec playwright install chromium` |
| `pnpm format`       | Formats all files                                                                                            |

To use real PostgreSQL, see [`docker-compose.yml`](../docker-compose.yml).

| Folder               | Content                                                                |
| -------------------- | ---------------------------------------------------------------------- |
| `apps/api`           | NestJS server. `modules/` holds the business code, `app/` the platform |
| `apps/web`           | React app. `features/` has one folder per audience                     |
| `packages/contracts` | Shapes of all requests and answers, used by both sides                 |
| `packages/database`  | SQL migrations and the connection to either database                   |
| `packages/i18n`      | All texts                                                              |

Rules for working on it are in [`AGENTS.md`](../AGENTS.md) and [How we work](standards/contributing.md).
