# ADR-0021: Sign-in codes by WhatsApp or SMS, passkeys, and account recovery

- **Status:** Proposed
- **Date:** 2026-12-25
- **Relates to:** D-05, A-08, FR-ACC-001…019, FR-PHA-039, NFR-SEC-01, NFR-SEC-13, TBD-05, `P-62`, `P-64`, `P-65`, T-01, T-02, T-24, T-25, L-10, SAD §9.1, §11.3, §13.6, §13.12, ADR-0009, ADR-0025

## Context and problem statement

Patients sign in with a code sent to their phone, which up to SRS v0.2.1 meant SMS only. Four problems came up in the design review:

1. **SMS is hard to set up in Iraq.** Providers describe a sender-name registration with each mobile operator that takes weeks and costs money. The authors have no provider yet.
2. **Codes are weak.** ASVS 5.0.0 Level 2 asks for more than one factor (`6.3.3`) and, where SMS codes are used, for a stronger alternative (`6.6.1`). Owners and administrators had a second factor, but Pharmacists and Assistants did not, and a phone code alone could reset any staff password (`6.4.3`).
3. **Numbers are reassigned.** A new holder of a number could sign in and see the previous holder's medicine history.
4. **Loss was not covered.** Nothing said what happens when a staff member loses the second factor, or when a pharmacy's only owner leaves or dies.

## Decision drivers

- Patients on old phones must be able to sign in.
- A phone number stays the scarce resource behind the quotas (AC-01).
- ASVS Level 2 for all staff accounts.
- Low cost per sign-in; providers replaceable.

## Considered options

For the code channel: (a) SMS only; (b) **WhatsApp and SMS behind one port**; (c) WhatsApp only; (d) Telegram's code service.
For stronger sign-in: (e) **optional passkeys for patients, mandatory second factor or passkey for staff**; (f) mandatory second factor for everyone.

## Decision outcome

**Chosen: (b) and (e).** The structure is decided; the provider and the order of channels stay open until the delivery test (TBD-05, SRS G2-10).

- **Pilot.** Phone codes are not used. Patients and staff join by a personal invitation and create a passkey with it (SRS D-14, FR-ACC-025, ADR-0025). One invitation per person replaces the phone number as the scarce resource behind the quotas. Everything below applies from the public launch.
- **Codes.** One `OtpSender` port, one adapter per channel. `P-62` sets the order, WhatsApp then SMS by default. The patient can ask for the other channel. The preferred provider offers both through one contract.
- **Patients.** Code or passkey. Single-factor sign-in with a code is a documented deviation from `6.3.3` (SAD §13.12).
- **Staff, administrators, researchers.** Password plus TOTP, or a passkey with user verification. Pharmacy staff may have the second factor remembered on a device for `P-65` days.
- **Reset and recovery.** A password reset needs the phone code and the second factor or a recovery code. If both are lost, identity is checked again as at enrolment (FR-ACC-019). A pharmacy's ownership is transferred on documents and the approval of two administrators (FR-PHA-039).
- **Reassigned numbers.** A code sign-in after `P-64` days of inactivity unlinks the earlier history.

Option (a) depends on the slowest registration. Option (c) excludes people without WhatsApp and depends on Meta alone. Option (d) is out because Telegram is blocked in federal Iraq (ADR-0020). Option (f) would exclude many of the patients the service is for.

### Consequences

- Good: two independent routes for codes, and passkeys that need neither.
- Good: a stolen SIM alone no longer opens a staff account.
- Bad: Meta or the SMS provider learns that a number uses Dawa (L-10). The DPIA must accept this.
- Bad: WhatsApp may require a registered business, which the project does not have yet (TBD-05, TBD-16).
- Bad: a patient who returns after `P-64` days loses the old history.
- Bad: with only two administrators, neither can be replaced if both are unavailable. Sealed recovery codes are kept offline with the supervisor.

## Confirmation

- Delivery test: at least 50 codes per operator and channel, ≥ 95% within 60 s (SRS G2-10).
- Tests: a phone code alone never resets a staff password; a sign-in after `P-64` days returns an empty history; an old session cannot survive that period.
- ASVS checklist, chapter V6, reviewed by both authors.
