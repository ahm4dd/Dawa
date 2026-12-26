# ADR-0024: The national master list as the source of the catalogue

- **Status:** Proposed
- **Date:** 2026-12-26
- **Relates to:** SRS FR-CAT-001, 004, 005, 010, 011, DR-04, INV-09, NFR-PERF-03, NFR-SAF-03, TBD-09; SAD §10.3, §10.6; ADR-0004, ADR-0007

## Context and problem statement

The first 40 medicines were written by hand. Their strengths and forms had no source, which is not acceptable where a wrong strength can put the wrong medicine on hold (H-01). The catalogue needs an official source, must stay up to date, and must never offer a controlled medicine.

## Decision drivers

- Every medicine can be traced to a source; nothing is guessed.
- An update is reviewed by a person before patients see it.
- A mistake about controlled medicines blocks too much, never too little.
- No new running system for two authors.

## Considered options

For the source: (a) **the national master list of the Kurdistan Medicines Control Agency**, 4,213 lines with national codes, public; (b) the Iraq Essential Drugs List 2023, about 540 lines, a PDF; (c) a commercial or foreign database.
For the import: (d) the server reads the agency's site; (e) **a command writes a file that is reviewed and committed, and the server loads that file when it starts**.
For controlled medicines: (f) wait for the national list; (g) **block by the published list of another country until a pharmacist confirms the national one**.

## Decision outcome

**Chosen: (a), (e) and (g).**

`pnpm medicines:update` reads the public list one page at a time, writes `packages/medicines/data/official.tsv` and prints what is new, gone or incomplete. A weekly workflow does the same and opens an issue when something has changed. When the server starts, it makes the catalogue equal to the file in one transaction. A medicine that is gone is hidden, never deleted, because old requests refer to it. A recall is never ended by an import.

Name, strength, form and route stay in the words of the agency, also where they contain spelling mistakes. The system adds only a simple kind for the picture and the filter, and spellings for the search.

A medicine is controlled if its name or strength contains a name from the UK list of controlled drugs (Open Government Licence), or if its national code is in the group of sedatives (`04-A`) or strong painkillers (`04-H`). Triggers refuse request lines, positive answers and reservation lines for controlled or recalled medicines (INV-09); the search does not return them.

The search follows SAD §8 with `pg_trgm`. The database finds candidates on a normalised key, and the domain code ranks them and accepts at most one wrong letter in words of five letters or more.

### Consequences

- Good: 3,900 medicines with a source instead of 40 without one. Measured on the embedded database: the slowest 5% of searches take about 70 ms with this list and 264 ms with 20,000 medicines (limit: 300 ms).
- Good: every change of the list is visible in the history of the repository.
- Bad: the list does not say which medicines need a prescription, are controlled or must be kept cold, and has no Kurdish or Arabic names and mostly no brands. FR-CAT-001 and FR-CAT-008 stay open until a pharmacist has added them.
- Bad: about 1,200 lines have no form. They are shown as they are, and must not get alternatives (DR-06).
- Bad: medicines that are not controlled in Iraq may be blocked, and the other way round. Before the pilot a pharmacist must confirm the list (G1-05).
- Bad: the page of the agency states no terms of use. It is public information, read slowly and with its source named. If the agency objects, the file can be replaced without a change to the code.

## Confirmation

- Tests read the committed file: known controlled medicines are blocked, also the ones that the agency writes wrongly, and common ones are not.
- Tests go around the application and try to store controlled and recalled medicines.
- A second import changes nothing.
