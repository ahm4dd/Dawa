# Rule 07: Documents

> **Applies to:** `docs/**`, `AGENTS.md`, `.agents/**`, `README.md`

- A requirement changes only by a pull request with a new version of the SRS and a line in its history (NFR-ORG-08). The list of stages in Appendix F also needs the yes of both authors. Every other change of what the system does (`CR-…`) needs a person's yes, and the history says who agreed. MUST NOT change one to make the code fit.
- A decision with a price gets an ADR from the template in `docs/adr/README.md`. Its status is "Proposed" until a person accepts it.
- The SAD describes what is there, and says "planned" for what is not. When the code changes it, it changes in the same pull request.
- MUST NOT write that the supervisor, a pharmacist or an author has approved something without their word. Record who said it and when.
- Results of the surveys stay out of the documents until the authors close them.
- "AI tools" in the report means the models used for analysis, not the ones that write code.
- `RESEARCH-GUIDE.md` is private and MUST NOT be committed.
- Plain English, short sentences, one topic for each section. Numbers and claims have a source.
- `python3 .github/scripts/check-docs.py` checks IDs and links, `pnpm agents:check` checks these rules.
