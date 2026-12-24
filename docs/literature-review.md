# Literature Review, Synthesis & Problem Definition

**Working title:** A Privacy-Preserving Reverse-Broadcast Architecture for Locating Scarce Pharmaceuticals and Redistributing Near-Expiry Inventory in Independent Pharmacy Networks

| | |
|---|---|
| **Programme** | B.Sc. Computer Engineering — graduation research |
| **Authors** | Ahmed Emad Tariq · Lawand Bestoon Taha |
| **Supervisor** | Dr. Bestoon Hussien |
| **Document status** | v3.1 draft — v3 aligned with the SRS, SAD and Chapter 1 (pilot city, Telegram stance, baselines, RQ→SQ mapping) |
| **Last updated** | 2026-12-23 |

> **Course task mapping.** §3 = Task 2 (comparison matrix) · §4 = Task 3 (synthesis) · §5 = Task 4 (gap) · §6 = Task 5 (problem definition A–E) · §7 = Task 6 (problem statement & assumptions).
>
> Markers used in this document: `[evidence needed]` = a claim we must support with a citation or our own data before submission. `[to read]` = a source found but not yet reviewed in full.

---

## Contents

1. [Scope and method](#1-scope-and-method)
2. [Definitions and threat model](#2-definitions-and-threat-model)
3. [Comparison of the ten core studies](#3-comparison-of-the-ten-core-studies)
4. [Synthesis](#4-synthesis)
5. [Research gap](#5-research-gap)
6. [Structured problem definition (A–E)](#6-structured-problem-definition-ae)
7. [Problem statement, research questions and assumptions](#7-problem-statement-research-questions-and-assumptions)
8. [Related systems and sources to read](#8-related-systems-and-sources-to-read)
9. [References](#9-references)

---

## 1. Scope and method

**Question guiding the review.** What do existing systems and studies tell us about (a) helping patients find a scarce medicine across several independent pharmacies, (b) moving near-expiry stock between pharmacies, and (c) doing either without making pharmacies disclose their inventory, while still keeping latency and response rates acceptable?

**Selection.** Ten peer-reviewed studies from IEEE Xplore (including one IEEE/IFIP co-published paper), selected to cover four themes:

| Theme | Studies |
|---|---|
| T1. Medicine discovery / pharmacy locators | [1], [2] |
| T2. Inventory, shortage and expiry management | [3], [4], [5], [6] |
| T3. Privacy-preserving spatial and group communication | [7], [8] |
| T4. Automated notification in healthcare and IoT workflows | [9], [10] |

**Verification.** Every number and limitation in §3 was checked against the full text, including figures and tables. Page and section locators point to the published version.

**Limitation of this review.** The IEEE-only, ten-paper constraint comes from the course. It excludes deployed systems and non-IEEE literature that bear directly on our novelty claim. These are listed in §8 and must be reviewed before the paper is written.

---

## 2. Definitions and threat model

**Reverse broadcast.** A *consumer-initiated, provider-answered* availability query. The patient states a need, the system forwards it to nearby pharmacies, and only pharmacies that hold the item reply. Nothing is indexed in advance. A conventional directory works the other way: pharmacies publish stock in advance and the patient searches it. Related ideas include request-for-quotation (RFQ) markets and query flooding in peer-to-peer search.

**Near-expiry inventory.** Stock whose remaining shelf life is below a threshold (to be fixed with partner pharmacists, e.g., ≤ 6 months) at which the holder is unlikely to sell it before expiry.

**Inventory exposure.** The amount of information about a pharmacy's stock (presence, quantity, price, turnover) that any other party can learn from the system, directly or by repeated querying.

**Parties and assets.** "Privacy-preserving" is meaningful only relative to these:

| Asset | Owner | Parties that could learn it |
|---|---|---|
| Presence, quantity and price of drug X | Pharmacy | Router operator; patients (from a "yes"); competitors posing as patients (probing) |
| The need for drug X, which is health information | Patient | Every pharmacy in the broadcast area; router; messaging provider |
| Patient location | Patient | Router; pharmacies, if exact coordinates are forwarded |
| Identity of a pharmacy offloading near-expiry stock | Pharmacy | Router; buyer (unavoidable at physical handover) |

**Adversaries considered** (scope fixed in A5 and A6, §7.3):
- an *honest-but-curious router or messaging provider*, which follows the protocol but records everything;
- a *probing competitor*, which issues fake queries to map rivals' stock;
- a *fake reserver*, which places holds it never collects.

The honest-but-curious router sees every pharmacy's replies, so over time it could assemble a partial stock map: an implicit directory. The SRS limits how long that history stays linked to each pharmacy (SRS TBD-13). The quantitative leakage study (RQ4) models the probing competitor.

---

## 3. Comparison of the ten core studies

### 3.1 Summary table

Evidence strength: ● strong · ◐ moderate · ○ weak. Relevance is to our problem.

| Ref | Setting | Architecture / method | Inventory exposure | Evaluation | Evidence | Relevance |
|---|---|---|---|---|---|---|
| [1] MedMaps | Outpatient, Malaysia | Android app + central Firebase DB; pharmacist enters stock by hand | Full (central) | 20-user timing test | ○ | High: baseline directory |
| [2] Blockchain DApp | Outpatient, India | Ethereum smart contracts on local Ganache | Full (shared ledger) | Prototype screenshots | ○ | High: maximal-exposure baseline |
| [3] Pharmatrack | Retail pharmacy | ANN + 5 classical ML models, weather → drug category | n/a | 80/20 split, n = 422 test | ○ (fails majority baseline) | Low–medium |
| [4] Flexit | Hospital robotic cabinets | Hierarchical location encoding + self-adaptive GA (CVRP) | n/a (single site) | Simulated ops + 10 CVRP benchmarks | ◐ | Low |
| [5] GA-PSO | Hospital supplies | Hybrid GA-PSO with penalty constraints | n/a (single site) | 30-run simulation + one unspecified deployment | ○ (inconsistent) | Medium |
| [6] ED DSS | Hospital emergency dept., Tunisia | VED classes + (s,Q)/hybrid policies; JavaFX/MySQL DSS | n/a (single site) | Computed parameters, no outcome | ○ | Medium |
| [7] CANOE | Spatial crowdsourcing | Geo-indistinguishable noisy distances to grouped task centres | n/a (protects location) | Proofs + 2 real datasets | ● | High: location-privacy and utility model |
| [8] SKUA | IoT / cyber-physical pub/sub | Broker-blind E2EE pub/sub with aggregated key updates | n/a (protects payload) | Simulation, 40 pubs/40 subs | ◐ | High: design pattern |
| [9] NFC discharge | Hospital ward, Singapore | NFC trigger → server → FCM / Telegram push | n/a | Pilot, historical control | ○–◐ | Medium: only real response-time data |
| [10] IoT alarm | Home safety | Arduino/ESP8266 sensors + Telegram bot | n/a | Simulation + model house | ○ | Low |

### 3.2 Study cards

Each card uses the same fields as the course matrix: problem and method; dataset or model, baseline and metrics; findings; limitation; locator. Each card ends with *Use in our work*.

---

#### [1] Hamid & Anwar (2017): MedMaps

- **Problem.** Patients lose time, fuel and money travelling to pharmacies that do not stock, or are out of, the medicine they need. Many know only the illness category, not the drug name.
- **Method.** Android app (Java) developed with RUP and a three-layer architecture. It uses a central Firebase NoSQL database and the Google Maps Directions API. Pharmacists add products and toggle availability; patients search by product name or illness category.
- **Data / baseline / metrics.** Pre-development survey (83.9% Android, 16.1% iOS). User acceptance test with 20 users on 4 tasks (Xiaomi Redmi Note 3, API 22). No quantitative baseline. Metrics: black-box pass/fail and task completion time (mean, SD).
- **Findings.** All functional modules passed. Mean task times: 25.36 s (SD 3.73), 12.93 s (1.57), 12.98 s (1.89), 27.37 s (5.30). The paper does not say what each task was.
- **Limitation.** Stock is entered and updated one product at a time by the pharmacist (FR03). The authors list automatic stock update, a pharmacy web portal and direct patient–pharmacy chat as future work. The system was never evaluated on whether patients actually found medicine faster.
- **Locator.** pp. 1–5; Sec. III-B (Table I), Sec. IV-A (Table II, FR01–FR13), Sec. VI (unnumbered timing table, p. 5).
- **Use in our work.** Archetype of the *centralized, manually updated directory* baseline. Its future-work list matches the problems our design targets.

---

#### [2] Abisha et al. (2023): Blockchain-enabled pharmacy supply chain

- **Problem.** Patients travel long distances for hard-to-find medicines, face counterfeit risk, and centralized databases expose purchase histories.
- **Method.** Web DApp on a private Ganache Ethereum network with MetaMask wallets and an 11-step smart-contract algorithm. Pharmacies register and write each medicine's **name, quantity and price** to the chain (Alg. Step 3.2.2). Purchases deduct stock on-chain. UPI payment is mentioned but not shown.
- **Data / baseline / metrics.** Single local Ganache instance (blocks 0–7 shown). Qualitative comparison with centralized databases. Reported quantities: gas per block/transaction and a "Rate of Security" chart.
- **Findings.** Registration, stock entry and ETH purchase run end-to-end on a local chain. Each block holds one transaction using **≈22,008–22,032 gas** (Fig. 2–3). Fig. 4 plots "Rate of Security" rising from 1.8% to 18.2% over 10 blocks, but the metric is never defined and the caption describes a different quantity, so it is not evidence of security.
- **Limitation.** Every participant can read every pharmacy's stock and prices. The claim that block contents are encrypted is not demonstrated (transaction data is shown in plain hex, Fig. 3). There is no multi-node, latency or scalability test.
- **Locator.** pp. 37–42; Sec. III (Fig. 1; Sec. III-A, Steps 1–11), Sec. IV (Figs. 2–4), Sec. V.
- **Use in our work.** The *maximal-exposure* baseline. It shows that "decentralized" (a ledger) does not mean "private" for inventory.

---

#### [3] Devi et al. (2025): Pharmatrack

- **Problem.** Manual pharmacy workflows cause stock-outs, overstock, expiry losses, unmonitored high-dose sales and poor resource sharing between pharmacy chains.
- **Method.** Platform concept plus a demand model. An ANN (7 weather inputs → 16-32-64 ReLU → 5-way softmax; Adam, 100 epochs, batch 32) classifies drug category from weather and is compared with DT, RF, SVM, LightGBM and XGBoost.
- **Data / baseline / metrics.** Historical sales with seven weather variables, 80/20 split (422 test samples). Metrics: accuracy, precision, recall, F1, confusion matrix.
- **Findings as reported.** ANN, SVM and LightGBM reach 93.60%; RF 93.36%, DT 93.20%, XGBoost 93.13%.
- **Findings as verified.** **93.60% equals the majority-class rate (395/422 test samples are class 2).** The classification report (Fig. 1.4) shows the ANN predicts class 2 for every test sample. Precision, recall and F1 are 0.00 for classes 0, 3 and 4, and macro-F1 is 0.24. Table 1.1's precision/recall/F1 columns are class-2 values. Fig. 1.7 and the text are inconsistent with Fig. 1.4 and Table 1.1.
- **Limitation.** The models learned nothing beyond the class prior, so the paper gives no evidence that weather predicts category demand. Inter-pharmacy resource sharing is listed as a feature but never described or evaluated.
- **Locator.** pp. 1–6; Sec. III-C (Table 1.1, Fig. 1.4), Sec. III-D (Fig. 1.5), Sec. III-F (Fig. 1.7).
- **Use in our work.** A cautionary example: any demand-prediction component we add must report macro-averaged metrics and beat a majority-class baseline.

---

#### [4] Yu et al. (2024): Flexit

- **Problem.** Large IoT medication-cabinet systems hit storage and transmission bottlenecks when logging multi-unit status updates, and robotic retrieval paths are slow.
- **Method.** (i) A 6-byte, four-level location code (cabinet, drawer, box, position) compressed by a hybrid of tree numbering and bitmaps with Huffman-style optimisation, switching method by tree depth. (ii) A self-adaptive genetic algorithm for the capacitated vehicle routing problem (CVRP) that stops adaptively based on time.
- **Data / baseline / metrics.** Hospital configuration of 117 cabinets × 96 drawers × 40 boxes × 12 positions, with 10⁴–10⁷ simulated operations. Ten CVRP instances (Augerat set A, 32–38 nodes; Christofides–Eilon set E, 51–101 nodes), 10 runs each. Baselines: no compression, pure bitmap, pure numbering; greedy cluster and fixed-generation GA. Metrics: bytes per operation, compression rate, runtime, distance, combined objective.
- **Findings.** Message length falls by **80–90%** versus uncompressed: 6 B/op → ≈1.4–1.45 B/op for pick-up and ≈0.3 B/op for status updates (Figs. 10–11). The self-adaptive GA's combined time–distance objective is 19.7% below Cluster and 41.6% below Fixed GA (51.84 s vs 272.18 s average runtime). Fixed GA finds the shortest paths.
- **Limitation.** Depends on continuous network connectivity. Arm picking errors still require human oversight. Experiments use dataset distance units rather than physical distances.
- **Locator.** pp. 159966–159981; Sec. III (Figs. 4–7), Sec. IV (Alg. 1), Sec. V (Tables 1–3, Figs. 8–15), Sec. VI-A.
- **Use in our work.** Limited: intra-hospital robotics. Retained only as an example of optimising frequent status messages. *Candidate for replacement.*

---

#### [5] Wang (2025): GA-PSO inventory optimisation of medical supplies

- **Problem.** Classical methods such as EOQ cope poorly with fluctuating demand, cold-chain rules and expiry. The paper cites 8–12% loss rates and >15% of service delays attributable to shortages.
- **Method.** Hybrid GA-PSO over (order quantity, reorder point, safety factor), with penalty terms for shelf-life, ≥ 90% service level, capacity, temperature deviation and a UDI/blockchain traceability frequency. Elite retention; PSO intensifies when diversity drops.
- **Data / baseline / metrics.** 30 simulation runs (N = 100, Tₘₐₓ = 500) on three synthetic items: masks N(1200, 300²) daily, insulin Pois(150) weekly, stents Geo(0.2) monthly. Baselines: EOQ, GA, PSO. Metrics: convergence, daily cost, stock-out rate, temperature violations, traceability cost, turnover.
- **Findings as reported.** Converges in 150 generations (GA 320, PSO 210). Mask daily cost ¥118.3, 17.1% below EOQ. Insulin temperature violations 0.5 vs 2.3 h/week. Stent traceability cost −39% (¥4,250 → ¥2,592/month). Under CV = 0.8, cost increase is 19.6% vs EOQ's 53.4%. In "a tertiary hospital": −39.7% inventory days and **−63.9% near-expiry losses**.
- **Limitation.** Assumes stationary normal demand, linear costs and instantaneous replenishment. The test items use non-normal demand, contradicting the first assumption. Credibility concerns: the abstract's figures (39.3% cost reduction, 1.3% stock-out, 0.6% shelf-life loss) do not appear in the results. An LSTM forecaster is announced but never described. The hospital result gives no site, period, baseline or sample size.
- **Locator.** pp. 612–615; Sec. II-A (Assumptions 1–3), Sec. III, Sec. IV (Tables 1–2), Sec. V.
- **Use in our work.** Supports only the general point that expiry-aware optimisation is an active topic. We do **not** rely on its 63.9% figure.

---

#### [6] Ben Chihaoui et al. (2019): DSS for emergency-department drug inventory

- **Problem.** The ED pharmacy at Charles Nicolle Hospital (Tunis) had frequent shortages and high storage cost because it lacked an information system, a supply schedule and demand estimates.
- **Method.** VED classification. A hybrid periodic/continuous policy for Vital drugs (100% service target) and a continuous (s, Q) reorder-point policy for Essential drugs (95%; the conclusion says 97%). Desirable drugs excluded. Parameters from closed-form safety-stock/EOQ formulas under normal demand. JavaFX/MySQL DSS with a French UI.
- **Data / baseline / metrics.** Real ED dataset; parameters reported for 33 Vital and Essential drugs. No quantitative baseline. Outputs: safety stock, reorder point, max stock, EOQ, coverage days, a satisfaction KPI.
- **Findings.** Analytical thresholds for all 33 drugs (e.g., NaCl 0.9%: Ss = 384, s = 604, Smax = 824) and a deployed dashboard.
- **Limitation.** No before/after cost or shortage data, despite the claim that costs fell "significantly". Assumes stationary normal demand for an ED. Table II contains at least one inconsistent row (clonazepam s = 30 > Smax = 25).
- **Locator.** pp. 1889–1894; Sec. V (Table I), Sec. VI (Table II, Eqs. 1–4), Secs. VII–VIII (Figs. 1–6), Sec. IX.
- **Use in our work.** Vocabulary and policy background (VED, safety stock, reorder point) for the redistribution module.

---

#### [7] Zhang et al. (2023): CANOE, task allocation under geo-indistinguishability

- **Problem.** Spatial crowdsourcing needs worker locations to allocate tasks. Planar-Laplace geo-indistinguishability adds unbounded noise and ignores that workers accept only a few preferred nearby tasks.
- **Method.** Workers upload *noisy distances to grouped centres of their preferred tasks* instead of obfuscated coordinates. OGAL groups tasks (MINLP via Benders decomposition and ADMM, with local adjustment); UODC samples bounded noisy distances. Proven ε-geo-indistinguishable, with error bounded by group diameter.
- **Data / baseline / metrics.** T-Drive (9,019 taxis; 500 workers, 368 tasks sampled) and Tokyo check-ins (503 offices as workers, 325 subway stations as tasks); ε ∈ [0.1, 1]. Baselines: non-private (NoPriv), DGO, IBA, PBA, TBA, plus ablations. Metric: average travel distance (ATD, km).
- **Findings.** CANOE beats all private baselines at every ε. ATD ≈ 2.6 → 2.0 km on T-Drive and ≈ 1.27 → 1.0 km on Tokyo as ε goes from 0.1 to 1. Non-private ATD is ≈ 1.5 km and ≈ 0.7 km, so **privacy costs roughly 1.3–1.8× the travel distance** (Fig. 5a–b).
- **Limitation.** Every worker has the same preference-set size and the same ε; task locations are static and public; allocation is one-shot.
- **Locator.** pp. 860–877; Sec. 3.2 (Table 1), Secs. 5–7 (Theorems), Sec. 8 (Table 2, Figs. 5–7).
- **Use in our work.** Protects **patient query location**, not inventory. Mapping: CANOE's public tasks correspond to our pharmacies, and its private workers to our patients. Also gives us a template for reporting the utility cost of privacy.

---

#### [8] Ueda, Sasaki & Tagami (2024): Pub/Sub meets MLS

- **Problem.** End-to-end-encrypted publish–subscribe keeps payloads from brokers, but re-keying after membership changes scales badly: one leave costs M × (N − 1) messages for N users and M topics.
- **Method.** SKUA (Service-based Key Update Aggregation), inspired by MLS and sender keys. Brokers are semi-honest and route on public fields (topic, authentication data); payload and key state stay in an encrypted private field. A trusted topic manager distributes fresh nonces for epoch updates and aggregates them across a service's topics. Topic keys advance offline via HKDF.
- **Data / baseline / metrics.** Simulation with 40 publishers and 40 subscribers, 2 topics per publisher. Baseline: per-topic epoch notification. Metric: notification messages per epoch update.
- **Findings.** Key-update cost of **O(N)** messages per service, versus O(N²). Notification messages fall from 58 to 30 (Nt = 10) and from 213 to 40 (Nt = 20).
- **Limitation.** Simulation only, with no implementation or latency data. Assumes the broker and key store do not collude and that subscribers do not leak keys. Benefit depends on topic overlap.
- **Locator.** pp. 1–6; Sec. II-A (threat model), Sec. III (Figs. 2–4, Alg. 1), Sec. IV (Fig. 5). *Numbers taken from the open-access IFIP copy; authors to confirm.*
- **Use in our work.** Pattern for a *broker-blind* router: route on coarse public metadata and keep drug identity and replies opaque to the router. It also highlights that a Telegram-based channel is **not** broker-blind (see A6).

---

#### [9] Phua et al. (2018): NFC-based notification for discharge and bed management

- **Problem.** At Mount Alvernia Hospital (Singapore), bed turnaround was delayed because discharge slips waited in an unattended basket until staff relayed them to housekeepers by WhatsApp.
- **Method.** Patients drop a reusable ISO 14443-3A NFC card into a box with a Raspberry Pi 3B reader. A remote server updates the database (< 2 s round trip) and pushes the bed number to housekeepers. The paper is inconsistent about the channel: Sec. II says Telegram, Sec. III-B/D says FCM to the housekeeper app and Telegram to the Admissions Office and nurses.
- **Data / baseline / metrics.** 3-week pilot in one ward, n = 108 requests (Jan–Feb 2018), compared with n = 25 (Nov–Dec 2015, old paper workflow). Metrics: response time (mean, median, 80th percentile), share started within 5 min, t-test.
- **Findings.** Mean 32 → 20 min (−37.5%); median 30 → 10 min; 80th percentile 55 → 35 min; started within 5 min 12% (3/25) → 46% (50/108); p = 0.000012.
- **Limitation.** Historical control with a gap of more than two years and unequal samples. Single ward. Relies on patients depositing the card. A t-test on skewed, right-censored durations is a weak choice (a rank test would suit better). The gain comes from automating the trigger and cannot be attributed to Telegram specifically.
- **Locator.** pp. 143–147; Sec. II (Figs. 1–2), Sec. III (Figs. 3–9), Sec. IV (Fig. 10).
- **Use in our work.** The only real-world evidence in our set that replacing a manual relay with automated push notification shortens staff response time. It sets an evaluation template, and also a list of design flaws to avoid (historical control, censored data).

---

#### [10] Abu.Zaid et al. (2023): IoT emergency alert system with Telegram bot

- **Problem.** Conventional fire and burglar alarms only sound locally and cannot alert absent owners or be triggered remotely.
- **Method.** Arduino + NodeMCU ESP8266 with an MQ-2 gas/smoke sensor (A0), a KY-037 sound sensor (A3, replacing PIR) and a relay (D4) driving a 12 V siren/light for 10 s. Telegram bot commands `/alerton` and `/alertoff`.
- **Data / baseline / metrics.** Proteus 8 simulation and a wooden model house; 4 sensor and 4 command states. Thresholds: gas > 300 ADC, sound > 200 ADC (quiet ≈ 54 ADC). Truth tables only.
- **Findings.** Siren and Telegram alert fire on any threshold breach or `/alerton`. `/alertoff` cannot override an active hazard (Tables II–III).
- **Limitation.** The sound sensor trades missed quiet intrusions against false alarms. No latency, delivery-reliability or field data.
- **Locator.** pp. 126–131; Sec. II (Figs. 1–10, Table I), Sec. III (Figs. 11–16, Tables II–III).
- **Use in our work.** Shows the bot command/alert interaction pattern only. Provides no performance evidence for Telegram. *Candidate for replacement.*

---

## 4. Synthesis

*(≈ 300 words; course Task 3)*

The reviewed work splits into systems that **publish inventory** and techniques that **protect information**, and no study joins the two. Both pharmacy locators assume pharmacies disclose stock in advance: to a central Firebase store updated by hand [1], or to a shared ledger where name, quantity and price are visible to all participants [2]. Neither measured whether patients actually found medicine faster, so the "publish-then-search" model is untested even on its own terms.

Inventory studies are confined to single hospitals, where disclosure is not an issue. Analytic VED/reorder-point policies [6] and GA-PSO optimisation [5] report thresholds and simulated savings, but [6] measures no outcome and [5] is internally inconsistent. The one machine-learning forecaster performs exactly at the majority-class baseline [3]. Flexit's compression and routing gains [4] are solid but address robotic cabinets, not inter-pharmacy coordination.

Privacy techniques are stronger. CANOE gives provable location privacy with bounded error and shows that privacy costs about 1.3–1.8× the travel distance [7]. SKUA keeps brokers blind to payloads while scaling re-keying linearly [8]. Neither addresses commercial inventory secrecy. Finally, automating a manual relay with push notifications cut median staff response from 30 to 10 minutes in one hospital ward [9]. That evidence comes from a historical control and does not isolate the messaging platform; [10] adds no performance data.

**Best-supported claim.** Automated, event-triggered notification can shorten human response time in healthcare workflows [9], and privacy mechanisms carry a measurable, reportable utility cost [7].

**Missing evidence.** No study measures (i) how quickly and how often pharmacists answer on-demand availability queries, (ii) how much inventory a query–response design leaks, especially under repeated probing, (iii) whether digital reservations are honoured, or (iv) whether competing independent pharmacies will redistribute near-expiry stock.

---

## 5. Research gap

Among the reviewed studies, every multi-pharmacy discovery system assumes that pharmacies disclose stock in advance [1], [2]. Privacy work protects locations [7] and message payloads [8], but not commercial inventory. Deployed systems outside this set already broadcast patient queries to several pharmacies, share stock automatically where pharmacies have integrated point-of-sale systems and agree to it, and trade near-expiry stock between pharmacies (§8). So the gap is **not** the idea of broadcasting a query. It is the absence of:

1. **A leakage-bounded design.** No study defines, limits and measures how much inventory a query–response protocol reveals, to the router or to a probing competitor, while also protecting the patient's query and location.
2. **Field evidence in low-integration markets.** No study reports pharmacist response rate, discovery latency and reservation reliability among independent pharmacies that lack automated stock feeds. We believe this describes community pharmacies in our pilot area, Sulaymaniyah, in the Kurdistan Region of Iraq `[evidence needed: formative pharmacy survey, in progress; analysis plan in Chapter 3 §3.3]`.
3. **Redistribution among competitors.** No study evaluates near-expiry redistribution between competing independent pharmacies in such a market, where trust and anonymity before handover matter.

This matters because the dominant locator designs rely on stock disclosure and integration, and both may be unavailable in exactly the markets where shortages hurt most `[evidence needed]`. A prototype and pilot can measure discovery latency, fill rate, response rate and reservation honour rate against phone-based search. Inventory leakage is measured in an offline simulation and compared with a centralized directory, which exposes all stock by construction. The directory is not piloted for latency, because that would require the pharmacies to publish their stock.

---

## 6. Structured problem definition (A–E)

**A. Context.** Private outpatient pharmacy markets made up of independent, competing community pharmacies. Our pilot area is the city of Sulaymaniyah, in the Kurdistan Region of Iraq. The Kurdistan Region has its own health authority and pharmacists' syndicate, separate from the federal ones. Patients search for scarce or chronic-disease medicines largely by phoning or visiting pharmacies one by one `[evidence needed]`. Slow-moving stock expires on shelves without visibility to other pharmacies.

**B. Known evidence.** Pharmacy locators exist but depend on pharmacies publishing stock to a central database or ledger [1], [2]. Inventory policy and optimisation work targets single hospitals [5], [6]. Geo-indistinguishability can protect a requester's location at a quantifiable utility cost [7]. Broker-blind pub/sub can keep an intermediary from reading message content [8]. Automating a manual notification relay shortened staff response time in a hospital ward [9].

**C. Uncertainty.** It is unknown whether a query–response (reverse-broadcast) design can locate scarce medicines and match near-expiry stock among competing pharmacies **quickly and reliably enough to be useful** while **bounding** inventory leakage and protecting patient queries, and without requiring pharmacists to keep stock records synchronised.

**D. Consequences.** Without such a mechanism, patients face delays and travel costs while searching [1], and pharmacies absorb losses from expired stock [5], [6]. Where pharmacies will not or cannot publish stock, centralized locators do not get adopted `[evidence needed]`.

**E. Boundary.** This study covers the design, implementation and pilot evaluation of:
1. a geospatial query router that broadcasts requests to pharmacies within a configurable radius (default 5 km, SRS `P-01`) and protects patient location;
2. a one-click pharmacist responder (Telegram bot plus web page) with a time-limited reservation hold (default 2 h, SRS `P-04`, confirmed against the formative survey);
3. an anonymous-until-agreement near-expiry listing and matching module.

Discovery is the primary contribution; redistribution is a secondary module evaluated on uptake and matches. Out of scope: payments, delivery, prescription verification and integration with pharmacy POS systems.

---

## 7. Problem statement, research questions and assumptions

### 7.1 Worked problem statement

Independent community pharmacies need a way to connect patients to scarce medicines, and to redistribute near-expiry stock among themselves, without disclosing inventory in advance or keeping stock records synchronised [1], [2]. The literature leaves unresolved how much a query–response design leaks, and how well it performs (latency, fill rate, reliability) compared with centralized directories and phone-based search, under competitive outpatient conditions [2], [7], [8]. We will build a prototype and evaluate it in a pilot in Sulaymaniyah (default 5 km radius and 2 h reservation hold), measuring both performance and leakage [7], [9].

### 7.2 Research questions

| RQ | Question | Primary metric(s) | Baseline(s) |
|---|---|---|---|
| RQ1 | How quickly and how often does reverse broadcast locate a requested medicine? | Time from query to first confirmed "yes"; fill rate | Phone-calling pharmacies (paired search tasks) |
| RQ2 | Do pharmacists keep responding over time? | Response rate; median response time; trend over pilot weeks | — |
| RQ3 | Are reservations honoured? | Share of holds collected; share broken by over-the-counter sale | — |
| RQ4 | How much inventory does the design leak? | Share of a pharmacy's stock inferable after *q* probing queries, in excess of a prior-only (popularity) guess, with and without countermeasures | Prior-only adversary; centralized directory (full exposure, analytical) |
| RQ5 | Is near-expiry redistribution taken up? | Listings, matches, value recovered | No-platform status quo |

Chapter 1 consolidates these five questions into three sub-questions: SQ1 = RQ1; SQ2 = RQ2 + RQ3 + RQ5; SQ3 = RQ4. The SRS and SAD trace to both numberings.

### 7.3 Assumptions that restrict the conclusions

| ID | Assumption | Effect on conclusions if violated |
|---|---|---|
| A1 | **Pharmacist responsiveness.** On-duty staff see Telegram or web alerts and answer accurately with one click, without significant notification fatigue. | Latency and fill rate overestimated; addressed partly by RQ2 |
| A2 | **Reservation compliance.** A pharmacy that accepts a hold sets the item aside rather than selling it to a walk-in customer. | Fill rate overstates real availability; measured by RQ3 |
| A3 | **Connectivity.** Mobile internet and Telegram Bot API delivery are stable and low-latency at participating pharmacies. | Latency results do not transfer to poorly connected areas |
| A4 | **Density.** Enough participating pharmacies fall within the 5 km radius. In dense central districts the opposite holds: the cap on pharmacies per round (SRS `P-24`), not the radius, limits reach. | Results do not generalise to rural or sparse areas |
| A5 | **Participant behaviour.** Pilot participants do not probe competitors or place fake holds. Leakage under probing is evaluated separately and offline (RQ4). | Real-world leakage may exceed pilot observations |
| A6 | **Channel and router trust.** The router operator and Telegram are honest-but-curious. Telegram bot chats are not end-to-end encrypted. **Decided (SRS D-03):** by default, bot messages show the product, quantity and a distance band so pharmacists can answer with one tap. They never contain patient identity, contact data or coordinates (SRS INV-20). A pharmacy may switch to *minimal mode*, where the bot carries only an opaque reference and the drug name stays on our web endpoint. The default mode is re-checked against the formative survey and the DPIA (SRS TBD-02). | Telegram learns medicine demand per pharmacy, but not who asked. If the operator or provider is malicious, privacy guarantees reduce to policy rather than mechanism |
| A7 | **Regulation.** Inter-pharmacy transfer or sale of near-expiry stock, and pharmacies answering availability queries, are permitted in the pilot jurisdiction `[to confirm with the Kurdistan Region's health authority and pharmacists' syndicate; SRS TBD-01]`. | The redistribution module may be inapplicable as designed (it is behind a feature flag) |
| A8 | **Pilot representativeness.** Recruited pharmacies and patients resemble the wider market (no strong self-selection of tech-savvy participants). | Response and uptake rates are optimistic |

---

## 8. Related systems and sources to read

Found during verification. **Not yet reviewed in full (`[to read]`).** Needed to position the contribution and to support the context claims. Most are outside IEEE Xplore.

**Prior art that narrows the novelty claim**
- **PharmZap** (UK mobile app). Its "ZAP!" feature sends one message to several nearby pharmacies asking whether an item is in stock. *Closest functional precedent for reverse broadcast.*
- **ApoApp** (Austria; news coverage on vol.at). About 1,000 of 1,400+ pharmacies opted in to share stock, updated automatically every ten minutes. *Shows disclosure works where systems are integrated; our claim must be limited to low-integration markets.*
- **PharmaSwap** (Netherlands; EAHP Good Practice Initiative abstract). Online platform for pharmacies and wholesalers to trade near-expiry medicines at a discount; regulatory barriers had to be resolved. *Prior art for the redistribution module.*
- **MEDLOC**, "A System for Efficient Communication between Patients and Pharmacies," arXiv:1812.01499.

**Problem evidence**
- D. Mureyi, S. D. Gwatidzo, C. M. J. Matyanga, "Consumers' access to information about medicine prices and availability as an enabler of last mile medicine access: A scoping review." PMCID PMC9413504, PMID 36204520.
- "Predictors of medicine redistribution at public healthcare facilities in King Cetshwayo District, KwaZulu-Natal, South Africa," *BMC Health Services Research*, 2023, doi:10.1186/s12913-023-10096-4.
- Pharmacy service delivery in public hospitals in Erbil, Iraq. *Iran J. Pharm. Res.*, 24(1), e162251, 2025. Reports frequent drug shortages.
- "The epidemic of substandard and falsified medications in Iraq …," *Pharmaceutical Medicine*, 35(3), pp. 169–186, 2021.

**Technical foundations**
- M. E. Andrés, N. E. Bordenabe, K. Chatzikokolakis, C. Palamidessi, "Geo-indistinguishability: Differential privacy for location-based systems," *Proc. ACM CCS*, 2013.
- R. Barnes et al., "The Messaging Layer Security (MLS) Protocol," IETF RFC 9420, 2023.
- Private information retrieval and private set intersection: the cryptographic alternatives we need to justify not using.
- Telegram, "MTProto: FAQ for the technically inclined" (cloud chats vs secret chats), core.telegram.org/techfaq.

---

## 9. References

IEEE style. DOIs verified against the papers' first pages. BibTeX: [`references.bib`](references.bib).

[1] N. N. B. Hamid and T. Anwar, "The MedMaps apps: Mobile application for finding, managing and commercialize pharmacy," in *Proc. 6th ICT Int. Student Project Conf. (ICT-ISPC)*, Skudai, Malaysia, May 2017, pp. 1–5, doi: 10.1109/ICT-ISPC.2017.8075306.

[2] D. Abisha, S. Varshini, A. Thejaswini, P. Sineka, R. Navedha Evanjalin, and J. Ida Christy, "Blockchain-enabled pharmacy supply chain management: Ensuring transparency and efficiency," in *Proc. Int. Conf. Sustainable Commun. Netw. Appl. (ICSCNA)*, Theni, India, Nov. 2023, pp. 37–42, doi: 10.1109/ICSCNA58489.2023.10370104.

[3] N. M. Devi, A. Rajeswaran, G. Hema, and S. R. Kumar, "Pharmatrack innovations advanced pharmacy app enhancing efficiency, compliance, and management with AI & ML," in *Proc. Int. Conf. Comput. Commun. Technol. (ICCCT)*, Chennai, India, Apr. 2025, pp. 1–6, doi: 10.1109/ICCCT63501.2025.11020244.

[4] Y. Yu *et al.*, "Flexit: Flexible location encoding for item access in medication management systems," *IEEE Access*, vol. 12, pp. 159966–159981, 2024, doi: 10.1109/ACCESS.2024.3481426.

[5] Y. Wang, "Research on inventory management of medical supplies based on hybrid intelligent optimization algorithm," in *Proc. 8th Int. Conf. Adv. Electron. Mater., Comput. Softw. Eng. (AEMCSE)*, Ezhou, China, May 2025, pp. 612–615, doi: 10.1109/AEMCSE65292.2025.11042417.

[6] F. Ben Chihaoui, N. Maddeh, S. B. Layeb, C. Hamouda, and J. Chaouachi, "A decision support system for drug inventory management within an emergency department: A case study," in *Proc. 6th Int. Conf. Control, Decision Inf. Technol. (CoDIT)*, Paris, France, Apr. 2019, pp. 1889–1894, doi: 10.1109/CoDIT.2019.8820599.

[7] P. Zhang, X. Cheng, S. Su, and N. Wang, "Task allocation under geo-indistinguishability via group-based noise addition," *IEEE Trans. Big Data*, vol. 9, no. 3, pp. 860–877, May/Jun. 2023, doi: 10.1109/TBDATA.2022.3215467.

[8] K. Ueda, C. Sasaki, and A. Tagami, "Pub/Sub meets MLS: End-to-end encrypted group data sharing over publish-subscribe," in *Proc. IFIP Networking Conf.*, Thessaloniki, Greece, Jun. 2024, pp. 1–6, doi: 10.23919/IFIPNetworking62109.2024.10619724.

[9] W. J. Phua, M. Y. H. Low, N. Venkatarayalu, and J. Koh, "NFC-based smart notification system for hospital discharge process and bed management," in *Proc. IEEE Int. Conf. Service Oper. Logistics, Informat. (SOLI)*, Singapore, Jul.–Aug. 2018, pp. 143–147, doi: 10.1109/SOLI.2018.8476736.

[10] M. I. M. Abu.Zaid, R. Abdullah, S. I. Ismail, and N. N. S. N. Dzulkefli, "IoT-based emergency alert system integrated with Telegram bot," in *Proc. IEEE Int. Conf. Autom. Control Intell. Syst. (I2CACIS)*, Shah Alam, Malaysia, Jun. 2023, pp. 126–131, doi: 10.1109/I2CACIS57635.2023.10193550.
