# Rule 04: Privacy and safety

> **Applies to:** every change. `AGENTS.md` has the rules that are never broken; here is how to keep them.

## Data about people

- Before you add a field, a log line, a notice or an address, ask what a pharmacy, another patient, an administrator and a thief with the log could learn from it.
- A pharmacy sees only what FR-RSP-004 and INV-03 list, in the reduced form of SRS F.3 for the stage. It MUST NOT see a patient's name, phone number, account ID or place. One exception is planned: a first name that the patient chooses to give at pickup.
- Numbers are data too. "3 pharmacies have it" tells who has a medicine if somebody asks often enough (INV-11).
- Logs take only the fields of `apps/api/src/app/logging/log-line.ts`. MUST NOT write a name, a medicine, a code, a phone number or text from a person into `msg`.
- Secrets such as invitation codes are shown once and stored as a hash. A secret stands after `#` in a link, never in the path or the query.
- MUST NOT send anything about people to a service outside, also not in a test.

## Medicines

- The list comes only from its source (ADR-0024), through `pnpm medicines:update` and `pnpm medicines:names`. MUST NOT write a medicine, strength, brand or translation from memory.
- What a pharmacist has not checked says so on the screen.
- MUST NOT suggest another medicine, a dose or a use. The patient and the pharmacist decide.
- Controlled substances are refused in every way in: list, brand, typed name, later trading.

## Sign-in, audit, consent and the research export

- Ask a person before the change. Both authors read it before the merge (NFR-ORG-12).
- A change to what is recorded, or to who is recorded, is never "only a refactoring". Compare the audit records before and after.
- A new permission is a row in the table of SRS §5.13 first.
- The object that remembers who acts exists once. Offer it under another name with `useExisting`, never with `useClass`: a second one knows nobody, and the database then sees nobody acting.
