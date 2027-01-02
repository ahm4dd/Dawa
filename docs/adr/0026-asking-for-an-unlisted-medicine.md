# ADR-0026: Asking for a medicine that is not in the list

- **Status:** Proposed
- **Date:** 2026-12-27
- **Relates to:** SRS FR-REQ-002, 004, 017, FR-RSP-014, FR-RES-003, FR-CAT-020…022, INV-03, INV-09, INV-25, INV-27, DR-04, DR-13, NFR-SAF-03, H-01, H-09, H-11, `P-68`…`P-70`; SAD §10.3, §14.1; ADR-0007, ADR-0024; CR-36

## Context and problem statement

A patient could choose only from the list. That was a privacy and safety rule: free text can contain a name or a phone number, and nobody can check whether it is a controlled medicine. But the national list has almost no brand names, and it only has what the agency has registered. Whoever does not find their medicine gets no help at all, although the pharmacy might have it.

## Decision drivers

- The patient gets an answer today, not after an administrator has worked on the list.
- Nobody can reserve something that has not been identified exactly (H-01).
- Text does not become a way around the block on controlled medicines (INV-09), or a way to give pharmacies personal data (INV-03).
- What people type can say something about their health, so it must not spread.

## Considered options

1. No free text, as until now.
2. The text goes only to an administrator, who adds the medicine to the list.
3. **The text also goes to the pharmacies, clearly marked. A reservation is possible only after the pharmacist has chosen a listed medicine and the patient has accepted it.**

## Decision outcome

**Chosen: option 3.** A. E. Tariq decided this on 2026-12-26 (CR-36). L. B. Taha agrees, as A. E. Tariq reported on 2026-12-27.

- A request line names exactly one of three things: a product, a group of equal products, or a typed name. The database checks that.
- Name, strength and form are separate fields with short limits. Before sending, the app says not to write anything personal.
- The medicine that a typed line stands for is stored with the pharmacist's answer. The line itself never changes; only its text is deleted later (INV-25).
- The database refuses a text that contains the name of a controlled medicine, or of its known brands, in Latin, Arabic or Kurdish letters, and also phone numbers, links and accounts. A patient can send `P-68` typed names a day, and each one counts towards the other limits as well.
- Staff see the text marked "typed by the patient, not in the list". They can answer:
  - **this medicine of the list**: they choose it, and it must not be controlled. The patient sees what it is and must accept it before reserving;
  - **we have it, but it is not in the list**: the patient is asked to phone or visit. No reservation;
  - **not available**;
  - **cannot be asked for here**: for medicines that the filter has missed. It counts as "not available" for this pharmacy, and the administrator is told and can put the name on the blocked list. One person at one pharmacy cannot end the request for everybody.
- A reservation always has a listed, uncontrolled product, as before. The check for controlled medicines refuses an empty product instead of letting it pass.
- If the typed name is in the list after all, the app offers those medicines instead.
- Strength and form may stay empty, because many people do not know them.
- **Not confirmed by the authors yet:** the application also refuses a text that is only *nearly* the name of a controlled medicine, such as one wrong letter, and asks the patient to check the spelling or to ask a pharmacist. FR-REQ-017 asks only for names that are contained in the text. Without this, one wrong letter would be a way around the filter. With it, a harmless name that looks similar is refused too, unless the similar word stands in the name of a medicine that everybody can ask for, such as "vitamin". The database itself refuses only the exact names, also with an ending or a short word written together with them.
- An administrator sees the text without the patient, the request or the pharmacy, and can add the medicine to the list or connect the name to one that is there.
- The text is not written to the audit record, logs, traces, push messages or the research export. It is deleted after `P-69`.

### Consequences

- Good: nobody ends at "nothing found", and the list grows from what people really look for.
- Good: what is reserved is still always a checked product.
- Bad: the filter cannot catch every spelling of a controlled medicine. The pharmacist is the last check, as at the counter today. This is the new hazard H-11, and a pharmacist has to rate it before the pilot (G1-05).
- Bad: the filter cannot recognise a person's name. The app asks people not to type one, and staff can report it.
- Bad: until an administrator has blocked a name that the filter missed, other pharmacies still see it for the time of the request.
- Bad: a typed name takes the pharmacist longer than one tap, so the limit is low.

## Confirmation

- Tests go around the application and try to store a line with none or two of the three names, a controlled name in three scripts, a phone number, and one text more than the limit at the same moment.
- A test shows that a reservation without a listed product is impossible.
- A test searches the audit record and the log for a typed text and finds nothing. The export does not exist yet.
- A test in the browser goes through the whole way in three languages: the patient types, a pharmacist chooses, the patient compares and accepts.
