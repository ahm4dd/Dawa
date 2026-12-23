# Chapter 2: Literature Review

## 2.1 Scope and Method of the Review

**Guiding question.** What do existing systems and studies show about (a) helping patients find a scarce medicine across several independent pharmacies, (b) moving near-expiry stock between pharmacies, and (c) doing either without making pharmacies disclose their inventory, while keeping response times and response rates acceptable?

**Selection.** Ten peer-reviewed studies were selected from IEEE Xplore (one is IEEE/IFIP co-published) to cover four themes:

- **T1. Medicine discovery and pharmacy locators:** MedMaps [@hamid2017medmaps] and a blockchain pharmacy application [@abisha2023blockchain].
- **T2. Inventory, shortage and expiry management:** Pharmatrack [@devi2025pharmatrack], Flexit [@yu2024flexit], GA-PSO optimisation [@wang2025gapso] and an emergency-department decision support system [@benchihaoui2019dss].
- **T3. Privacy-preserving spatial and group communication:** CANOE [@zhang2023canoe] and SKUA [@ueda2024pubsubmls].
- **T4. Automated notification in healthcare and IoT workflows:** an NFC discharge-notification pilot [@phua2018nfc] and a Telegram-bot alarm [@abuzaid2023iot].

Three deployed systems found outside the academic literature [@pharmzap; @apoapp; @pharmaswap] and three studies of medicine access and redistribution [@mureyi2022consumers; @mabizela2023redistribution; @kamal2025erbil] are used for context but are not part of the ten-paper comparison.

**Verification.** Every number and limitation in Table 2.1 was checked against the full text of the paper, including its figures and tables. Where a paper's own numbers disagree, the disagreement is reported rather than resolved. The locator column gives pages and sections so that each entry can be checked.

**Limitation of the review.** The IEEE-only, ten-paper constraint comes from the course. It leaves out much non-IEEE health-services literature. The context studies above partly offset this.

## 2.2 Key Concepts and Threat Model

**Reverse broadcast** is a consumer-initiated, provider-answered availability query. The patient states a need, the system forwards it to nearby pharmacies, and only pharmacies that hold the item reply. Nothing is indexed in advance. A conventional directory works the other way: pharmacies publish stock and the patient searches it.

**Inventory exposure** is the information about a pharmacy's stock (presence, quantity, price) that another party can learn from the system, directly or by repeated querying.

"Privacy-aware" is only meaningful relative to named parties. Three adversaries are considered:

1. an **honest-but-curious operator or messaging provider**, which follows the protocol but records everything it sees;
2. a **probing competitor**, which poses as a patient and sends requests to map a rival's stock;
3. a **fake reserver**, which places holds it never collects.

The operator sees every reply, so over time it could assemble a partial stock map. The design limits this with data minimisation and retention rules. The quantitative leakage study (SQ3) models the probing competitor, because that adversary needs no insider access.

## 2.3 Thematic Critical Analysis

### 2.3.1 Medicine Discovery and Pharmacy Locators (T1)

Both locator studies assume that pharmacies publish stock in advance. MedMaps stores stock in a central Firebase database that the pharmacist updates by hand, one product at a time [@hamid2017medmaps]. Its evaluation is a user-acceptance test with 20 users timing four tasks (means 12.9–27.4 s). The paper does not say what each task was, and it never measures whether patients found medicines faster than before. Its own future-work list (automatic stock update, a pharmacy web portal, direct patient–pharmacy chat) names the problems a publish-first design runs into.

The blockchain application goes further in disclosure: each pharmacy writes medicine name, quantity and price to an Ethereum ledger that every participant can read [@abisha2023blockchain]. Its evaluation is a single local test chain. The "Rate of Security" chart is never defined and its caption describes a different quantity, so it is not evidence of security. The study shows that "decentralised" does not mean "private" for inventory.

*Critical point.* Neither study provides a baseline, a latency measure or a fill rate. The publish-then-search model is untested even on its own terms, and both designs expose stock to everyone in the system.

### 2.3.2 Inventory, Shortage and Expiry Management (T2)

All four studies work inside a single organisation, where disclosing stock to oneself is not an issue. Their value for this project is methodological, and mostly as warnings.

- **Pharmatrack** reports 93.60% accuracy for an artificial neural network that predicts drug category from weather [@devi2025pharmatrack]. That figure equals the majority-class rate: 395 of the 422 test samples belong to one class, and the classification report shows the model predicts that class for every sample (macro-F1 0.24). The model learned nothing beyond the class prior.
- **Flexit** compresses robotic medication-cabinet messages by 80–90% and improves a routing objective with a self-adaptive genetic algorithm [@yu2024flexit]. The results are well supported by baselines and benchmarks but concern intra-hospital robotics.
- **GA-PSO** reports cost and near-expiry savings for hospital supplies, including a 63.9% fall in near-expiry losses at "a tertiary hospital" [@wang2025gapso]. The figures in the abstract do not appear in the results, the deployment gives no site, period or baseline, and the stated demand assumptions contradict the test data. This report does not rely on its numbers.
- **The emergency-department DSS** computes VED classes and reorder points for 33 drugs [@benchihaoui2019dss] but reports no before-and-after outcome, and one table row is internally inconsistent.

*Critical point.* Expiry-aware optimisation is an active topic, but no study addresses movement of stock between independent, competing pharmacies, and the evidence quality is uneven. The Pharmatrack result shows why every accuracy claim needs a naive baseline. This lesson shapes the leakage metric in Chapter 3.

### 2.3.3 Privacy-Preserving Spatial and Group Communication (T3)

The two privacy studies are the strongest technically. CANOE lets workers in spatial crowdsourcing upload noisy distances to grouped task centres instead of their coordinates. It proves ε-geo-indistinguishability and evaluates on two real datasets against five baselines [@zhang2023canoe]. Its results quantify the price of privacy: average travel distance is about 1.3–1.8 times the non-private value. SKUA keeps a publish–subscribe broker blind to message content and reduces re-keying cost from O(N²) to O(N) messages, for example from 213 to 40 notification messages with 20 topics [@ueda2024pubsubmls]. Its evidence is simulation only.

*Critical point.* CANOE protects the requester's location and SKUA protects message content. Neither protects the responder's commercial information, which is what a pharmacy risks in a query–response system. CANOE does, however, supply a template that this project follows: report the utility cost of each privacy measure alongside its protection.

### 2.3.4 Automated Notification (T4)

The NFC discharge study is the only field evidence in the set that automated push notification shortens human response time. Over a three-week ward pilot (n = 108) compared with an earlier paper workflow (n = 25), median housekeeping response fell from 30 to 10 min, the 80th percentile from 55 to 35 min, and the share started within 5 min rose from 12% to 46% [@phua2018nfc]. The comparison uses a historical control more than two years older, unequal samples and a t-test on skewed, censored durations, and the gain comes from automating the trigger rather than from Telegram specifically. The IoT alarm study shows a Telegram bot command pattern but reports no latency or delivery data [@abuzaid2023iot].

*Critical point.* Automated notification can shorten response, but the evidence is from one ward, uses a weak design, and does not concern pharmacists answering external queries.

## 2.4 Literature Comparison Matrix

Table 2.1 is the full comparison matrix. It uses the course's fields: problem and method; data or model, baseline and metrics; findings; limitation; and locator.

**Table 2.1.** Comparison matrix of the ten reviewed studies. Figure and table numbers in the locator column refer to each cited paper, not to this report.

| Study (theme) | Problem and method | Data or model, baseline, metrics | Key findings | Limitation | Locator |
|---|---|---|---|---|---|
| Hamid and Anwar, 2017, MedMaps (T1) [@hamid2017medmaps] | Patients waste trips to pharmacies without stock. Android app with central Firebase database; pharmacist toggles availability by hand | Acceptance test, 20 users, 4 tasks; no baseline; pass/fail and task time | All modules passed; mean task times 12.9–27.4 s | Manual one-product updates; never measured whether patients found medicine faster | pp. 1–5; Sec. IV-A, Sec. VI |
| Abisha et al., 2023, blockchain DApp (T1) [@abisha2023blockchain] | Hard-to-find medicines, counterfeits. Ethereum smart contracts; pharmacies write name, quantity, price on chain | One local Ganache chain; qualitative comparison with central DB; gas per transaction | End-to-end flow works; ≈22,008–22,032 gas per transaction | Every participant reads all stock and prices; undefined "Rate of Security"; no multi-node or latency test | pp. 37–42; Sec. III–IV, Figs. 2–4 |
| Devi et al., 2025, Pharmatrack (T2) [@devi2025pharmatrack] | Stock-outs and expiry. ANN and five classical models predict drug category from 7 weather inputs | Historical sales, 80/20 split, 422 test samples; accuracy, precision, recall, F1 | Reported 93.60% accuracy; equals majority-class rate (395/422); macro-F1 0.24 | No learning beyond the prior; inter-pharmacy sharing not described or evaluated | pp. 1–6; Sec. III-C and the paper's Fig. 1.4 and Table 1.1 |
| Yu et al., 2024, Flexit (T2) [@yu2024flexit] | Storage and routing bottlenecks in robotic cabinets. Hierarchical location code; self-adaptive GA for CVRP | 10⁴–10⁷ simulated operations; 10 CVRP benchmarks × 10 runs; vs. no compression, bitmap, greedy, fixed GA | Message length −80–90%; combined objective 19.7% below greedy, 41.6% below fixed GA | Single site; needs continuous connectivity; dataset distance units | pp. 159966–159981; Sec. V, Tables 1–3 |
| Wang, 2025, GA-PSO (T2) [@wang2025gapso] | Cost and expiry in medical supplies. Hybrid GA-PSO with shelf-life and service-level penalties | 30 simulation runs, 3 synthetic items; vs. EOQ, GA, PSO; cost, stock-out, convergence | Mask cost 17.1% below EOQ; claimed −63.9% near-expiry losses in one hospital | Abstract figures absent from results; deployment unspecified; assumptions contradict test data | pp. 612–615; Sec. II-A, Sec. IV |
| Ben Chihaoui et al., 2019, ED DSS (T2) [@benchihaoui2019dss] | ED shortages and storage cost. VED classes, (s, Q) and hybrid policies in a JavaFX/MySQL DSS | Real ED data, 33 drugs; no baseline; safety stock, reorder point, EOQ | Parameters for all 33 drugs; deployed dashboard | No before/after outcome; stationary normal demand; inconsistent row (s > Smax) | pp. 1889–1894; Sec. VI, Table II |
| Zhang et al., 2023, CANOE (T3) [@zhang2023canoe] | Location privacy in spatial crowdsourcing. Noisy distances to grouped task centres; ε-geo-indistinguishable | T-Drive and Tokyo check-in data; ε 0.1–1; vs. non-private and 4 private baselines; travel distance (km) | Beats all private baselines; privacy costs ≈1.3–1.8× travel distance | Equal ε and preference-set size for all; static public tasks; one-shot | pp. 860–877; Sec. 8, Fig. 5 |
| Ueda et al., 2024, SKUA (T3) [@ueda2024pubsubmls] | Re-keying cost in encrypted pub/sub. Broker-blind routing; aggregated key updates | Simulation, 40 publishers, 40 subscribers; vs. per-topic updates; messages per epoch | O(N) instead of O(N²); 58→30 (10 topics), 213→40 (20 topics) | Simulation only; assumes no broker–key-store collusion | pp. 1–6; Sec. III–IV, Fig. 5 |
| Phua et al., 2018, NFC discharge (T4) [@phua2018nfc] | Delayed bed turnaround. NFC card triggers server push to housekeepers | 3-week ward pilot n = 108 vs. 2015 paper workflow n = 25; median, 80th percentile, t-test | Median 30→10 min; 80th percentile 55→35 min; within 5 min 12%→46% | Historical control; single ward; t-test on censored times; gain not attributable to the channel | pp. 143–147; Sec. IV, Fig. 10 |
| Abu.Zaid et al., 2023, IoT alarm (T4) [@abuzaid2023iot] | Local-only alarms. Arduino/ESP8266 sensors with Telegram bot commands | Proteus simulation and model house; truth tables | Alerts fire on any threshold breach or command | No latency, delivery or field data | pp. 126–131; Sec. III, Tables II–III |

**Reading the matrix by column.**

- *Problem and method:* no study combines discovery across several independent pharmacies with protection of their stock. T1 discloses stock; T3 protects other assets.
- *Baseline:* four of the ten studies have no quantitative baseline (MedMaps, the blockchain application, the ED DSS and the IoT alarm), and one reports a result that equals its naive baseline (Pharmatrack). Only Flexit and CANOE compare against several baselines on standard or real datasets.
- *Metrics:* only the NFC study measures human response time in the field. No study measures fill rate, reservation honouring or inventory leakage.
- *Limitation:* the recurring weaknesses are single-site settings, simulation without field data, historical controls, and statistics that ignore skew and censoring.

## 2.5 Deployed Systems and Context Evidence

Table 2.2 summarises systems that are in use but have not been evaluated in peer-reviewed studies.

**Table 2.2.** Deployed systems related to the proposed platform.

| System | What it does | Relation to this study |
|---|---|---|
| PharmZap, United Kingdom [@pharmzap] | Sends one message to several nearby pharmacies asking whether an item is in stock | Closest functional precedent for reverse broadcast; no published evaluation of speed or leakage |
| ApoApp, Austria [@apoapp] | Shows stock for pharmacies that opted in, updated automatically from their systems | Shows that disclosure works where pharmacies have integrated systems; limits this study's claim to low-integration markets |
| PharmaSwap, Netherlands [@pharmaswap] | Online trading of near-expiry medicines between pharmacies and wholesalers | Precedent for the redistribution module, in a regulated and integrated market |

Context evidence supports the importance of the problem. Availability information is treated as an enabler of medicine access in a scoping review of 26 frameworks [@mureyi2022consumers]. In public facilities in one South African district, stock-outs (85.6% of medicines) coexisted with overstock (50.6%), and short-dated and surplus stock drove most redistribution [@mabizela2023redistribution]. In the Kurdistan Region, frequent drug shortages were reported by public-hospital pharmacy heads in Erbil [@kamal2025erbil].

## 2.6 Synthesis and Research Gap

The reviewed work splits into systems that **publish inventory** (T1) and techniques that **protect information** (T3), and no study joins the two. Inventory studies (T2) stay within one organisation, and notification evidence (T4) comes from a single hospital ward with a weak control. The best-supported claims are that automated notification can shorten human response time [@phua2018nfc] and that privacy mechanisms carry a measurable utility cost [@zhang2023canoe].

No study measures (i) how quickly and how often pharmacists answer on-demand availability queries, (ii) how much inventory a query–response design leaks under repeated probing, (iii) whether digital reservations are honoured, or (iv) whether competing independent pharmacies will redistribute near-expiry stock. These four missing measurements make up the three gaps stated in Section 1.2: (ii) is the leakage gap (SQ3); (i) and (iii) are the field-evidence gap (SQ1 and SQ2); and (iv) is the redistribution gap (SQ2).

## 2.7 Implications for the Method

Table 2.3 shows how each finding of the matrix determines a choice in Chapter 3.

**Table 2.3.** From the comparison matrix to the method of this study.

| Finding in the matrix | Studies | Method choice in Chapter 3 |
|---|---|---|
| Locators never compared with the patient's real alternative | [@hamid2017medmaps; @abisha2023blockchain] | SQ1 uses phone search as the baseline, in paired tasks on the same medicine |
| Accuracy equal to a majority-class baseline | [@devi2025pharmatrack] | SQ3 reports leakage only in excess of a prior-only adversary (ΔL), with precision and AUC lift |
| Disclosure to all participants by design | [@abisha2023blockchain] | Pharmacies publish nothing; leakage is measured under three probing strategies with and without controls |
| Privacy measured together with its utility cost | [@zhang2023canoe] | SQ3 reports the share of honest requests blocked and responses hidden; location snapping reports its distance error |
| Historical control, t-test on skewed and censored times | [@phua2018nfc] | Concurrent paired design; rank-based tests; times capped at 60 min with failures kept; Kaplan–Meier view |
| Response time measured as a median and 80th percentile in a ward | [@phua2018nfc] | Used as the latency input of the SQ1 pre-pilot model (scenario A) |
| Simulation-only evidence | [@ueda2024pubsubmls; @wang2025gapso] | Simulation results are labelled as estimates and paired with a field pilot protocol; simulation follows the ADEMP structure |
| Broker-blind routing pattern | [@ueda2024pubsubmls] | Telegram is not broker-blind, so bot messages never carry patient identity, contact data or coordinates; a minimal mode carries only an opaque reference |
