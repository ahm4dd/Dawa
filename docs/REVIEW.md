# Review of *Literature Matrix, Synthesis & Problem Definition* (v2)

**Reviewed document:** `Literature_Matrix_Synthesis_and_Problem_Definition_Ahmed_Lawand2.docx`
**Project:** A Privacy-Preserving Reverse-Broadcast Architecture for Locating Scarce Pharmaceuticals and Redistributing Near-Expiry Inventory
**Review date:** 2026-12-03
**How it was checked:** I checked every number, method detail and limitation in the matrix against the full text of the nine papers supplied ([1]–[7], [9], [10]). Figures and tables were read as images where the numbers only appear there. Paper [8] was not in the bundle, so I checked it against the open-access copy on the IFIP Digital Library. Please confirm the [8] numbers yourselves when you read it in full.

---

## 1. Verdict in brief

The document is well organised and most of the numbers you copied are right. Three problems need fixing before this goes into a paper:

1. **Some matrix entries are wrong, and the conclusion rests on them.** Four entries misstate their source: [2]'s gas figures, [3]'s accuracy, [8]'s method and evaluation, and [9]'s use of Telegram. The "best-supported claim" in the synthesis is built on [5], [8] and [9]. [8] had not been read. [9] does not show what is claimed for Telegram. [5] has serious internal inconsistencies.
2. **"Privacy-preserving" is never defined.** The document does not say which data is private, from whom, or against which attacker. Without that, a reviewer cannot judge the gap, and the design does not yet back up "zero inventory exposure". One example: every "yes" a pharmacy sends reveals stock, and the router server sees every query and every reply.
3. **The gap is stated more broadly than the evidence allows, and it misses prior art.** Deployed systems already do parts of what you propose: a "message many nearby pharmacies at once" feature (PharmZap), opt-in automatic stock availability fed from pharmacy systems (Austria's ApoApp), and a near-expiry B2B exchange (PharmaSwap, Netherlands). The novelty claim has to be narrowed so it survives a reviewer who knows these systems (see §5).

None of this is fatal. With a narrower, measurable gap and an explicit threat model, the project becomes stronger and easier to defend. `literature-review.md` makes those changes.

---

## 2. Factual corrections (matrix vs. source)

Severity: 🔴 changes a conclusion · 🟠 wrong detail a reviewer would catch · 🟡 minor or wording.

| # | Location | Document says | What the source says | Sev. |
|---|---|---|---|---|
| 1 | [2] Findings | Smart contracts consumed "112,833 to 150,400 gas per block" | Fig. 2 shows **22,008–22,032 gas** per block (one transaction each). Fig. 3 shows a transaction using 22,032 gas (limit 33,048). The 112,833–150,400 range appears nowhere in the paper. | 🟠 |
| 2 | [2] Findings | "linear security-to-block relationship reaching 18.2% at 10 blocks" | Fig. 4 plots an undefined "Rate of Security" against number of blocks, and its caption reads "comparing accuracy with variations in location". The metric is never defined or measured. Treat it as non-evidence, not a finding. | 🟠 |
| 3 | [3] Findings | "ANN achieved 93.60% accuracy … slightly outperforming RF, DT, XGBoost" | **93.60% is exactly the majority-class rate: 395 of 422 test samples are class 2.** Fig. 1.4 shows the ANN predicting class 2 for **all 422** samples ("almost exclusively" understates it). All six models sit at the majority-class baseline, so the paper shows no evidence that weather predicts drug category. Table 1.1's precision/recall/F1 are the class-2 row, not overall scores. | 🔴 |
| 4 | [3] Limitation | Confusion matrix "Fig. 1.4/1.7" | The two figures disagree: Fig. 1.4 has 395 correct and 0 off-class-2; Fig. 1.7 has 394 and 1. The text also contradicts the table ("SVM … lowest accuracy ~93.1%", while Table 1.1 gives SVM 93.60%). | 🟡 |
| 5 | [4] Findings | "5–10x space savings" | The paper claims an **80–90% reduction**. Readings: 6 B/op uncompressed → ≈1.4–1.45 B/op (pick-up, Fig. 10) and ≈0.3 B/op (status update, Fig. 11). That is about 4× and 20×, not "5–10×". Use the paper's own phrasing. | 🟡 |
| 6 | [4] Metrics | "Manhattan Distance" as a metric | The arm model uses Manhattan distance, but in the CVRP experiments the paper says it "did not use any common metric"; distances are dataset units. | 🟡 |
| 7 | [5] Method | "adaptive penalty function (p = 10^6)" | The paper uses a **static** penalty coefficient ρ (the exponent is garbled in the PDF). The "adaptive" switching applies to GA/PSO operators, not the penalty. | 🟡 |
| 8 | [6] Dataset | "33 vital, essential, and desirable emergency drugs" | Table II gives parameters for **33 vital + essential** drugs. Desirable drugs are explicitly excluded. | 🟡 |
| 9 | [8] whole row | "Integrated IETF MLS (RFC 9420) … O(log N) key update"; dataset and evaluation "Not reported" | The open-access paper proposes **SKUA**, a key-update aggregation scheme *inspired by* MLS and sender keys, not a full MLS/TreeKEM integration. Key-update cost is **O(N)** messages per service (vs O(N²) conventionally), **not O(log N)**. It **has** an evaluation: a simulation with 40 publishers and 40 subscribers, where notification messages fall from 58→30 (Nt = 10) and 213→40 (Nt = 20). Brokers are semi-honest; a trusted topic manager and key stores are assumed not to collude with them. | 🔴 |
| 10 | [8] Support col. | "Bibliographic record in assign.rtf …" | Internal file name leaked into the document. Remove it. | 🟡 |
| 11 | [9] Method | "Firebase Cloud Messaging … to nurse/housekeeper apps, and Telegram Bot API alerts"; "PHP/MySQL server" | Sec. III-B/D: housekeepers are notified by **FCM**, and Telegram goes to the **Admissions Office/nurse group** after cleaning. Sec. II contradicts this by saying housekeepers get Telegram. The paper's text never names PHP; it says "remote server" and "online database". | 🟠 |
| 12 | Synthesis, Known Evidence (B) | "Telegram Bot API automation reduced … response times by 37.5%" [9] | The measured leg (housekeeper response) was notified by FCM per the implementation section. The gain comes from **automating the discharge trigger**, which removed the nurse-counter relay. It cannot be attributed to Telegram. The comparison is also a historical control (Nov–Dec 2015, n = 25 vs Jan–Feb 2018, n = 108) in one ward. | 🔴 |
| 13 | [1] Support col. | "Section VII Conclusion" | The paper numbers both References and Conclusion as "VII". Cite "Sec. VI (unnumbered table, p. 5)" for the timing data. | 🟡 |

Checked and correct: all other [1] numbers (four task means and SDs, 83.9/16.1% survey); [3] architecture (7–16–32–64–5, 100 epochs) and macro-F1 0.24; [4] hospital dimensions, 51.84 s vs 272.18 s, 19.7% and 41.6%; [5] all simulation numbers and the 63.9%; [6] NaCl thresholds and service targets; [7] datasets, baselines, ε range and ATD ranges (Fig. 5a–b); [9] all outcome numbers including p = 0.000012; [10] pins, thresholds and the alertoff override rule.

---

## 3. Evidence quality and relevance, per study

Relevance is to *your* problem: outpatient, multi-pharmacy, competitive, privacy-sensitive discovery and redistribution.

| Ref | What it actually shows | Evidence strength | Relevance | Recommendation |
|---|---|---|---|---|
| [1] MedMaps | Pharmacist-maintained stock in Firebase; 20-user timing test on undefined tasks | Weak (usability only, no search-outcome measure) | **High:** closest direct baseline (centralized, manual-update directory) | Keep as baseline architecture |
| [2] Blockchain DApp | Full stock name/qty/price written to a shared ledger (Alg. Step 3.2.2); local Ganache demo | Very weak (no defined metric, single node) | **High as a counter-example:** it maximizes inventory exposure | Keep, reframe as "maximal exposure" baseline |
| [3] Pharmatrack | Classifier no better than predicting the majority class | None for its main claim | Low–medium: mentions inter-pharmacy collaboration but never describes or evaluates it | Keep only as a cautionary example, or replace |
| [4] Flexit | Message compression and route planning inside robotic hospital cabinets | Moderate (benchmarks, but tested in-house) | **Low:** single-site robotics; message size is not your bottleneck | Replace if you can |
| [5] GA-PSO | Simulation on three synthetic demand distributions plus one unspecified hospital deployment | **Weak/questionable** (see below) | Medium (expiry-aware inventory) | Keep but stop leaning on it; never your "best-supported" evidence |
| [6] ED DSS | Analytic (s,Q)/hybrid parameters for 33 drugs; no before/after data | Weak (no outcome measured) | Medium (shortage/expiry policy vocabulary: VED, safety stock) | Keep |
| [7] CANOE | Geo-I task allocation with bounded noise; privacy costs travel distance | **Strong** (proofs plus two real datasets) | **High:** the location-privacy and utility-cost model you need | Keep, and use it more precisely (see §4.3) |
| [8] SKUA | Broker-blind pub/sub with aggregated key updates; simulation only | Moderate (simulation, no implementation) | High as a design pattern; it also exposes a Telegram problem (§4.4) | Keep, rewrite the row |
| [9] NFC discharge | Automating a trigger plus push notifications cut staff response time in one ward | Weak–moderate (historical control, single site, t-test on skewed and censored durations) | Medium: the only real-world response-time evidence you have | Keep, attribute correctly |
| [10] IoT alarm | Telegram bot can trigger/stop a siren; truth tables only | Very weak (no latency or reliability data) | Low | Replace if you can |

**Credibility problems in [5] that a reviewer will spot:**
- The abstract reports a 39.3% cost reduction, a 1.3% stock-out rate and 0.6% shelf-life loss. **None of these numbers appear in the results**, which report 17.1% and "<3%".
- The introduction says LSTM forecasting is integrated; the method never describes it.
- The paper announces "four comparison methods" and lists three.
- Assumption 1 is normally distributed demand, yet two of the three test items use Poisson and geometric demand.
- The 63.9% near-expiry reduction is one clause in the conclusion: no hospital name, no period, no baseline, no sample size.
- A title search for two of its references ([1] and [5] in its list) found no matching publication. Check the others before relying on this paper at all.

---

## 4. Argument-level problems

### 4.1 The "best-supported claim" is not supported

> "combining algorithmic expiry optimization with Telegram Bot pub/sub messaging significantly reduces response latency and medication waste [5], [8], [9]"

- No reviewed study combines optimization with messaging. You would be combining evidence across unrelated settings (hospital inventory, IoT pub/sub, bed cleaning).
- [5] is weak (§3), [8] had not been read, and [9] does not isolate Telegram (§2 #12).
- **What the evidence actually supports:** (a) replacing a manual relay step with an automated push notification can shorten staff response time in a clinical workflow, from one ward with a historical control [9]; (b) location-privacy mechanisms have a measurable utility cost. In [7], CANOE's average travel distance is roughly 1.3–1.8× that of the non-private version, depending on ε and dataset (read from Fig. 5a–b). Claim (b) is the one most useful to your design.

### 4.2 "Privacy-preserving" has no threat model

The paper needs one paragraph naming **assets, parties and adversaries**. At minimum:

| Asset | Owner | Who could learn it in your design |
|---|---|---|
| Stock level / price of drug X | Pharmacy | Router operator (sees all replies); patient (sees "yes"); **competitors posing as patients (probing attack)** |
| Patient's need for drug X (health data) | Patient | **Every pharmacy in the broadcast radius**; router; Telegram |
| Patient's location | Patient | Router; pharmacies (if exact location is sent) |
| Who is offloading near-expiry stock | Pharmacy | Router; buyer at handover |

Consequences you need to address in the text:
- **"Zero-inventory-exposure" is false as written.** A "yes" reveals availability. Repeated queries let a competitor map a rival's stock over time. Reword to "minimal inventory exposure" and make leakage a measured outcome (e.g., how much of a pharmacy's stock an adversary can infer after *q* queries).
- **Reverse broadcast moves the privacy cost onto the patient.** A centralized directory learns one query; a broadcast tells *N* pharmacies that someone nearby needs, for example, an antiretroviral. Consider coarse location (cell or district, which is where [7] fits), stripping identity, and batching.
- **Anonymity in B2B redistribution ends at physical handover.** State what stays anonymous (pre-agreement listing and negotiation) and what cannot (the transfer itself).

### 4.3 [7] is cited for the wrong thing

Geo-indistinguishability protects *locations*, not *inventory*. In CANOE, task locations are public and worker locations are private. In your setting pharmacy locations are public and the **patient's** location is the private one, so the patient plays the CANOE "worker". That makes [7] directly useful for protecting the patient's query location, and irrelevant to inventory secrecy. Say so explicitly.

### 4.4 Telegram contradicts the privacy framing

Telegram bots use ordinary cloud chats. Those are protected only by client–server encryption, so Telegram's servers can read bot traffic; end-to-end encryption exists only in Secret Chats, which bots cannot join. Citing [8] (E2EE pub/sub with blind brokers) next to a Telegram-based design invites the question "so Telegram sees everything?". Options:
- Treat Telegram as a **notification-only** channel that carries an opaque request ID, with the drug name and responses handled in your own web endpoint over TLS; or
- State plainly that Telegram (and your router) is a trusted or honest-but-curious party, and justify that choice by adoption cost.

Either way, put it in the assumptions.

### 4.5 The context claims about Iraq are uncited

"Independent community pharmacies in regions like Iraq refuse to upload proprietary stock quantities…" is the premise of the whole paper, and it has no citation. None of [1]–[10] studies Iraq. You need either published evidence or **your own formative study**: a short survey or interviews with pharmacists in your pilot area, asking whether they would share quantities, whether their POS can export stock, and how they handle "do you have X?" today. That study would also give you the baseline for your evaluation.

### 4.6 Two problems in one paper

Locating scarce drugs (patient → pharmacy, minutes, urgent) and redistributing near-expiry stock (pharmacy → pharmacy, days, commercial) have different users, metrics and regulation. Reviewers may see this as two half-papers. Either make discovery the main contribution with redistribution as a secondary module and evaluation, or argue explicitly why one mechanism serves both. The rewrite takes the first route and flags it.

### 4.7 Missing assumptions and design risks

The four listed assumptions are good. Add:
- **Adversarial participants:** whether probing competitors and fake reservations are in or out of scope.
- **Notification fatigue at scale:** load per pharmacy grows with query rate × broadcast radius. Your 5 km radius needs justification from pharmacy density.
- **Regulatory permissibility:** whether inter-pharmacy transfer or sale of near-expiry stock is allowed in Iraq / the Kurdistan Region. PharmaSwap had to work with regulators because redistribution was initially not allowed. Some jurisdictions also restrict pharmacies from advertising prescription-medicine availability.
- **Router trust:** whether the operator is trusted, honest-but-curious, or removed (e.g., via [8]-style blind brokering).

### 4.8 Baselines and metrics are not operationalised

"Traditional manual searches" should be defined. In practice the baseline is probably **phone-calling pharmacies** or walking between them. Define each metric before building: discovery latency (query → first confirmed "yes"), fill rate, pharmacist response rate and time, reservation honour rate, leakage, near-expiry value recovered.

---

## 5. Literature coverage

The ten-study IEEE-only set was a course constraint. For a paper it is too narrow, and it misses directly competing work. These leads came from a quick search. **Read each one before citing it.**

**Prior art that narrows your novelty claim (must address):**
- **PharmZap** (UK app): its "ZAP" feature messages multiple nearby pharmacies at once to ask whether an item is in stock. Functionally this is a reverse broadcast. Your contribution must go beyond "broadcast a query" (privacy model, reservation, evaluation).
- **ApoApp** (Austria): about 1,000 of 1,400+ pharmacies opted in to share stock, updated automatically from their systems every ten minutes. This counters any universal claim that pharmacies "refuse" to share or "cannot" sync. Restrict your claim to settings without POS integration or with low trust.
- **PharmaSwap** (Netherlands): an online platform where pharmacies and wholesalers sell near-expiry medication at a discount. It reports 836 of 2,000 Dutch pharmacies connected and that regulation had to be negotiated. This is direct prior art for your redistribution module.
- **MEDLOC** (arXiv:1812.01499): patient–pharmacy availability communication app. Check whether it uses a query/response model.

**Evidence base for the problem:**
- Mureyi et al., scoping review on consumer access to medicine price and availability information (PMC9413504). It frames missing availability information as a market failure and notes regulatory limits on pharmacies broadcasting prescription-drug details.
- Predictors of medicine redistribution at public facilities, KwaZulu-Natal (BMC Health Serv. Res., 2023, doi:10.1186/s12913-023-10096-4). Quantifies stockouts, overstock and expiry, and finds redistribution driven mainly by overstock and short-dated stock.
- Iraq: pharmacy services in Erbil public hospitals (Iran J Pharm Res 2025, e162251) reports frequent drug shortages. Work on substandard and falsified medicines in Iraq (Pharmaceutical Medicine 35(3), 2021) links them partly to unavailability of registered medicines. Neither covers private community-pharmacy stock sharing, which is why §4.5 recommends your own formative study.

**Technical foundations you cite implicitly but should cite directly:**
- Andrés et al., "Geo-indistinguishability," ACM CCS 2013: the original definition [7] builds on.
- RFC 9420 (MLS), if you keep the MLS framing.
- Private information retrieval / private set intersection, as the "strong cryptographic" alternative you are choosing *not* to use. Reviewers will ask why.
- Telegram's MTProto documentation, for the cloud-chat vs secret-chat distinction in §4.4.

---

## 6. Presentation issues

- **References:** EndNote artifacts ("23-24 May 2017 2017", "\[1-10\]" bookmark link). [2] authors appear as "D. A, S. V, …" in the list but "D. Abisha, …" in the matrix. Pick the IEEE Xplore rendering and use it in both places.
- **Matrix format:** five-column tables with long cells do not render well in Markdown or two-column IEEE layouts. The rewrite uses a compact summary table plus one card per study.
- **Terminology:** define "reverse broadcast" on first use (consumer-initiated, pharmacy-answered availability query; related to request-for-quotation and query flooding). "Decentralized pharmacy networks" is ambiguous because your system has a central router. "Decentralized" describes the market, not the architecture. Consider a title such as *Privacy-Aware Query Broadcasting for Locating Scarce Medicines among Independent Pharmacies*.
- **Tone:** phrases like "the exact gap our architecture resolves" assert the result before the study. Use "addresses" or "aims to test".

---

## 7. What changed in `literature-review.md`

- Corrected all 🔴/🟠 items in §2 and most 🟡 items.
- Replaced the [8] row using the paper itself.
- Added a scope and method statement, definitions, and a threat model.
- Converted the matrix to a summary table plus one card per study, each with an evidence and relevance rating.
- Rewrote the synthesis (≈300 words) around what the evidence supports, with a defensible "best-supported claim".
- Narrowed the gap to measurable unknowns and named the prior art.
- Rewrote problem definition A–E and the problem statement; added research questions, baselines and metrics; expanded the assumptions from 4 to 8.
- Added a "related systems to read" section, clearly marked as not yet reviewed.
- Cleaned and standardised references, with BibTeX in `references.bib`.

---

## 8. Open items for the authors

*Status updated 2026-12-23.*


- [ ] Read [8] in full and confirm the SKUA numbers in the card
- [x] Decide the Telegram trust stance (§4.4) and update Assumption A6 — decided in SRS D-03 (standard mode without patient data; minimal mode per pharmacy); A6 updated
- [ ] Decide whether [4] and [10] stay or get replaced (course rules permitting)
- [ ] Run or plan the formative pharmacist survey (§4.5); replace the `[evidence needed]` markers — planned and collection in progress (Chapter 3 §3.3); markers stay until results are in
- [ ] Check the remaining references in [5] before citing it
- [ ] Read PharmZap, ApoApp, PharmaSwap and MEDLOC sources and write the "Positioning" paragraph
- [ ] Confirm Iraqi / KRI regulation on inter-pharmacy transfer of near-expiry stock
- [x] Justify the 5 km radius and 2 h hold from local data, or make them experimental variables — both are configurable defaults (SRS `P-01`, `P-04`); the hold is set by the survey decision rule in Chapter 3 §3.3.3, and the radius is checked against density (SRS TBD-12)
- [ ] Confirm the Xplore author rendering for [2]
