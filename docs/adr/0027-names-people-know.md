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

**When a brand is connected.** All of these must be the same for the brand and for a line of the national list: all ingredients, the way of taking it, the kind (ordinary, slow, liposomal, plaster, lozenge, mixed insulin and others), and at least one strength. Without the last rule, Xgeva would lead only to the denosumab of Prolia, half as strong and for another illness. For injections, a strength per vial and one per ml cannot be compared, so those are connected. So are brands and lines without any strength. A name that is not understood completely is not connected. A line from KIMADIA counts only if its code and its scientific name say the same. If two entries for a brand contain different ingredients, also when one of them fits no line of our list, the brand is left out. `left-out.txt` holds brands that a person has taken out: Sudafed would lead only to a nose spray.

**Where small differences matter,** the search uses a brand only after a pharmacist has confirmed it: insulins, medicines with a narrow range such as warfarin and levothyroxine (DR-06b), methotrexate, which is taken once a week, and the open cases of TBD-09. They are in `careful.txt`.

**Controlled medicines.** The names of controlled substances, also in Arabic and Kurdish, and of brands with one are stored apart, in `catalogue.controlled_name`. Who types such a name, alone or among other words, gets "cannot be asked for here" and no similar name, because a similar name would be another medicine: the Arabic word for morphine is a part of the one for apomorphine. If the text is only nearly such a name ("zanax", "valum"), only medicines whose name begins with it are shown, and nothing similar. `controlled-by-hand.tsv` adds 37 names that both registers miss, among them Valium, Tramal and Captagon. Wikidata confirms 21 of them; the others come from general knowledge and say so. They can only block too much.

**Confirmation by a pharmacist.** The last column of `brands.tsv` and `names.tsv` holds the date, the role and the initials. A brand also keeps a fingerprint of its lines in the national list. If those change, the confirmation no longer counts. Names without confirmation are loaded only where the pharmacies are invented too. This also applies to the 41 spellings of the authors.

**Search.** All typed words must fit into one name; only strength and form may come from the medicine. "Panadol Extra" is therefore never answered with plain paracetamol. Names with a mistake are shown only if nothing fits exactly, and under a warning.

**Results in groups.** One medicine of the national list often has many lines, and the list spells its name in several ways. The import therefore stores two more columns in `catalogue.product`: `family`, the substances of the line, and `title`, a name in the words of the agency without amounts. Lines with the same family are one result: 2,114 instead of 3,872 for the medicines that can be asked for. Grouping by the name was tried first; it split 311 medicines and mixed 25. A line whose substances are not clear joins them only if nothing in it points to another substance; otherwise it stays alone, and its title also says the other substance: "Insulin degludec + liraglutide".

- A result is a medicine **and** the brand by which it was found, so the name on the box stays visible.
- Arabic and Kurdish names of one substance are stored for a mixture as names of an **ingredient**. The app says "contains" before them, never "also called".
- The page of a brand puts the lines that are taken like the brand first. It does not claim that the brand has each strength, and leaves this out for brands for children, such as Panadol Baby. To do (issue 103): keep the brand's own strengths, which the sources state.
- A group makes a medicine easier to find. It does **not** say that its lines can replace each other: salts, strengths and slow forms are together. Equal medicines (FR-CAT-002) need a pharmacist. A patient always chooses one exact line.
- The medicines that a patient has opened stay in the memory of the page and are never stored. The address of a page holds only the number of a line, not what was typed.

### Consequences

- Good: 1,275 brands lead to 1,267 of the 3,872 medicines that can be asked for, and 2,324 of them have another name to be found by.
- Good: with 20,000 medicines, 95% of all searches took less than 210 ms on a laptop with PostgreSQL (limit: 300 ms); most took 10 to 40 ms.
- Bad: well-known brands are still missing, among them Adol, Amoxil, Concor, Voltaren, Zantac and Zyrtec, because no source that we may use has them in a form that matches. Typed names (ADR-0026) and the administrator fill this gap.
- Bad: a brand leads to every strength of its medicine in the national list, also to those it is not sold in. The patient chooses the strength, and the pharmacist checks it.
- Bad: some brands show only one of their forms, for example Imigran only the nose spray, because the others are missing in a source or were not understood.
- Bad: only 44 Kurdish names were found. Kurdish needs people.
- Bad: before a pharmacist has read the names, the pilot has none of them.
- Bad: KIMADIA states no terms of use. The tables are public notices, read slowly and with their source named. If the company objects, its lines are removed.
- Bad: the file that HPRA published on 25 December 2026 was empty. The version of 21 October 2026 from web.archive.org is used; `names.json` holds its address and checksum.
- The page `/sources` names all sources and their licences, also the UK list of controlled drugs. Everybody can open it without signing in. Whoever adds a source adds it there.

## Confirmation

- A fixed list of real searches in three scripts must find the right medicine first.
- Tests hold every case that went wrong while this was built: mixed and fast insulin, slow release, combinations, brands with an incomplete entry, simple salts, other strengths.
- No controlled medicine has a brand in the search, and no allowed medicine is refused as controlled.
- Without confirmation by a pharmacist, a test finds no brand in production settings.
