# Pre-pilot analysis

Scripts behind the Chapter 4 results and the Chapter 3 flowchart. Every number in
Chapter 4 comes from these scripts; outputs go to `output/`, figures to `../docs/figures/`.

| Script | Produces |
|---|---|
| `discovery_sim.py` | SQ1 Monte Carlo: Table 4.1, Table 4.2, Figure 4.1 |
| `breakeven.py` | SQ1 break-even response rate (Section 4.1) |
| `leakage_sim.py` | SQ3 leakage simulation (10,800 runs): Tables 4.3–4.4, Figure 4.2 |
| `sq3_anova.py` | Two-way ANOVA on excess leakage at q = 100 |
| `location_capacity.py` | H3 location error and notification load: Tables 4.5–4.6, Figures 4.3–4.4 |
| `pilot_duration.py` | Planning check, not a report result: two against four pilot weeks (SRS D-13) → `output/pilot_duration.txt` |
| `flowchart.py` | Figure 3.1, methodology flowchart |
| `verify.py` | Independent checks of the outputs (Section 3.4.5); exits non-zero on failure |
| `style.py` | Shared figure style |

Run in this order (about 30 s in total on the study workstation):

```bash
cd analysis && python3 discovery_sim.py && python3 breakeven.py && python3 leakage_sim.py && python3 sq3_anova.py && python3 location_capacity.py && python3 flowchart.py && python3 verify.py
```

Requires Python 3.14 with NumPy, SciPy, pandas and Matplotlib (versions in Chapter 3, Table 3.2).
All seeds are fixed. These are model estimates, not pilot data.
