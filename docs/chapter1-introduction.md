# Chapter 1: Introduction

## 1.1 Background and Significance

When a patient's usual pharmacy does not have a prescribed medicine, the patient must search further, usually by phoning or visiting other pharmacies one at a time. This search costs time, fuel and money [@hamid2017medmaps]. Reliable information about where a medicine is available is itself a condition for access. A scoping review of 26 medicine-access frameworks and four information interventions identified eight factors that help consumers obtain reliable availability and price information, and treated that information as an enabler of "last-mile" access [@mureyi2022consumers].

Shortages and waste exist side by side. In a study of public facilities in one South African district, stock-outs affected 85.6% of medicines while overstocking affected 50.6% and expiry-related wastage 15.2%. Overstock, short-dated and expired stock explained 68% of redistribution transactions to other facilities (r² = 0.68) [@mabizela2023redistribution]. In other words, the medicine one facility lacks is often sitting unused, and close to expiry, at another. In the Kurdistan Region of Iraq, pharmacy heads interviewed in public hospitals in Erbil reported frequent drug shortages among the difficulties of running pharmacy services [@kamal2025erbil]. Comparable published evidence for private community pharmacies in Sulaymaniyah was not found. Section 1.2 returns to this point.

Pharmacy-locator apps try to shorten the patient's search by having pharmacies publish their stock, either to a central database [@hamid2017medmaps] or to a shared blockchain ledger [@abisha2023blockchain]. Research on expiry-aware inventory addresses waste, but within single hospitals [@wang2025gapso; @benchihaoui2019dss], not across independent, competing community pharmacies.

This report addresses both problems for independent community pharmacies in Iraq, beginning with a pilot in the city of Sulaymaniyah in the Kurdistan Region. The proposed platform, called Dawa, reverses the usual locator design. The patient sends one request, the platform forwards it to nearby open pharmacies, and only pharmacies that hold the medicine answer, with one tap in Telegram or on a web page. Pharmacies never publish their stock. A secondary module lets pharmacies offer near-expiry stock to one another anonymously until both sides agree.

The work is significant in three ways:

1. **For patients**, it targets the time and effort spent searching for scarce and chronic-disease medicines.
2. **For pharmacies**, it offers a channel that needs no stock software and does not expose stock to competitors, plus a way to recover value from near-expiry stock.
3. **For research**, it provides the first measured evidence, to the authors' knowledge, on how much a query–response design reveals about a pharmacy's stock, and on how pharmacists in a low-integration market respond to such queries.

## 1.2 Research Gap

Every multi-pharmacy discovery system in the reviewed literature assumes that pharmacies disclose their stock in advance. In one, a pharmacist updates a central store by hand [@hamid2017medmaps]. In the other, name, quantity and price are written to a ledger that every participant can read [@abisha2023blockchain]. Neither system was evaluated on whether patients actually found medicines faster. Privacy research offers mechanisms that protect a requester's location [@zhang2023canoe] and that keep message content hidden from an intermediary broker [@ueda2024pubsubmls], but none protects commercial inventory.

Deployed services already do parts of this outside the academic literature. One app sends a single question to several nearby pharmacies at once [@pharmzap]. Another shows stock automatically for pharmacies that have integrated systems and agree to share [@apoapp]. A third lets pharmacies trade near-expiry stock with each other [@pharmaswap]. Broadcasting a query is therefore not new. The unresolved issue is narrower. No published study has:

1. **Bounded inventory leakage.** Defined, limited and measured how much a query–response design reveals about a pharmacy's stock, to the platform operator or to a competitor posing as a patient, while also protecting the patient's query and location.
2. **Field evidence in low-integration markets.** Reported how often and how fast pharmacists answer such queries, and whether they honour reservations, among independent pharmacies without automated stock systems. The only field evidence on automated notification in the reviewed studies comes from a single hospital ward [@phua2018nfc]. Published shortage evidence from the Kurdistan Region concerns public hospitals [@kamal2025erbil], not community pharmacies.
3. **Redistribution among competitors.** Evaluated near-expiry redistribution between competing independent pharmacies. Existing evidence concerns public facilities under one administration [@mabizela2023redistribution] or trading platforms in integrated markets [@pharmaswap]. Among competitors, anonymity until both sides agree may decide whether they take part.

A formative survey of pharmacies in Sulaymaniyah is under way to check whether the pilot area matches this description (Chapter 3, Section 3.3).

## 1.3 Problem Statement

In Iraq, patients who need a scarce medicine usually search by phoning or visiting independent pharmacies one by one, while slow-moving stock expires unseen on other pharmacies' shelves. Existing locators require pharmacies to publish their stock to a central database or a shared ledger [@hamid2017medmaps; @abisha2023blockchain], which competing pharmacies without stock software may be unwilling or unable to do. Privacy techniques can hide a requester's location or a message's content [@zhang2023canoe; @ueda2024pubsubmls], but none has been applied to commercial inventory.

It is therefore unknown whether a query–response ("reverse-broadcast") design can locate medicines and match near-expiry stock quickly and reliably enough to be useful, while limiting what it reveals about each pharmacy's stock. This matters because searching costs patients time, fuel and money [@hamid2017medmaps], availability information is a condition for access [@mureyi2022consumers], and expired stock is a direct loss to pharmacies [@wang2025gapso; @mabizela2023redistribution].

Leakage to the platform operator is limited by design, through data minimisation, retention limits and access rules. The quantitative leakage study (SQ3) focuses on the stronger practical threat: a competitor who poses as a patient and probes the platform.

## 1.4 Research Aim

To design, implement and evaluate a privacy-aware reverse-broadcast platform that helps patients locate scarce medicines, and helps independent pharmacies redistribute near-expiry stock, without requiring pharmacies to publish their inventory.

## 1.5 Research Questions

**Main research question (MRQ).** To what extent can a privacy-aware reverse-broadcast platform connect patients and independent community pharmacies to scarce and near-expiry medicines without requiring pharmacies to publish their inventory?

**Sub-questions.**

1. **SQ1 (discovery performance).** How does reverse broadcast compare with phone-based search in the time taken to find a medicine and in the share of searches that succeed?
2. **SQ2 (participation reliability).** How reliably do pharmacies take part, in terms of answering requests, honouring reservations and using near-expiry listings?
3. **SQ3 (inventory leakage).** How much stock information can a probing adversary infer from the platform, and how much do its built-in abuse controls reduce this?

These questions consolidate the five research questions of the project's extended literature review: SQ1 covers RQ1, SQ2 covers RQ2, RQ3 and RQ5, and SQ3 covers RQ4.

## 1.6 Research Objectives

1. **O1 (answers SQ1).** Implement the discovery and reservation functions in the project's Software Requirements Specification (SRS). Compare them with phone-based search in a pilot with at least 15 pharmacies and 100 paired search tasks, each searched once by phone and once through the platform. Report the median time to first confirmed availability (capped at 60 min) and the fill rate.
2. **O2 (answers SQ2).** Measure pharmacy participation over a four-week pilot: response rate, median response time, reservation honour rate, and the number of near-expiry listings and completed transfers, reported week by week, against the SRS target of a 60% response rate.
3. **O3 (answers SQ3).** Quantify inventory leakage by simulating at least three probing strategies at pilot-scale request volumes. Report the share of a target pharmacy's stock correctly inferred per 100 queries, beyond what a guess based only on product popularity achieves, with and without the abuse controls.

Table 1.1 links each question to its objective, method and measurable metric.

**Table 1.1.** Alignment of research questions, objectives, methods and evaluation metrics.

| Question | Objective | Method | Evaluation metric (unit) |
| --- | --- | --- | --- |
| SQ1: Discovery performance | O1 | Pre-pilot Monte Carlo estimate; then field pilot with paired search tasks (same medicine searched by phone and through the platform); timestamps from system logs and search diaries | Median time to first confirmed availability (min, capped at 60); fill rate (% of tasks); Hodges–Lehmann paired difference (min); Wilcoxon signed-rank test |
| SQ2: Participation reliability | O2 | Four-week pilot with event logging; formative and exit surveys of pharmacists; pre-pilot load analysis | Response rate (%); median response time (min); honour rate (%); near-expiry listings and transfers (count per week); weekly trend (odds ratio per week) |
| SQ3: Inventory leakage | O3 | Offline simulation: synthetic stock, three probing strategies, three control levels, six query budgets, 200 runs per cell | Recall of inferred stock; excess leakage ΔL over a prior-only adversary (percentage points); reduction from controls (%); share of honest requests rejected (%) |
| MRQ: Overall | O1–O3 | Combine pilot and simulation results; weigh discovery benefit against leakage | Whether O1–O3 are met; trade-off between discovery time and leakage at the chosen settings |

## 1.7 Research Scope

**In scope.**

- **Setting.** Independent community pharmacies in Sulaymaniyah, Kurdistan Region of Iraq, with a default search radius of 5 km (SRS parameter `P-01`). Wider deployment in Iraq, and later abroad, is a goal for after the study and is discussed only as future work.
- **System.** The patient web application (a progressive web app), the pharmacist responder (Telegram bot and web page), a time-limited reservation hold (default 2 h, `P-04`), abuse controls, and an anonymous-until-agreement near-expiry module behind a feature flag. Discovery is the primary contribution; redistribution is secondary.
- **Evaluation.** This report presents the pre-pilot evaluation: a Monte Carlo estimate for SQ1, the full SQ3 leakage simulation, and analytical checks of location privacy and notification load (Chapter 4). The four-week field pilot that supplies the measured answers to SQ1 and SQ2 follows the protocol in Chapter 3.

**Out of scope.** Payments, delivery, prescription verification, integration with pharmacy point-of-sale systems, rural and sparsely served areas, and any claim about the legality of inter-pharmacy trade, which must be confirmed with the Kurdistan Region's health authority and pharmacists' syndicate before the redistribution module is enabled.

## 1.8 Organisation of the Report

Chapter 2 reviews and critically compares ten studies on medicine discovery, inventory management, privacy-preserving communication and automated notification, together with three deployed systems, and derives the method from the comparison. Chapter 3 sets out the materials, procedure, data and analysis, including the methodology flowchart. Chapter 4 presents the pre-pilot results, compares them with earlier studies, states the limitations and answers the research questions as far as the current evidence allows.
