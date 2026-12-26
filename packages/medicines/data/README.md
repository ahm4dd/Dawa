# Medicine data

| File | What | Source |
|---|---|---|
| `official.tsv` | Every medicine approved for the Kurdistan Region, in the words of the agency | [National master list](https://blazor.kmcakrg.org/master-list) of the Kurdistan Medicines Control Agency. `official.json` says when it was read |
| `controlled.txt` | Names of controlled substances, so that they cannot be asked for (INV-09) | [Controlled drugs list](https://www.gov.uk/government/publications/controlled-drugs-list--2/list-of-most-commonly-encountered-drugs-currently-controlled-under-the-misuse-of-drugs-legislation), UK Home Office, updated 1 April 2025, [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Some spellings of the official list were added, also wrong ones such as `entanyl` |
| `spellings.tsv` | Kurdish and Arabic spellings, for searching only. **Drafts** until a pharmacist has read them | The authors |

**Never edit `official.tsv` by hand.** `pnpm medicines:update` reads the list again and shows what is new and what is gone. Read the changes, then commit them.

The agency's list does not say which medicines are controlled. `controlled.txt` is a precaution, not the Iraqi list. A pharmacist must confirm the national list before real people use the system (SRS G1-05, TBD-09).

The page of the agency states no terms of use (read on 26 December 2026).
