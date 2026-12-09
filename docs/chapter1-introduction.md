# Introduction

## 1. Background

When a patient's usual pharmacy does not have a prescribed medicine, the patient must search further, usually by phoning or visiting other pharmacies one at a time. Pharmacy-locator apps try to shorten this search by having pharmacies publish their stock, either to a central database [@hamid2017] or to a shared blockchain ledger [@abisha2023]. Meanwhile, slow-moving stock expires on pharmacy shelves. Research on expiry-aware inventory addresses this within single hospitals [@wang2025; @benchihaoui2019], but not across independent, competing community pharmacies.

This report addresses both problems for independent community pharmacies in Iraq. The two problems are linked: a medicine that one pharmacy cannot supply may be close to expiry on another pharmacy's shelf nearby.

## 2. Research Gap

Every multi-pharmacy discovery system reviewed assumes that pharmacies disclose their stock in advance. In one, a pharmacist updates a central store by hand [@hamid2017]. In the other, name, quantity and price are written to a ledger that every participant can read [@abisha2023]. Neither system was evaluated on whether patients actually found medicines faster. Privacy research offers mechanisms that protect a requester's location [@zhang2023] and that keep message content hidden from an intermediary broker [@ueda2024], but none protects commercial inventory.

Deployed services already do parts of this outside the academic literature. One app sends a single question to several nearby pharmacies at once [@pharmzap]. Another shows stock automatically for pharmacies that have integrated systems and agree to share [@apoapp]. A third lets pharmacies trade near-expiry stock with each other [@pharmaswap]. Broadcasting a query is therefore not new. The unresolved issue is narrower. No published study has:

1. **Bounded inventory leakage.** Defined, limited and measured how much a query–response design reveals about a pharmacy's stock, to the platform operator or to a competitor posing as a patient, while also protecting the patient's query and location.
2. **Field evidence in low-integration markets.** Reported how often and how fast pharmacists answer such queries, and whether they honour reservations, among independent pharmacies without automated stock systems. The only field evidence on automated notification in the reviewed studies comes from a single hospital ward [@phua2018].
3. **Redistribution among competitors.** Evaluated near-expiry redistribution between competing independent pharmacies, where anonymity until both sides agree may decide whether they take part.

A formative pharmacy survey will check whether community pharmacies in the pilot area match this description.

## 3. Problem Statement

In Iraq, patients who need a scarce medicine usually search by phoning or visiting independent pharmacies one by one, while slow-moving stock expires unseen on other pharmacies' shelves. Existing locators require pharmacies to publish their stock to a central database or shared ledger [@hamid2017; @abisha2023], which competing pharmacies without stock software may be unwilling or unable to do. Privacy techniques can hide a requester's location or a message's content [@zhang2023; @ueda2024], but none has been applied to commercial inventory. It is therefore unknown whether a query–response ("reverse-broadcast") design can locate medicines and match near-expiry stock quickly and reliably enough to be useful, while limiting what it reveals about each pharmacy's stock. This matters because searching costs patients time, fuel and money [@hamid2017], and expired stock is a direct loss to pharmacies [@wang2025]. The study designs, builds and pilots such a platform among community pharmacies in one Iraqi city, within a 5 km search radius, with redistribution as a secondary module.

## 4. Research Questions

**Main research question (MRQ).** To what extent can a privacy-aware reverse-broadcast platform connect patients and independent community pharmacies to scarce and near-expiry medicines without requiring pharmacies to publish their inventory?

**Sub-questions.**

1. **SQ1.** How does reverse broadcast compare with phone-based search in the time taken to find a medicine and in the share of searches that succeed?
2. **SQ2.** How reliably do pharmacies take part during a pilot, in terms of answering requests, honouring reservations and using near-expiry listings?
3. **SQ3.** How much stock information can a probing adversary infer from the platform, and how much do its built-in abuse controls reduce this?

These questions consolidate research questions RQ1–RQ5 of the literature review: SQ1 covers RQ1, SQ2 covers RQ2, RQ3 and RQ5, and SQ3 covers RQ4.

## 5. Aim and Objectives

**Aim.** To design, implement and evaluate a privacy-aware reverse-broadcast platform that helps patients locate scarce medicines, and helps independent pharmacies redistribute near-expiry stock, without requiring pharmacies to publish their inventory.

**Objectives.**

1. **O1.** Implement the discovery and reservation functions in the project's Software Requirements Specification. Compare them with phone-based search in a pilot with at least 15 pharmacies and 100 patient requests, reporting median time to first confirmed availability and fill rate.
2. **O2.** Measure pharmacy participation over a four-week pilot: response rate, median response time, reservation honour rate, and the number of near-expiry listings and completed transfers, reported week by week.
3. **O3.** Quantify inventory leakage by simulating at least three probing strategies at pilot-scale request volumes. Report the share of a target pharmacy's stock correctly inferred per 100 queries, with and without the abuse controls.

## 6. Alignment of Questions, Objectives, Methods and Metrics

| Question | Objective | Proposed method | Evaluation metric |
| --- | --- | --- | --- |
| SQ1 — Discovery performance | O1 | Build the platform from the SRS. Run a field pilot with paired search tasks: the same medicine lists are searched by phone and through the platform. Collect timestamps from system logs and search diaries. | Median minutes from request to first confirmed availability; fill rate (% of requests with at least one confirmed availability); Wilcoxon signed-rank test on paired times |
| SQ2 — Participation reliability | O2 | Four-week pilot with event logging; formative and exit surveys of pharmacists | Response rate (%); median response time (min); reservation honour rate (%); near-expiry listings, matches and units transferred; week-on-week trend |
| SQ3 — Inventory leakage | O3 | Offline simulation with the leakage evaluation tool: synthetic pharmacy stock, pilot-scale query volumes, at least three probing strategies, abuse controls on and off | Fraction of the target pharmacy's stock correctly inferred against number of queries; percentage reduction with controls; precision and recall of inferred stock |
| MRQ — Overall | O1–O3 | Combine the pilot and simulation results; weigh discovery benefit against leakage | Whether O1–O3 are met; the trade-off between discovery latency and leakage at the chosen settings |

## 7. Organisation of the Report

Chapter 2 reviews the literature that establishes this gap. It compares ten studies on medicine discovery, inventory management, privacy-preserving communication and automated notification, and sets out the threat model behind the design. Later chapters present the requirements, design, implementation and evaluation of the platform.
