# Chapter 4: Results and Discussion

**Nature of the evidence.** The field pilot has not yet run, so this chapter contains no measured data from the platform and no survey results. Every result below is a **pre-pilot estimate**: either a Monte Carlo simulation under the assumptions in Tables 3.4 and 3.3, or an analytical calculation from published parameters. The results show what the design can be expected to achieve, which settings matter most, and what the pilot must measure. They are not observations of real users. Each table and figure states its basis.

## 4.1 SQ1: Discovery Time and Fill Rate (Estimated)

Table 4.1 gives the estimated time to first confirmed availability and the fill rate for phone search and for the platform, at the SRS target response rate of 60%.

**Table 4.1.** Estimated time to first confirmed availability (min, capped at 60) and fill rate, by medicine scarcity, at a 60% response rate (Monte Carlo, 20,000 tasks per cell, 15 pharmacies).

| Scarcity (popularity) | Phone search: median (IQR) | Phone: fill rate | Phone: mean calls | Platform A: median (IQR) | Platform A: fill rate | Platform B: median (IQR) | Platform B: fill rate |
|---|---|---|---|---|---|---|---|
| Common (0.70) | 3.6 (2.4–5.7) | 100.0% | 1.9 | 1.6 (0.8–3.0) | 99.9% | 0.9 (0.5–1.3) | 100.0% |
| Moderate (0.35) | 6.7 (3.5–11.9) | 99.0% | 3.7 | 3.1 (1.4–7.2) | 95.6% | 1.3 (0.8–2.5) | 97.0% |
| Scarce (0.10) | 21.9 (9.8–60.0) | 69.9% | 9.1 | 26.8 (5.0–60.0) | 56.4% | 6.0 (1.9–60.0) | 60.3% |
| All (equal mix) | 6.9 (3.3–16.9) | 89.2% | — | 3.3 (1.3–12.8) | 83.8% | 1.4 (0.8–3.6) | 85.9% |

*Scenario A: responder delay fitted to the hospital notification study (median 10 min); scenario B: one-tap answers (median 3 min). An upper quartile of 60.0 means more than a quarter of searches failed within the cap.*

Across the equal mix of medicines, the estimated median time falls from 6.9 min by phone to 3.3 min on the platform in scenario A, and to 1.4 min in scenario B. The platform is faster for common and moderately scarce medicines in both scenarios. For scarce medicines the picture is different. In scenario A the platform's median (26.8 min) is slower than phone search (21.9 min), and its fill rate is lower (56.4% against 69.9%). The reason is visible in the model: a persistent caller eventually reaches all 15 pharmacies within the hour (9.1 calls on average), while on the platform 40% of the pharmacies that hold the medicine never answer. The platform's advantage for scarce medicines is therefore effort, not reach: it needs no calls at all. The phone fill rate is also optimistic, because it assumes the searcher keeps calling for a full hour.

![Estimated cumulative share of search tasks with a confirmed availability](figures/fig4_1_discovery_cdf.png)

**Figure 4.1.** Estimated share of search tasks with a confirmed availability against time since the search began, for phone search and for the platform under two latency scenarios (equal mix of common, moderate and scarce medicines; response rate 60%; Monte Carlo). End labels give the fill rate at 60 min.

Figure 4.1 shows the shape behind Table 4.1. Both platform curves rise steeply in the first ten minutes, because all pharmacies are asked at once. The phone curve rises more slowly but keeps rising and overtakes scenario A at about 20 min and scenario B at about 30 min, as the caller works through the remaining pharmacies. For a patient who needs an answer quickly, the platform is better; for one prepared to call for an hour, phone search finds slightly more.

Table 4.2 shows how strongly these results depend on the pharmacy response rate, which SQ2 will measure, and whether the planned pilot is large enough to detect the difference.

**Table 4.2.** Sensitivity of the SQ1 estimates to the pharmacy response rate, and simulated power of the planned Wilcoxon signed-rank test with 100 paired tasks (1,000 simulated pilots per row).

| Latency scenario | Response rate | Platform median (min) | Platform fill rate | Phone median (min) | Phone fill rate | Hodges–Lehmann saving, phone − platform (min) | Power, 100 pairs |
|---|---|---|---|---|---|---|---|
| A | 30% | 8.9 | 68.3% | 6.9 | 89.3% | −5.1 | 72.4% |
| A | 60% | 3.3 | 83.6% | 6.8 | 89.3% | 1.8 | 77.4% |
| A | 90% | 2.2 | 90.1% | 6.8 | 89.4% | 3.7 | 100.0% |
| B | 30% | 2.8 | 71.2% | 6.8 | 89.3% | 1.1 | 31.7% |
| B | 60% | 1.4 | 86.4% | 6.7 | 89.5% | 4.1 | 100.0% |
| B | 90% | 1.1 | 91.9% | 6.9 | 89.6% | 5.4 | 100.0% |

*A negative saving means the platform is slower. Power is the share of simulated pilots with p < 0.05, in either direction. These rows come from simulation runs separate from Table 4.1 (6,666 tasks per stratum), so the 60% rows differ from Table 4.1 by up to 0.5 percentage points and 0.2 min; this is Monte Carlo noise.*

The response rate is the decisive parameter. At 30% in scenario A the platform is slower than phone search by an estimated 5.1 min. A finer sweep (script `breakeven.py`) puts the break-even point, where the platform's median time equals phone search's, at a response rate of about 35% in scenario A; in scenario B the platform is faster even at 20%. The platform matches phone search's fill rate only at high response rates: about 75% in scenario B and about 90% in scenario A. With 100 pairs, the planned test has 77% power in the central case (scenario A, 60%), just below the conventional 80%. A pilot with more than 100 pairs, or faster responders than in scenario A, would be needed to be confident of detecting the saving.

## 4.2 SQ3: Inventory Leakage under Probing (Simulated)

Figure 4.2 shows excess leakage ΔL, the share of the target's held stock the adversary identifies beyond a guess from popularity alone, as the adversary's query budget grows.

![Excess leakage against query budget](figures/fig4_2_leakage_vs_queries.png)

**Figure 4.2.** Simulated excess leakage ΔL (recall of the target's stock minus recall of a prior-only guess) against the number of probing requests, for three strategies and three control levels (200 runs per point; bands are 95% CIs; horizontal axis on a log scale).

With controls off, multi-line and Sybil probing reach a ΔL of about 0.30 by 100–200 requests. That is the maximum possible: a prior-only guess already finds 70% of held stock, and the adversary finds the rest, so the platform reveals almost the whole stock list, as a public directory would. Single-product probing is slower but reaches 0.27 at 800 requests. With the default controls, the single-account strategies flatten at about 0.02 (S1) and 0.045 (S2), because the daily quota (P-06) and the distinct-product limit (P-53) cap how many products an account can probe in a month. The Sybil strategy is held back less: its ΔL keeps rising to about 0.20 at 400–800 requests, because each extra account brings its own quota.

**Table 4.3.** Simulated leakage at a budget of 100 requests, by strategy and control level (means of 200 runs).

| Strategy | Controls | Requests achieved | Recall | Precision | ΔL (pp) | Scarce-product recall | AUC lift |
|---|---|---|---|---|---|---|---|
| S1 single-product | Off | 100 | 0.738 | 0.811 | 3.7 | 0.302 | 0.062 |
| S1 single-product | Default | 100 | 0.722 | 0.737 | 2.1 | 0.089 | 0.014 |
| S1 single-product | Strict | 28 | 0.708 | 0.732 | 0.6 | 0.021 | 0.004 |
| S2 multi-line | Off | 100 | 0.956 | 0.972 | 25.6 | 0.879 | 0.164 |
| S2 multi-line | Default | 100 | 0.745 | 0.742 | 4.5 | 0.124 | 0.021 |
| S2 multi-line | Strict | 28 | 0.717 | 0.735 | 1.6 | 0.066 | 0.007 |
| S3 Sybil (5 accounts) | Off | 100 | 0.957 | 0.972 | 25.5 | 0.888 | 0.167 |
| S3 Sybil (5 accounts) | Default | 100 | 0.800 | 0.783 | 9.8 | 0.355 | 0.068 |
| S3 Sybil (5 accounts) | Strict | 100 | 0.778 | 0.740 | 7.6 | 0.303 | 0.032 |

*pp = percentage points. Prior-only recall is 0.70 overall and 0 for scarce products (popularity below 0.2). Under strict controls a single account can send only 28 requests in 28 days.*

Table 4.3 gives the detail at 100 requests, the budget named in objective O3. The scarce-product column matters most commercially, because knowing who holds a scarce medicine is what a competitor wants. Without controls, multi-line probing identifies 88% of the scarce products the target holds. The default controls reduce this to 12% for a single account but only to 36% for five accounts. Precision stays at 0.74–0.78 under the controls, close to the prior, which confirms that the adversary learns little beyond popularity.

**Table 4.4.** Reduction in excess leakage from the controls at 100 requests, and the cost to honest patients (bootstrap 95% CIs over paired runs; 5,000 simulated patients over 28 days).

| Strategy | Reduction, default controls | Reduction, strict controls |
|---|---|---|
| S1 single-product | 44% (32–54%) | 83% (77–88%) |
| S2 multi-line | 82% (81–84%) | 94% (93–94%) |
| S3 Sybil (5 accounts) | 62% (60–63%) | 70% (68–72%) |
| **Cost to honest patients** | | |
| Honest requests rejected by quotas (of 5,936) | 0 (0.0%) | 7 (0.12%) |
| Positive responses hidden per request, median-popularity medicine | 3.2 | 5.1 |

The default controls lower leakage for every strategy, with every confidence interval clear of zero, and reject none of the 5,936 honest requests. The test in step 4 of the method (Figure 3.1) is therefore passed, and the defaults are kept. The cost of the controls falls elsewhere: the visible-response cap P-11 hides an average of 3.2 additional "yes" answers from an honest patient searching for a medicine of median popularity. The patient still sees the five best responses, so the search succeeds, but has less choice. The strict level gains little against Sybil probing (70% against 62%) while hiding more responses and beginning to reject honest requests.

A two-way ANOVA at 100 requests, with run as a block, confirms that both factors matter: partial η² is 0.88 for the control level, 0.82 for the strategy and 0.74 for their interaction (all p < 0.001). The interaction reflects that controls help most against multi-line probing and least against Sybil probing. Cell variances differ (Levene's test, p < 0.001; standard deviations 0.014–0.053), but with F statistics above 800 this does not affect the conclusion.

## 4.3 Location Privacy and Notification Load (Analytical)

The platform snaps the patient's location to an H3 cell on the device, so the server never sees exact coordinates. Table 4.5 and Figure 4.3 give the price of this in distance error.

**Table 4.5.** Location error from H3 snapping and its effect on who receives a request at the 5 km radius (idealised hexagons with the published average H3 cell area; 400,000 points per resolution).

| H3 resolution | Average cell area (km²) | Mean error (km) | 95th-percentile error (km) | Maximum error (km) | In-range pharmacies wrongly excluded | Pharmacies misclassified per request |
|---|---|---|---|---|---|---|
| 7 | 5.16 | 0.86 | 1.26 | 1.41 | 10.9% | 3.3 |
| **8 (default)** | **0.74** | **0.32** | **0.48** | **0.53** | **4.1%** | **1.2** |
| 9 | 0.11 | 0.12 | 0.18 | 0.20 | 1.6% | 0.5 |

*Misclassified = wrongly excluded plus wrongly included, at the pilot density of 15 pharmacies within 5 km.*

![Location error by H3 resolution](figures/fig4_3_location_error.png)

**Figure 4.3.** Mean and 95th-percentile distance between a patient's true location and the centre of their H3 cell, by resolution (analytical model).

At the default resolution 8, the server's view of the patient is on average 0.32 km off and never more than 0.53 km. About 4% of in-range pharmacies are left out of a request and a similar number just outside the radius are included, about one pharmacy per request in total. Resolution 7 would hide the patient in a cell seven times larger but triple the error and misclassify about three pharmacies per request. Resolution 9 is more accurate but narrows the patient's location to a cell of about 0.1 km², only a few city blocks. Resolution 8 is a reasonable middle point.

Table 4.6 and Figure 4.4 test whether pharmacists would be flooded with requests and whether the Telegram channel has the capacity.

**Table 4.6.** Estimated notification load per pharmacy and Telegram call rate (requests spread over 14 active hours; busiest hour at twice the average).

| Scenario | Requests per day | Pharmacies in network / notified per request | Broadcasts per pharmacy, busiest hour | Above P-12 (20 per hour)? | Telegram calls per second | Share of 25/s budget |
|---|---|---|---|---|---|---|
| Pilot (planned) | 30 | 15 / 15 | 4.3 | No | 0.04 | 0.1% |
| Pilot, busy day | 100 | 15 / 15 | 14.3 | No | 0.12 | 0.5% |
| Design average | 1,000 | 100 / 30 | 42.9 | Yes, digest used | 2.4 | 9.5% |
| Design average, 3 chats per pharmacy | 1,000 | 100 / 30 | 42.9 | Yes, digest used | 7.1 | 28.6% |
| Design burst, 60 requests in one minute | — | 100 / 30 | — | — | 60.0 | 240% |

*Calls per request ≤ 2 × pharmacies notified × chats per pharmacy (send and one edit; SAD §15.4.2). "3 chats" means two personal chats (P-59) and one group.*

![Notification load per pharmacy](figures/fig4_4_load_per_pharmacy.png)

**Figure 4.4.** Estimated broadcasts per pharmacy in the busiest hour against daily request volume in the city, for the pilot network and the design network, with the digest threshold P-12.

At pilot volumes each pharmacy receives about four requests in its busiest hour, well under the digest threshold of 20. The threshold is crossed at about 140 requests a day in the pilot network, where every pharmacy is notified, and at about 470 a day in the 100-pharmacy design network, where each request reaches 30. At the design volume of 1,000 requests a day, pharmacies would receive about 43 requests an hour at peak and the digest would be in constant use. This is an open risk for SQ2: response rates measured at pilot volume may not hold at design volume. The Telegram budget is ample on average (under 30%). A burst of 60 requests in one minute would exceed the 25 messages/s dispatcher budget 2.4 times. The dispatcher queue would absorb it, delaying the last notifications by about one and a half minutes, and the digest would cut the number of messages once each pharmacy passes 20 alerts in the hour.

## 4.4 Comparison with Previous Studies and Baselines

Table 4.7 places the pre-pilot results beside the baselines and the reviewed studies.

**Table 4.7.** Comparison of this study's pre-pilot estimates with baselines and previous work.

| Study or baseline | Approach | Time to find or respond | Stock exposure or privacy cost | Evidence type |
|---|---|---|---|---|
| Phone search (SQ1 baseline) | Call pharmacies one by one | Median 6.9 min; 89% found within 60 min; up to 9 calls for scarce items (estimate) | Each called pharmacy reveals one answer to one caller | Model (this study) |
| Centralised directory, e.g. MedMaps [@hamid2017medmaps], ApoApp [@apoapp] | Pharmacies publish stock | Not measured in the cited sources | Whole stock list visible: ΔL ≈ 30 pp at zero queries | Analytical (this study) |
| Blockchain DApp [@abisha2023blockchain] | Stock, quantity and price on a shared ledger | Not measured | Full stock and prices visible to all participants | Prototype |
| PharmZap [@pharmzap] | Broadcast question to nearby pharmacies | No published data | No published leakage controls | Deployed app |
| NFC discharge notification [@phua2018nfc] | Automated push replaces manual relay | Median 30 → 10 min; 80th percentile 55 → 35 min | — | Field pilot, historical control |
| CANOE [@zhang2023canoe] | Noisy distances, geo-indistinguishability | — | Travel distance 1.3–1.8 × non-private | Real datasets |
| **This study (Dawa)** | Reverse broadcast with abuse controls and H3 snapping | Median 3.3 min (scenario A) or 1.4 min (B); 84–86% found within 60 min (estimate) | ΔL 2.1–9.8 pp at 100 probes with default controls (25.6 pp without); location error 0.32 km mean | Simulation and analysis |

**Against the baselines.** Against phone search, the platform is estimated to halve the median time to an answer at the target response rate, at the cost of a slightly lower fill rate for scarce medicines. Against a centralised directory, which reveals the whole stock list (ΔL ≈ 30 percentage points) to anyone, the platform with default controls reveals 2–5 points to a single probing account after 100 requests, and about 10 points to a five-account Sybil. Without controls, however, a reverse-broadcast design leaks almost as much as a directory within 100 requests. This is the central lesson of SQ3: broadcasting does not protect stock by itself; the controls do.

**Against earlier studies.** The hospital notification pilot reported a threefold reduction in median response time when a manual relay was automated [@phua2018nfc]. The estimate here is a twofold reduction in scenario A, which uses that study's own latency distribution; the smaller gain is expected, because phone search is already faster than an unattended paper basket. CANOE's protection costs 30–80% extra travel distance [@zhang2023canoe]. H3 snapping costs much less (on average 0.32 km, at most about 11% of a 5 km radius) but gives a weaker guarantee: it hides the patient within a cell rather than providing a formal ε-indistinguishability bound. No previous study measured inventory leakage, so the ΔL figures have no published comparison. The locator studies [@hamid2017medmaps; @abisha2023blockchain] and PharmZap report no search times, so this study's estimates also fill a measurement gap, pending field confirmation.

## 4.5 Limitations and Uncertainty

1. **No field data.** All results are model estimates. They depend on the assumptions in Tables 3.3 and 3.4 and will be replaced by measurements from the pilot.
2. **Borrowed latency.** Scenario A uses response times from a hospital ward in Singapore [@phua2018nfc], a different task, staff group and country. Scenario B is an assumption. The true responder delay in Sulaymaniyah is unknown.
3. **Assumed phone-search parameters.** Call duration, answer probability and the searcher's persistence are the authors' assumptions. Real searchers may give up before 60 min, which would lower the phone fill rate and favour the platform.
4. **Independence.** The model treats pharmacies' stock and responses as independent. In a real shortage, stock-outs are correlated across pharmacies, which would lower both methods' fill rates for scarce medicines.
5. **Adversary model.** The simulated adversary follows a fixed, reasonable policy. It does not exploit timing (querying when few pharmacies are open), does not combine probing with outside information, and is assumed to have already placed itself next to the target. Cell sweeping is not simulated separately. Real leakage could be higher.
6. **Simplified stock process.** Product popularity comes from an assumed Beta distribution, and stock changes as a stationary daily process. Real pharmacy stock has seasonality and supply shocks.
7. **Prototype code.** The leakage simulation is a Python prototype of the rules in SRS Appendix B, not the deployed abuse-policy package. The planned rerun with the deployed code (ADR-0017) will remove this gap.
8. **Operator leakage not measured.** The platform operator sees every response. This is limited by policy (retention, access rules), not by mechanism, and is not quantified here (SRS TBD-13).
9. **Idealised geometry.** Real H3 cells vary in area around the published average, and real pharmacies cluster along main streets rather than spreading uniformly.
10. **One city.** Results for Sulaymaniyah may not transfer to other Iraqi cities, especially less connected or rural areas.

Simulation uncertainty itself is small: the largest Monte Carlo standard error of a leakage cell mean is 0.004, and SQ1 cells use 20,000 tasks. The dominant uncertainty is in the assumptions, which is why Table 4.2 reports the sensitivity to the response rate rather than a single figure.

## 4.6 Answers to the Research Questions

Table 4.8 states the answer each question has on the present evidence and what remains for the pilot.

**Table 4.8.** Answers to the research questions from the pre-pilot evidence.

| Question | Answer from the pre-pilot evidence | Evidence (table or figure) | Status and what the pilot must confirm |
|---|---|---|---|
| SQ1: Discovery time and fill rate | At a 60% response rate the platform is estimated to halve the median time to an answer (6.9 → 3.3 min, or 1.4 min with one-tap answers) and remove the need for calls. Phone search finds slightly more scarce medicines if the searcher keeps calling. The platform's median time beats phone search's once the response rate exceeds about 35% | Table 4.1, Table 4.2, Figure 4.1 | Provisional. The pilot must measure the real response delay and fill rate in ≥ 100 paired tasks; more than 100 pairs is advisable for 80% power |
| SQ2: Participation reliability | Not yet answerable: response rate, honour rate and near-expiry use can only be measured in the field. The analysis fixes what is required: a response rate of at least about 35% for a time benefit, and about 75–90% to match phone search's fill rate. At pilot volume, pharmacies receive about four requests in the busiest hour, well under the alert limit | Table 4.2, Table 4.6, Figure 4.4 | Open. Measured in the four-week pilot against the 60% target |
| SQ3: Inventory leakage | Without controls, multi-line probing reveals almost the whole stock list within 100 requests (ΔL 25.6 pp), as a directory would. The default controls cut excess leakage by 44–82% for single accounts and 62% for a five-account Sybil, with no honest requests rejected. Sybil probing remains the main residual risk (ΔL 9.8 pp at 100 requests, about 20 pp at 400) | Figure 4.2, Tables 4.3 and 4.4 | Answered for the model. The rerun against the deployed code must confirm it, and stronger Sybil defences should be evaluated |
| MRQ: Overall | On the present evidence, a reverse-broadcast platform can plausibly make medicines faster to find without pharmacies publishing their stock, provided pharmacists answer at least about a third of requests and the abuse controls are enabled. The privacy of the design comes from the controls, not from broadcasting alone, and location snapping costs about 0.3 km of accuracy | All of the above | Partially answered. O3 is met in simulation; O1 and O2 await the pilot |

**Implications for the design.** Three changes follow from these results. First, because the response rate decides whether the platform helps at all (Table 4.2), the pilot should track it daily and treat a rate below about 35% as a reason to intervene (reminders, onboarding visits). Second, because Sybil probing is the main residual leak, controls that work across accounts deserve evaluation, for example applying the cell limit P-54 across accounts that use the same device or phone number, and lowering the visible cap P-11 for accounts with probing-like patterns. Third, the default H3 resolution 8 and the default control values should be kept for the pilot: tightening the controls further gives little extra protection against the strongest strategy and begins to cost honest patients.
