# Chapter 3: Materials and Methods

This chapter describes two connected evaluations. The **pre-pilot evaluation** was carried out for this report: a Monte Carlo estimate for SQ1, the full leakage simulation for SQ3, and analytical checks of location privacy and notification load. Its results are in Chapter 4. The **field pilot** is the four-week study in Sulaymaniyah that will supply measured answers to SQ1 and SQ2. Its protocol and analysis plan are fixed here, before any pilot data exist. Every section states which of the two it describes.

## 3.1 Materials

### 3.1.1 Hardware

**Table 3.1.** Hardware used in the study.

| Item | Specification | Used for |
|---|---|---|
| Analysis and simulation workstation | AMD Ryzen 7 6800H (8 cores, 16 threads), 14 GB RAM available, Linux (kernel 7.0) | All pre-pilot simulations, figures and verification checks |
| Application server (pilot) | Containerised deployment on a cloud or VPS provider in a European region, chosen against the criteria in SAD §12.4 and ADR-0018; Cloudflare edge in front | Running the platform during the pilot |
| Pharmacy devices (pilot) | Each pharmacy's own smartphone or desktop with Telegram, or a browser for the web responder | Receiving and answering requests |
| Patient and researcher devices (pilot) | Smartphones with a current browser; iOS 16.4 or later for web push on iPhone | Sending requests; running the paired search tasks |
| Phone-search equipment (pilot) | A study mobile phone with a fixed number, and a timestamped search diary | The phone-search baseline in SQ1 |

### 3.1.2 Software

**Table 3.2.** Software and versions.

| Purpose | Software (version) | Notes |
|---|---|---|
| Simulation and analysis (pre-pilot) | Python 3.14.4; NumPy 2.5.4 [@harris2020numpy]; SciPy 1.18.1 [@virtanen2020scipy]; pandas 3.1.1 [@mckinney2010pandas] | Scripts in the repository's `analysis/` folder: `discovery_sim.py`, `breakeven.py`, `leakage_sim.py`, `sq3_anova.py`, `location_capacity.py`, `flowchart.py`, `verify.py` |
| Figures | Matplotlib 3.11.2 [@hunter2007matplotlib] | 300 dpi PNG; serif font metrically compatible with Times New Roman |
| Additional pilot analysis | statsmodels [@seabold2010statsmodels] and lifelines [@davidsonpilon2019lifelines] | GEE, Cox models and Kaplan–Meier estimates; versions locked when the pilot starts |
| Platform server | Node.js 26 LTS, NestJS (Fastify adapter), pg-boss job queue | Modular monolith (SAD §5) |
| Database | PostgreSQL 18 with PostGIS 3.6 | Single system of record; invariants enforced in the database |
| Patient and staff clients | React 19, Vite (progressive web app), Mantine, MapLibre with self-hosted vector tiles, h3-js | The patient's location is snapped to an H3 cell on the device |
| Pharmacist channel | Telegram Bot API, paced at 25 messages/s, below the documented limit of about 30 messages/s for bulk notifications [@telegrambotfaq] | Web responder as fallback |
| Survey tools | Google Forms (pharmacy questionnaire, 36 items P1–P36; patient questionnaire) | Responses exported as CSV |

### 3.1.3 Platform Settings and Research Tools

The platform is configured by named parameters in the SRS (Appendix B). Table 3.3 lists those that affect the experiments. The default values are the ones evaluated in Chapter 4 and used in the pilot unless the formative survey changes them (Section 3.3.3).

**Table 3.3.** Platform parameters used in the experiments (SRS Appendix B).

| Parameter | Meaning | Default | "Strict" level in SQ3 |
|---|---|---|---|
| P-01 | Broadcast radius | 5 km | — |
| P-03 | Request lifetime; also the time cap T<sub>max</sub> for SQ1 | 60 min | — |
| P-04 | Reservation hold | 120 min | — |
| P-05 | Medicines (lines) per request | 5 | 3 |
| P-06 | Requests per patient account per day | 5 | 2 |
| P-11 | Positive responses visible to the patient | 5 | 3 |
| P-12 | Individual alerts per pharmacy per hour before a digest | 20 | — |
| P-21 | H3 resolution for location snapping | 8 (average cell 0.737 km²) | — |
| P-24 | Pharmacies notified per round | 30 | — |
| P-53 | Distinct products per account per 7 days | 15 | 8 |
| P-54 | Distinct request cells per account per 24 h | 3 | 2 |

The "strict" level is a hypothetical tighter setting used only to see how leakage responds; it is not a proposed default.

Research tools are: the pharmacy and patient questionnaires; a search diary in which the researcher records the start time, each call and the time of the first confirmed "yes"; the System Usability Scale (SUS) [@brooke1996sus]; and the platform's research export, which writes pseudonymised event records with a manifest of the parameter values and software version in force.

## 3.2 Procedure

### 3.2.1 Research Steps

The study follows seven steps (Figure 3.1).

1. **Literature review.** Ten studies were compared in a matrix (Chapter 2) to define the gap, the research questions and the objectives.
2. **Formative surveys.** Pharmacists and patients in Sulaymaniyah answer questionnaires that test the study's premises and the default parameters. Collection is in progress; results are not reported until it closes. Pre-set decision rules (Section 3.3.3) determine whether a default is revised.
3. **Requirements and architecture.** The SRS and the software architecture document fix the abuse controls, H3 location snapping and the Telegram dispatcher.
4. **Pre-pilot evaluation (this report).** (a) Monte Carlo estimate of SQ1; (b) leakage simulation for SQ3; (c) analytical checks of location error and notification load. If the default controls did not lower leakage for every strategy, or blocked more than 1% of honest requests, the controls would be tuned and step 4 repeated.
5. **Build and acceptance testing.** The platform is built and tested against the SRS non-functional requirements. The abuse rules live in one shared package that both the server and the leakage tool call (ADR-0017).
6. **Field pilot.** Four weeks with at least 15 pharmacies (Section 3.2.3).
7. **Analysis and reporting.** As set out in Section 3.4.

![Proposed methodology flowchart](figures/fig3_1_methodology_flowchart.png)

**Figure 3.1.** Proposed methodology flowchart: inputs, the seven ordered steps, the two decision points and the outputs.

Figure 3.1 shows the two loops. After step 2, a default the survey does not support is revised through a change request. After step 4, controls that fail the stated test are tuned before the build continues.

### 3.2.2 Pre-pilot Evaluation: Conditions and Repetitions

**(a) SQ1 Monte Carlo model.** A search task is one medicine with a given *popularity*, the probability that any one pharmacy stocks it. Three strata are used: common (0.70), moderate (0.35) and scarce (0.10). Each task draws one stock realisation for 15 pharmacies, and both methods face that same realisation, so the two times form a matched pair, as in the field protocol.

- *Phone search (baseline):* the searcher calls the 15 pharmacies in a random order, one at a time, and stops at the first confirmed "yes" or at 60 min.
- *Platform:* the request reaches all 15 pharmacies at once. A pharmacy that holds the medicine answers with probability *r* (default 0.60, the SRS target), after a random delay.

Table 3.4 lists the assumptions. The responder delay has two scenarios. Scenario A is a lognormal distribution fitted to the hospital notification study (median 10 min, 80th percentile 35 min) [@phua2018nfc]. Scenario B assumes faster one-tap answers (median 3 min, 80th percentile 7 min). The phone parameters are the authors' assumptions and will be replaced by search-diary data from the pilot.

**Table 3.4.** Assumptions of the SQ1 Monte Carlo model.

| Quantity | Value | Source |
|---|---|---|
| Pharmacies within reach | 15 | Pilot size (O1) |
| Time cap T<sub>max</sub> | 60 min | P-03 |
| Popularity by stratum | 0.70 / 0.35 / 0.10 | Assumed strata |
| Platform response rate *r* | 0.60; sensitivity 0.30 and 0.90 | SRS target |
| Responder delay, scenario A | Lognormal, median 10 min, 80th percentile 35 min (σ = 1.49) | Fitted to [@phua2018nfc] |
| Responder delay, scenario B | Lognormal, median 3 min, 80th percentile 7 min (σ = 1.01) | Assumption |
| Phone: pharmacy answers the call | 0.75 | Assumption |
| Phone: finding the number and dialling | 0.5 min per call | Assumption |
| Phone: unanswered call | 0.75 min | Assumption |
| Phone: answered call, including shelf check | Lognormal, median 2 min, σ = 0.5 | Assumption |

*Repetitions:* 20,000 tasks per stratum and scenario; for statistical power, 1,000 simulated pilots each of 50 and 100 paired tasks for every combination of scenario and *r*. Random seed 20261223.

**(b) SQ3 leakage simulation.** The design follows the ADEMP structure for simulation studies: aims, data-generating mechanism, estimands, methods and performance measures [@morris2019using].

- *Aim:* estimate how much of a target pharmacy's stock a competitor posing as a patient can infer, and how much the abuse controls reduce this.
- *Data-generating mechanism:* a catalogue of 200 products whose popularity π is drawn from a Beta(0.9, 1.1) distribution, clipped to [0.02, 0.98]. The target's stock changes daily as a two-state Markov chain: a held product runs out with probability 0.05 per day and a missing product is restocked with probability 0.05π/(1 − π), so that each product is held a share π of the time. Each request also reaches 29 competitor pharmacies (30 in total, P-24), each responding with probability 0.60 if it holds the product.
- *Adversary:* sends requests from the cell next to the target, so the target ranks first among equally good responses (the SRS sorts responses by lines covered, then by distance). It paces its requests one below the daily quota, so it never triggers a quota flag, and it probes the least recently probed products first. It keeps a probability that the target holds each product, starting at π. A visible response reveals the target's stock for the probed lines. If the target does not appear, the probability is updated by Bayes' rule:

  p′ = p(1 − rv) / [p(1 − rv) + (1 − p)(1 − rv·p<sub>o</sub>)],

  where *r* = 0.60, *v* is the probability that a positive target response is visible under the cap P-11 (estimated by a separate simulation), and p<sub>o</sub> is the probability that at least one other probed line is held (0 for a single line). Between days, each probability relaxes toward π at the rate of the stock process.
- *Strategies:* **S1**, single-product probing (one product per request, one account); **S2**, multi-line probing (P-05 products per request, one account); **S3**, Sybil multi-line probing (five accounts sharing the work).
- *Factors and repetitions:* 3 strategies × 3 control levels (off, default, strict; Table 3.3) × 6 query budgets *q* ∈ {25, 50, 100, 200, 400, 800} requests over a 28-day horizon × 200 runs = 10,800 runs. The same seed is used for a run under all three control levels (common random numbers).
- *Honest-patient cost:* 5,000 simulated patients over 28 days (10% chronic, 0.15 requests/day; 90% occasional, 0.03 requests/day; 1–6 personal medicines from a 500-product list; 1–3 medicines per request) are passed through the same quotas.

Cell sweeping, moving the request location around the target, is not simulated as a separate strategy. Its end state, a request location next to the target, is assumed in every strategy, and P-54 limits the number of cells an account can use.

**(c) Analytical checks.** *Location error:* the distance between a patient's true position and the centre of their H3 cell, and the share of pharmacies wrongly included or excluded at the 5 km radius, for resolutions 7, 8 and 9. Cells are modelled as regular hexagons with the published average H3 cell area [@h3restable]; 400,000 points per resolution. *Notification load:* broadcasts per pharmacy in the busiest hour, assuming requests spread over 14 active hours with the busiest hour at twice the average, compared with P-12; and Telegram calls per second, using the architecture document's bound of two calls (send and one edit) per notified pharmacy per request, compared with the 25 messages/s dispatcher budget.

### 3.2.3 Field Pilot Protocol

- **Participants.** At least 15 consenting community pharmacies in Sulaymaniyah, independent and chain, in more than one district, recruited after the formative survey. Patients are adult volunteers who consent in the application.
- **Duration.** Four weeks, after a one-day onboarding visit per pharmacy.
- **SQ1 paired search tasks.** At least 100 tasks, drawn from a medicine list stratified as common, moderate and scarce. Each task is searched once by phone and once through the platform by a researcher, on the same day, at least 2 h apart, in a randomised order. Pharmacists know that test requests occur but not which requests are tests. A search stops at the first confirmed availability or at 60 min.
- **SQ2.** All platform events are logged automatically: broadcasts, responses, reservations, collections and near-expiry listings.
- **SQ3.** The leakage experiment of Section 3.2.2(b) is rerun with the TypeScript evaluation tool against the deployed abuse-policy package.
- **Exit.** Pharmacies repeat key formative items and complete the SUS.
- **Ethics.** Approval is obtained from the university before the pilot. No patient identity, contact data or coordinates are sent to pharmacies or Telegram (SRS INV-20). Only consented, pseudonymised records reach the research store.

## 3.3 Data

### 3.3.1 Sources and Sample Sizes

**Table 3.5.** Data sources.

| Source | Status | Sample size | Unit and measures |
|---|---|---|---|
| D1. Simulated discovery tasks (SQ1) | Generated for this report | 20,000 tasks per stratum and scenario; 12,000 simulated pilots for power | Minutes (capped at 60); found or not |
| D2. Simulated probing runs (SQ3) | Generated for this report | 10,800 runs; 5,000 honest patients (5,936 requests) | Recall, precision, ΔL (proportions); requests |
| D3. Published parameters | Extracted from sources | Notification latency [@phua2018nfc]; H3 cell statistics [@h3restable]; Telegram limits [@telegrambotfaq] | Minutes; km²; messages per second |
| D4. Platform parameters | SRS v0.2.0, Appendix B | 59 named parameters | As defined in the SRS |
| D5. Formative surveys | Collection in progress | Target 10–15 pharmacies; patient sample open | Categorical answers; not reported here |
| D6. Pilot event logs | Planned | All requests over 4 weeks (expected 30–100 per day) | Timestamps (s), states |
| D7. Search diaries | Planned | ≥ 100 paired tasks | Minutes; calls made |
| D8. Exit survey and SUS | Planned | ≥ 15 pharmacies; volunteer patients | Categories; SUS score 0–100 |

### 3.3.2 Collection

Simulated data (D1, D2) are produced by the scripts in Table 3.2 with fixed seeds, and every run is saved as one row in a CSV file. Published parameters (D3) were taken from the cited pages and papers and checked a second time against the source. Survey answers (D5, D8) are collected by a surveyor during a visit, using Google Forms. Pilot data (D6, D7) come from the platform's research export and from the search diary.

### 3.3.3 Preprocessing and Cleaning Rules

The rules are fixed before data collection and applied by script. The number of records removed by each rule is reported.

1. **Units.** All durations are converted to minutes. Distances are in kilometres.
2. **Time cap.** In SQ1, a search with no confirmed availability within 60 min is set to 60 min and kept. Failed searches are never dropped.
3. **Censoring.** Response latencies of broadcasts still unanswered when the request closes are censored at the closing time.
4. **Test traffic and staff accounts.** Researchers' test requests are excluded except the planned SQ1 tasks. Requests from staff-linked patient accounts are excluded from SQ1 and SQ2 and summarised separately as possible probing.
5. **Incomplete pairs.** An SQ1 task whose two searches were not both carried out is excluded, with the reason recorded.
6. **Outliers.** No extreme values are removed; long durations are already bounded by the cap or censored.
7. **Pseudonymisation.** Pharmacy names are replaced by study codes before analysis and never reported. Only consented records reach the research store.
8. **Survey coding.** "Choose all that apply" items become one yes/no variable per option. "Not sure" and "Prefer not to say" are kept as categories. Questions skipped by design are "not applicable", not missing. Free-text "Other" answers are coded by the authors, keeping the original text.
9. **Survey decision rules.** These are fixed before the survey closes: if fewer than half of the pharmacies use Telegram for work, the staff-channel decision (D-02) is reopened; the hold duration P-04 is set no longer than the median answer to P30; the alert cap P-12 no higher than the median answer to P29; and the minimum shelf life P-14 at or above the median answer to P24.

### 3.3.4 Formative Survey Items and the Design Decisions They Inform

Each closed item of the pharmacy questionnaire is tied in advance to the claim or SRS item it informs (Table 3.6), so that the survey tests the study's premises rather than being read after the fact.

**Table 3.6.** Pharmacy questionnaire items (P1–P36) and what each informs.

| Items | Topic | Informs |
|---|---|---|
| P8 | How often stock records are updated | Low-integration premise (Section 1.2, gap 2) |
| P11–P14 | Handling and volume of "do you have it?" enquiries | Phone-search baseline for SQ1; responsiveness assumption |
| P15–P17 | Pharmacist messaging groups; contacting other pharmacies | Existing informal alternative; wanted posts |
| P18, P30 | Whether and for how long medicines are held | Hold duration P-04 |
| P19, P20 | Customers who fail to collect a held medicine | No-show threshold P-10a |
| P21–P24 | Expired-stock value; near-expiry handling; shortest acceptable shelf life | Redistribution motivation; minimum shelf life P-14 |
| P25 | Belief that trade between pharmacies is allowed | Regulatory assumption (belief only, not evidence of the law) |
| P26, P27 | Devices at work; messaging apps used for work | Staff channel decision D-02 (Telegram) |
| P28, P29 | Willingness to use; requests per hour they could answer | Adoption; alert cap P-12 |
| P31, P32 | Willingness to disclose stock; concern about competitors | Core premise that pharmacies will not publish stock; motivation for SQ3 |
| P33, P34 | Telling patients the price; anonymity until agreement | Price display default; anonymous redistribution |

The low-integration premise is reported as *supported* if most pharmacies would not let an app show their stock (P31) and most are concerned about competitors (P32), *partly supported* if only one holds, and *not supported* otherwise; Chapter 1 is then revised to match.

## 3.4 Analysis

### 3.4.1 Evaluation Metrics

Table 3.7 links each research question to its metric and the exact calculation.

**Table 3.7.** Evaluation metrics and calculations by research question.

| Question | Metric | Calculation |
|---|---|---|
| SQ1 | Time to first confirmed availability (min) | min(time of first "available", "partial" or "alternative" answer, 60); median and IQR |
| SQ1 | Fill rate (%) | Tasks with a confirmed availability within 60 min ÷ all tasks |
| SQ1 | Paired time saving (min) | Hodges–Lehmann estimate: median of all Walsh averages (d<sub>i</sub> + d<sub>j</sub>)/2 of the paired differences d = phone − platform |
| SQ1 | Phone effort (calls) | Calls placed before success or before the cap |
| SQ2 | Response rate (%) | Broadcasts answered before the request closed ÷ broadcasts delivered (SRS BR-04) |
| SQ2 | Response time (min) | First answer − broadcast sent; Kaplan–Meier median |
| SQ2 | Honour rate (%) | Collected ÷ (collected + broken) reservations (SRS BR-03) |
| SQ2 | Notification load (broadcasts per pharmacy per hour) | Busiest-hour requests × pharmacies notified per request ÷ pharmacies in the network |
| SQ3 | Recall, precision, F1 | Recall = correctly inferred held products ÷ products actually held on day 28; an estimate ≥ 0.5 counts as "held" |
| SQ3 | Excess leakage ΔL (percentage points) | Recall of the adversary − recall of a prior-only adversary who guesses "held" when π ≥ 0.5 |
| SQ3 | Scarce-product leakage | Recall on products with π < 0.2 (prior-only recall there is 0) |
| SQ3 | AUC lift | ROC AUC of the adversary's probabilities − ROC AUC of π |
| SQ3 | Reduction from controls (%) | (ΔL<sub>off</sub> − ΔL<sub>on</sub>) ÷ ΔL<sub>off</sub> at q = 100 |
| SQ3 | Honest-patient cost | Share of honest requests rejected by the quotas; mean positive responses hidden by P-11 |
| Design check: location privacy | Distance error (km) | Distance from the true position to the H3 cell centre; mean and 95th percentile |

The prior-only baseline is needed because common products are stocked almost everywhere, so a naive adversary scores well without learning anything. The Pharmatrack study shows how an accuracy figure can equal a majority-class baseline [@devi2025pharmatrack]. ΔL counts only what the platform reveals.

### 3.4.2 Statistical Methods

**Conventions.** Tests are two-sided at α = 0.05. Each estimate is reported with a 95% confidence interval (CI); a p-value alone is not treated as a finding. Durations are summarised by median and interquartile range (IQR) because they are skewed and include failed searches. Proportions use Wilson intervals [@wilson1927probable]. Where no closed-form interval exists, a percentile bootstrap is used [@efron1993bootstrap]. Secondary tests are Holm-adjusted [@holm1979simple].

**SQ1 (pilot).** The primary test is the Wilcoxon signed-rank test on paired capped times [@wilcoxon1945individual], with zero differences handled by Pratt's method. Effect sizes are the Hodges–Lehmann estimate with its CI [@hodges1963estimates] and the matched-pairs rank-biserial correlation [@kerby2014simple]. Fill rates are compared with McNemar's test [@mcnemar1947note] and Newcombe's interval for paired proportions [@newcombe1998improved]. Kaplan–Meier curves give a descriptive view [@kaplan1958nonparametric]. A paired t-test is not used: the times are skewed and capped. *Pre-pilot:* the same Wilcoxon test is applied to each of the 12,000 simulated pilots, and power is the share with p < 0.05. With 100 pairs, the smallest standardised effect detectable with 80% power is about d<sub>z</sub> ≈ 0.29 [@cohen1988statistical].

**SQ2 (pilot).** Proportions with Wilson CIs, overall and per week. The weekly trend in response rate is estimated with a logistic model fitted by generalised estimating equations, clustered by pharmacy [@liang1986longitudinal], with the Mancl–DeRouen small-sample correction because there are only about 15 clusters [@mancl2001covariance]. A Friedman test on each pharmacy's weekly rate is a simple check [@friedman1937use]. The 60% response-rate target is reported as met if the lower CI bound is at or above 60%, not met if the upper bound is below 60%, and inconclusive otherwise.

**SQ3 (pre-pilot and pilot).** Cell means of ΔL are reported against *q* with 95% CI bands (± 1.96 standard errors over the 200 runs). The reduction from controls at *q* = 100 has a paired bootstrap CI (5,000 resamples of runs). At *q* = 100, a two-way ANOVA of ΔL on strategy and control level, with run as a block nested in strategy because of the common random numbers, gives partial η² for each factor. With 200 runs per cell even trivial differences are significant, so results are judged by effect size and CI rather than p-values. The planned field rerun uses heteroscedasticity-consistent (HC3) standard errors.

**Surveys.** Results are reported as "*k* of *n* pharmacies" with Wilson CIs, because 10–15 pharmacies chosen by convenience describe only the pharmacies visited. For example, 8 of 12 has a CI of 39–86%. No significance tests are run on the pharmacy survey. Open answers are analysed thematically [@braun2006using].

### 3.4.3 Answering the Main Question

The MRQ is answered by combining the results. For each objective, Chapter 4 (and, after the pilot, the final report) states whether it is met against its criterion: O1 by the SQ1 test and effect size; O2 by the SQ2 estimates against the 60% target; O3 by ΔL and the reduction from the controls. The trade-off is then stated as discovery benefit against leakage for each control level.

### 3.4.4 Analytical Tools and Reproducibility

All numbers in Chapter 4 come from the scripts in Table 3.2; no value is typed in by hand. Each script fixes its random seeds and writes its output to `analysis/output/`. Running the scripts again on the same machine reproduces every table and figure. The pilot analysis plan in this chapter is committed to the repository before the pilot starts, and any later change is reported as a deviation.

### 3.4.5 Use of AI Tools and Verification of Outputs

**AI models used for analysis.** None. No machine-learning or other AI model was used to generate, analyse or interpret any result in this report. The adversary in the SQ3 simulation is a transparent Bayesian update whose formula is given in Section 3.2.2, not a trained model. All other results come from closed-form formulas, standard statistical tests and Monte Carlo simulation.

**How the computational outputs were verified.** Because the results rest on code, the code's outputs were checked against values worked out independently (script `verify.py`). All 16 individual checks passed; they fall into the seven groups below:

1. **Model inputs.** The fitted latency distribution reproduces its inputs exactly (median 10 min, 80th percentile 35 min).
2. **Hand-worked example.** The Bayesian update gives 2/7 ≈ 0.286 for one unanswered probe with prior 0.5 and *r* = 0.6, as calculated by hand.
3. **Analytical baseline.** The simulated prior-only recall (0.7035) matches the value obtained by numerical integration over the popularity distribution (0.7035).
4. **Full-disclosure validity check.** With controls off and enough multi-line queries (*q* ≥ 400), the adversary recovers the stock with recall and precision of at least 0.9999. The small gap from 1 comes from stock that changes on the last day.
5. **Geometry.** The simulated mean location error divided by the hexagon edge (0.608) matches the exact integral for a regular hexagon (0.608), and the model edge lengths are within 0.5% of the published H3 averages.
6. **Precision of the simulation.** The largest Monte Carlo standard error of a ΔL cell mean is 0.0043, below the 0.005 target.
7. **Formulas from the design documents.** The Telegram call rate reproduces the architecture document's worked figure (60 calls/s at 60 requests per minute).

If a machine-learning component is added later, for example demand prediction, it will be reported with macro-averaged metrics against a majority-class baseline, as the Pharmatrack case shows is necessary [@devi2025pharmatrack].
