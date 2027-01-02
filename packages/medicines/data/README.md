# Medicine data

| File | What | Source |
|---|---|---|
| `official.tsv` | Every medicine approved for the Kurdistan Region, in the words of the agency | [National master list](https://blazor.kmcakrg.org/master-list) of the Kurdistan Medicines Control Agency. `official.json` says when it was read |
| `controlled.txt` | Names of controlled substances, so that they cannot be asked for (INV-09) | [Controlled drugs list](https://www.gov.uk/government/publications/controlled-drugs-list--2/list-of-most-commonly-encountered-drugs-currently-controlled-under-the-misuse-of-drugs-legislation), UK Home Office, updated 1 April 2025, [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Some spellings of the official list were added, also wrong ones such as `entanyl` |
| `brands.tsv` | Brands, connected with medicines of the official list. For searching only | [Awarded purchases](https://kimadia.gov.iq) of KIMADIA, the state company of Iraq, and the [register of human medicines](https://data.gov.ie/dataset/medicines-authorised-or-transfer-pending-products) of the HPRA, Ireland, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Names were shortened, connected and left out by us; the agencies have not checked it. `names.json` says when and from where |
| `names.tsv` | Arabic and Kurdish names of substances | [Wikidata](https://www.wikidata.org), [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `controlled-brands.txt` | Brands with a controlled substance, so that they are refused (INV-09) | As `brands.tsv` |
| `controlled-by-hand.tsv` | More names of controlled medicines, such as Valium, that the registers miss. `pnpm medicines:names` does not change it | The Wikidata item in the last column, or `none` for general knowledge. It can only block too much |
| `left-out.txt` | Names that a person has taken out of `brands.tsv` and `names.tsv`. پانادۆڵ is there because it is a brand: as a name of the substance it would also stand beside every mixture with paracetamol | The authors |
| `careful.txt` | Substances whose brands are used only after a pharmacist has confirmed them (DR-06b, TBD-09, insulins, methotrexate) | The authors |
| `spellings.tsv` | Kurdish and Arabic spellings, for searching only. **Drafts** until a pharmacist has read them | The authors |

**Never edit `official.tsv` by hand.** `pnpm medicines:update` reads the list again and shows what is new and what is gone. Read the changes, then commit them. Run `pnpm medicines:names` afterwards, because the brands belong to lines of this list.

**Confirming names.** Until a pharmacist has read a name, it is loaded only where the pharmacies are invented too. The pharmacist's word goes into the last column of `brands.tsv` and `names.tsv` as date, role and initials, for example `2027-02-01 pharmacist AB`. Start with the brands from Iraq. If the lines behind a brand change, `pnpm medicines:names` removes the word. The names in `spellings.tsv` cannot be confirmed yet; move a confirmed one to `names.tsv`.

`pnpm medicines:names` needs `pdftotext` and `pdftocairo` (package `poppler-utils`), because the purchases are PDF tables.

The agency's list does not say which medicines are controlled. `controlled.txt` is a precaution, not the Iraqi list. A pharmacist must confirm the national list before real people use the system (SRS G1-05, TBD-09).

The page of the agency states no terms of use (read on 26 December 2026). Neither does the page of KIMADIA.
