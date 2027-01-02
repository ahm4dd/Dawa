# States: who does what, and who hears of it

Open this before you change a state, a step or a clock of a request, a reservation or a pharmacy. The rules are in [SRS §7.3](../SRS.md); this page says where they are in the code. The first two columns are checked: a step that the database does not know, or one that is missing here, fails a test (`apps/api/src/__tests__/state-guide.spec.ts`).

**True for every step**

- The aggregate decides, `save` writes it only if the old state is still there, and the database compares it with `kernel.allowed_transition` once more (INV-08). One exception: the clock of the requests, see there.
- The database writes one audit record for each step, in the same transaction, with who acted (INV-14). No code has to do it.
- "Hears of it" means an open page, which then asks again. Alerts on a locked phone come with issue 44.
- A state without a line that begins with it is final today. `REJECTED` gets a way back with FR-PHA-007.

## Request

`apps/api/src/modules/discovery/domain/aggregates/request.ts`, SRS §7.3.1

| From | To | When | Method | Called by | Who hears of it |
|---|---|---|---|---|---|
| `DRAFT` | `OPEN` | The patient asks | none, the repository opens it | `submit-request.handler.ts` | The patient and every pharmacy asked |
| `OPEN` | `SATISFIED` | Every medicine is reserved or collected | `settle` | `reserve.handler.ts` | The patient and the pharmacy of the reservation |
| `SATISFIED` | `OPEN` | A reservation ends without a collection, and there is time left | `settle`, or `openAgain` if the pharmacy failed | What ends a reservation, see below | The patient and the pharmacy of the reservation |
| `OPEN` | `CLOSED` | The patient closes it. Or its time is over, it was reserved once, and nothing is reserved now | `close`, `endIfOver` | `close-request.handler.ts`, the clock | The patient and every pharmacy asked |
| `OPEN` | `EXPIRED` | Its time is over, and nothing was ever reserved | `endIfOver` | The clock | The patient and every pharmacy asked |
| `OPEN` | `HOLDING` | Its time is over, and a reservation still waits or is set aside | `endIfOver` | The clock | The patient and every pharmacy asked |
| `SATISFIED` | `HOLDING` | The same | `endIfOver` | The clock | The patient and every pharmacy asked |
| `SATISFIED` | `CLOSED` | Its time is over, and everything has been collected | `endIfOver` | The clock | The patient and every pharmacy asked |
| `HOLDING` | `OPEN` | The pharmacy has failed the patient, at most `P-66` times (FR-REQ-045) | `openAgain` | What ends a reservation, see below | The patient and the pharmacy of the reservation |
| `HOLDING` | `CLOSED` | The last reservation has ended in another way. Or the pharmacy has failed, but there were `P-66` reopenings already, or it was noticed more than `P-63` minutes later | `settle`, also from inside `openAgain` | What ends a reservation, see below | The patient and the pharmacy of the reservation |

**The end by time is written twice.** The clock, `end-overdue-requests.handler.ts`, ends many requests with one statement and the function `discovery.state_now` of the database, without the aggregate. Whoever loads one whose time is over ends it with `endIfOver`. Change both together; `request-state.spec.ts` compares them.

What `endIfOver` does while loading is stored only if the command then succeeds. Reserving and closing are refused, which undoes it, and the clock ends the request. If a command on a reservation succeeds, only the patient and that one pharmacy hear of it. The pages of the others ask again by themselves when the time on them reaches zero.

**Not built yet:** closing a request with everything reserved, cancelling one (`CANCELLED`), and asking further away (FR-REQ-032).

## Reservation

`apps/api/src/modules/reservation/domain/aggregates/reservation.ts`, SRS §7.3.3. It begins as `PENDING_CONFIRMATION` in `reserve.handler.ts`. After each step the patient and the pharmacy hear of it.

| From | To | When | Method | Called by | Then the request |
|---|---|---|---|---|---|
| `PENDING_CONFIRMATION` | `CONFIRMED` | The staff have set it aside, before `P-22` is over | `confirm` | `confirm-reservation.handler.ts` | stays |
| `PENDING_CONFIRMATION` | `DECLINED` | The staff cannot hold it. A reason is needed | `decline` | `decline-reservation.handler.ts` | `openAgain`. If it is open after that, the offer is taken back |
| `PENDING_CONFIRMATION` | `LAPSED` | Nobody reacted within `P-22` | `endIfOver` | `end-overdue-reservation.handler.ts` | `openAgain`; the offer stays |
| `PENDING_CONFIRMATION` | `CANCELLED_BY_PATIENT` | The patient cancels | `cancel` | `cancel-reservation.handler.ts` | `settle` |
| `PENDING_CONFIRMATION` | `CANCELLED_BY_PHARMACY` | The pharmacy is suspended or leaves (INV-21) | `stop` | `pharmacy-reservations.ts` | `openAgain` |
| `CONFIRMED` | `COLLECTED` | The code is right, somebody has checked the packs for every recall in force, not everything is recalled (CR-40), and the patient takes it | `collect` | `collect-reservation.handler.ts` | `settle` |
| `CONFIRMED` | `NOT_DISPENSED` | The code is right, and the pharmacist decides against it (DR-17). A reason is needed | `refuse` | `refuse-reservation.handler.ts` | `settle` |
| `CONFIRMED` | `CANCELLED_BY_PATIENT` | The patient cancels, or takes nothing at the counter | `cancel`, `leave` | `cancel-reservation.handler.ts`, `leave-reservation.handler.ts` | `settle` |
| `CONFIRMED` | `CANCELLED_BY_PHARMACY` | The staff cannot hold it after all, with a reason. Or the pharmacy is suspended or leaves | `callOff`, `stop` | `call-off-reservation.handler.ts`, `pharmacy-reservations.ts` | `openAgain`. After `callOff`, if it is open then, the offer is taken back |
| `CONFIRMED` | `EXPIRED` | Nobody came within `P-04` | `endIfOver` | `end-overdue-reservation.handler.ts` | `settle` |

A reservation that ends by time keeps the deadline as its end, also if the clock came later. When a pharmacy stops, one whose time was already over becomes `LAPSED` or `EXPIRED`, and not `CANCELLED_BY_PHARMACY`. Several reservations of one request there use up one reopening together.

## Pharmacy

`apps/api/src/modules/pharmacy/domain/aggregates/pharmacy.ts`, SRS §7.3.6. It begins as `PENDING` in `registration-step.ts`, from a page or the terminal. An administrator decides on a page, through `decide-as-administrator.handler.ts`, or with a name in the terminal (`pnpm pharmacy`), through `decide-on-pharmacy.handler.ts`. Both use `decision-step.ts`. The pharmacy hears of each step. If it leaves or comes back, the patients who have a request there hear of it too.

| From | To | When | Method | Called by | Then its reservations |
|---|---|---|---|---|---|
| `PENDING` | `VERIFIED` | Another administrator than the one who typed the licence has checked it (FR-ADM-003) | `decide` | `verify` | there are none |
| `PENDING` | `REJECTED` | The check failed. A reason is needed | `decide` | `reject` | there are none |
| `VERIFIED` | `SUSPENDED` | An administrator decides so, with a reason. Or the licence is over (FR-PHA-009) | `decide`, `endLicence` | `suspend`, and the clock `suspend-expired.handler.ts` | end, see `stop` above |
| `SUSPENDED` | `VERIFIED` | An administrator lifts it, or enters a new licence and only that was missing | `decide` | `reinstate`, `renew` | there are none |
| `VERIFIED` | `DEACTIVATED` | It leaves for good | `decide` | `deactivate` | end, see `stop` above |
| `SUSPENDED` | `DEACTIVATED` | The same | `decide` | `deactivate` | there are none |

A new licence (`renew`) and other papers, such as the legal name or the place (`correct`), change no state of a pharmacy that takes part. Both come from the same method, because an administrator has read the paper. `verify` is refused as long as the papers are not written down (DR-01).

A pause and the opening hours are no states: they decide whether a pharmacy is asked, and change nothing here.

**Not built yet:** `PENDING_CHANGE` (FR-PHA-008) and a new try after `REJECTED` (FR-PHA-007).
