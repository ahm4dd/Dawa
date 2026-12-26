# ADR-0027: Brands and Arabic and Kurdish names from public registers

- **Status:** Proposed
- **Date:** 2026-12-27
- **Relates to:** SRS FR-CAT-010, 011, DR-06b, DR-13, INV-09, NFR-PERF-03, NFR-SAF-03, H-01, TBD-09; SAD §10.3, §10.6; ADR-0024, ADR-0026

## Context and problem statement

The national master list (ADR-0024) has almost only scientific names. Of 17 well-known brands, among them Panadol, Augmentin and Ventolin, a search found none. Patients know the name on the box. A wrong connection, however, leads to a wrong medicine (H-01).

## Decision drivers

- Every name has a source; nothing is guessed. What is unclear is left out and reported.
- A name only helps to search. It never chooses a strength, and pharmacies are always asked for the medicine of the national list.
- The licence of a source allows it to be used.
- No name reaches a real patient before a pharmacist has read it (NFR-SAF-03).

## Considered options

(a) Tables of awarded purchases of **KIMADIA**, the state company of Iraq, with national code, scientific name and trade name; (b) the public register of the **Irish** agency HPRA, CC BY 4.0; (c) **Wikidata**, CC0; (d) the Italian register, CC BY 4.0; (e) the Saudi register; (f) names written by hand.

## Decision outcome

**Chosen: (a) and (b) for brands, (c) for Arabic and Kurdish names of substances.**

- Wikidata is not used for brands: its lists of ingredients are incomplete, for example one of six for a cream.
- The Italian register names ingredients only through ATC codes, which mixed up combinations.
- The Saudi register does not allow copying.

`pnpm medicines:names` reads the sources slowly, connects the names and writes files in `packages/medicines/data`. A person reads the changes before a commit.

**When a brand is connected.** All three must be the same for the brand and for a line of the national list: all ingredients, the way of taking it, and the kind of release (ordinary, slow, liposomal, mixed insulin). A name that is not understood completely is not connected. A line from KIMADIA counts only if its code and its scientific name say the same. If two sources, or two entries of one source, disagree about a brand, it is left out.

**Where small differences matter,** the search uses a brand only after a pharmacist has confirmed it: insulins, medicines with a narrow range such as warfarin and levothyroxine (DR-06b), and the open cases of TBD-09. They are in `careful.txt`.

**Controlled medicines.** The names of controlled substances and of brands with one are stored apart, in `catalogue.controlled_name`. Who types one gets a clear "cannot be asked for here" and no similar name, because a similar name would be another medicine.

**Confirmation by a pharmacist.** The last column of `brands.tsv` and `names.tsv` holds the date, the role and the initials. A brand also keeps a fingerprint of its lines in the national list. If those change, the confirmation no longer counts. Names without confirmation are loaded only where the pharmacies are invented too. This also applies to the 41 spellings of the authors.

**Search.** All typed words must fit into one name; only strength and form may come from the medicine. "Panadol Extra" is therefore never answered with plain paracetamol. Names with a mistake are shown only if nothing fits exactly, and under a warning.

### Consequences

- Good: 1,419 brands lead to 1,319 of the 3,872 medicines that can be asked for, and 2,301 of them have another name to be found by.
- Good: with 20,000 medicines, 95% of all searches took less than 240 ms on a laptop with PostgreSQL (limit: 300 ms); most took 10 to 40 ms.
- Bad: well-known brands are still missing, among them Adol, Amoxil, Concor, Voltaren, Zantac and Zyrtec, because no source that we may use has them in a form that matches. Typed names (ADR-0026) and the administrator fill this gap.
- Bad: only 44 Kurdish names were found. Kurdish needs people.
- Bad: before a pharmacist has read the names, the pilot has none of them.
- Bad: KIMADIA states no terms of use. The tables are public notices, read slowly and with their source named. If the company objects, its lines are removed.
- Bad: the file that HPRA published on 25 December 2026 was empty. The version of 21 October 2026 from web.archive.org is used; `names.json` holds its address and checksum.
- To do: a page in the app that names the sources and their licences, also for the UK list of controlled drugs. It comes with the new search screen and is needed before the app is public.

## Confirmation

- A fixed list of real searches in three scripts must find the right medicine first.
- Tests hold every case that went wrong while this was built: mixed and fast insulin, slow release, combinations, brands with an incomplete entry, simple salts.
- No controlled medicine has a brand in the search, and no allowed medicine is refused as controlled.
- Without confirmation by a pharmacist, a test finds no brand in production settings.
