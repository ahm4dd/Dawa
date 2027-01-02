# Software Architecture Document

## Dawa — Privacy-Aware Medicine Discovery and Near-Expiry Redistribution Platform

| Field | Value |
|---|---|
| Document ID | `SAD-DAWA` |
| Version | 0.5.33 (draft for supervisor review) |
| Status | Draft |
| Date | 2027-01-01 |
| Authors | Ahmed Emad Tariq · Lawand Bestoon Taha |
| Supervisor | Dr. Bestoon Hussien |
| Realises | `SRS-DAWA` v0.7.15 ([SRS.md](SRS.md)) |
| Standards followed | ISO/IEC/IEEE 42010:2022 (architecture description: stakeholders, concerns, viewpoints); arc42 template structure; C4 model (context, container, component); SEI Attribute-Driven Design 3.0 and ATAM (quality attribute scenarios, utility tree, risks, sensitivity points, trade-offs); MADR 4 (Architecture Decision Records); OWASP ASVS 5.0.0; STRIDE and LINDDUN threat modelling |

### Revision history

| Version | Date | Author(s) | Change |
|---|---|---|---|
| 0.1.0 | 2026-12-09 | A. E. Tariq, L. B. Taha | Initial complete draft: drivers, views, stack, data, security, privacy, quality analysis, evaluation, ADR-0001…0018 |
| 0.1.1 | 2026-12-23 | A. E. Tariq, L. B. Taha | Realigned with SRS v0.2.0: CR-01…CR-11 marked as applied; pilot volume assumption (AA-1) corrected; operator-side leakage added as R-13; closure messages no longer reveal whether a request was reserved; document links repaired |
| 0.1.2 | 2026-12-24 | A. E. Tariq, L. B. Taha | Observability made precise (ADR-0019): server-generated trace IDs, trace propagation through jobs, `NOTIFY` and Telegram callbacks; telemetry content policy (no secrets, medicine or pharmacy identifiers); Collector and backend criteria; Sentry for errors only; telemetry retention `P-60`; `LISTEN` heartbeat; telemetry added to §14.2, threats T-12/T-23 and risks R-13/R-14; CR-12 |
| 0.2.0 | 2026-12-25 | A. E. Tariq, L. B. Taha | Design review, CR-13…CR-24. Staff Web Push first, Telegram optional (ADR-0020); sign-in codes by WhatsApp or SMS, passkeys, account recovery (ADR-0021). Corrected: failed holds after expiry, quantity balance on ended listings, lock order for recalls and suspensions, audit deletion role, audit pseudonym keys (ADR-0016), server requests to push endpoints. New risks R-15…R-20, scenarios QS-21…QS-23, threats T-24…T-26; roadmap reordered; launch gates moved to SRS §12.5 |
| 0.3.0 | 2026-12-25 | A. E. Tariq, L. B. Taha | Roadmap rebuilt around the release plan in SRS Appendix F: small prototype, reduced pilot in 16 weeks, two measured pilot weeks; §20.2 lists which containers and services the pilot leaves out (CR-25…CR-27) |
| 0.3.1 | 2026-12-26 | A. E. Tariq, L. B. Taha | Toolchain (ADR-0022) and prototype folder with embedded PostgreSQL (ADR-0023); CR-28 |
| 0.3.2 | 2026-12-26 | A. E. Tariq, L. B. Taha | §20.1 lists where the prototype differs from this architecture; CR-29 |
| 0.3.3 | 2026-12-26 | A. E. Tariq | §20.1 follows the larger prototype; CR-30, agreed by both authors on 2026-12-26 |
| 0.3.4 | 2026-12-26 | A. E. Tariq | One live stream for all pages of a browser (§11.1, §11.7); §20.1 with notices; CR-31 |
| 0.4.0 | 2026-12-26 | A. E. Tariq, L. B. Taha | The prototype stage ends; the code moves to the root (ADR-0023) and Phase 1 starts early (§20.1); CR-32 |
| 0.4.1 | 2026-12-26 | A. E. Tariq, L. B. Taha | The catalogue comes from the national master list, with search and controlled medicines in the database (ADR-0024, §20.1); CR-33 |
| 0.4.2 | 2026-12-26 | A. E. Tariq | Sign-in and roles with the official NestJS packages (ADR-0025, §7.2, §7.3, §8.2, §8.3, §11.1, §13.6); CR-34. A. E. Tariq decided to merge before both authors had read it. L. B. Taha has not confirmed it yet, and both still have to read the code before anybody real uses it (NFR-ORG-12) |
| 0.4.3 | 2026-12-26 | A. E. Tariq | Licences and suspension of pharmacies (§7.2, §20.1). A. E. Tariq reports that L. B. Taha agrees to CR-34; both still have to read the code of sign-in and audit (NFR-ORG-12) |
| 0.4.4 | 2026-12-27 | A. E. Tariq | Opening hours: the calendar is a function of the database, not a service (§10.3, §16.3), because a constraint has to judge in the same way as the application. §20.1 updated |
| 0.5.0 | 2026-12-27 | A. E. Tariq | The complete application is built before the pilot, trading last and switched off (§20.1…20.3, R-16); CR-35. Typed medicine names (ADR-0026, §10.3, §13.8, §14.1); CR-36. Parameters are read, not cached (§10.7) |
| 0.5.1 | 2026-12-27 | A. E. Tariq | Search by brands and other names (ADR-0027): §10.3, §10.6, §20.1 |
| 0.5.2 | 2026-12-27 | A. E. Tariq | Results in groups of the same content (`product.family`, ADR-0027): §10.6, §11.1 |
| 0.5.3 | 2026-12-27 | A. E. Tariq | Several medicines in one request: place of a line, reference, and when an offer was first shown (§10.2, §10.3); a request follows from its reservations (§9.5) |
| 0.5.4 | 2026-12-27 | A. E. Tariq | Folders of a module and of the repository as they are, policies in one place, and why the pharmacy may be locked before a reservation (§7.4, §10.5, §17.1). No decision changes |
| 0.5.5 | 2026-12-27 | A. E. Tariq | The server checks its answers always, and not only in tests (§11.1) |
| 0.5.6 | 2026-12-27 | A. E. Tariq | §20.1 says what the logs do not have yet. No decision changes |
| 0.5.7 | 2026-12-27 | A. E. Tariq | The OpenAPI document is made from the code (§11.1) |
| 0.5.8 | 2026-12-27 | A. E. Tariq | §7.4 has the names of the code. §10.5: the application sets the isolation level itself. No decision changes |
| 0.5.9 | 2026-12-27 | A. E. Tariq | §20.1 says which security headers of §13.8 are missing, and why styles in the page are still allowed |
| 0.5.10 | 2026-12-27 | A. E. Tariq | §17.4 says which automated checks exist |
| 0.5.11 | 2026-12-27 | A. E. Tariq | Editorial sync: aligned SRS version references to v0.6.3 (§1.2, header, Appendix B), updated §1.4 diagram and §21.7 ADR count to ADR-0001…0028, added ADR-0028 to §22 log. No decision changes |
| 0.5.12 | 2026-12-27 | A. E. Tariq | The server sends the code of an error, and the web app has the texts (§9, §11.1, §16.1, ADR-0014). A. E. Tariq confirmed this for both authors |
| 0.5.13 | 2026-12-27 | A. E. Tariq | §17.3 says how much of the code the tests reach, and what CI asks for. No decision changes |
| 0.5.14 | 2026-12-27 | A. E. Tariq | Typed medicine names are built (ADR-0026): what the database checks (§10.3), what is still missing (§20.1) |
| 0.5.15 | 2026-12-27 | A. E. Tariq | A pharmacy can answer with only some of the packs (§10.3, INV-05). No decision changes |
| 0.5.16 | 2026-12-27 | A. E. Tariq | A pharmacy can cancel what it has set aside, and record at the counter that it was not handed over (§20.1). No decision changes |
| 0.5.17 | 2026-12-28 | A. E. Tariq | Reservations end on time (§20.1, ADR-0006). No decision changes |
| 0.5.18 | 2027-01-01 | A. E. Tariq | A device that gets alerts belongs to the account of the person, not to a membership (§7.1, §11.4, CR-37). CR-38 and CR-39 recorded |
| 0.5.19 | 2027-01-01 | A. E. Tariq | The first part of Web Push is built: devices of staff, a test alert and its receipt (§11.1, §11.4, §13.4, issue 224). Nothing is sent for requests or reservations yet |
| 0.5.20 | 2027-01-01 | A. E. Tariq | Staff search the closed requests of their pharmacy (FR-RSP-015, §11.1, issue 221) |
| 0.5.21 | 2027-01-01 | A. E. Tariq | Alerts for requests and reservations on a locked phone (§11.4, issue 228). Notification may ask Pharmacy, Discovery and Reservation, and nobody may ask it (§7.3) |
| 0.5.22 | 2027-01-01 | A. E. Tariq | The numbers of a pharmacy, switched off during the study (FR-PHA-040, §11.1, CR-39, issue 218) |
| 0.5.23 | 2027-01-01 | A. E. Tariq | Limits and times are changed on a page (FR-ADM-020…022, §11.1, issue 233) |
| 0.5.24 | 2027-01-01 | A. E. Tariq | Administrators look at typed names and block them (FR-CAT-021, §10.3, §11.1, §20.1, issue 239) |
| 0.5.25 | 2027-01-01 | A. E. Tariq | Administrators record recalls, and pharmacies are warned at the medicine (FR-ADM-040, FR-ADM-042, §10.3, §11.1, §20.1, issue 243) |
| 0.5.26 | 2027-01-02 | A. E. Tariq | A recall rings at the pharmacies that hold the medicine, somebody confirms that the packs were checked before they are handed over, and patients read it. What is recalled entirely stays at the pharmacy (FR-ADM-044, CR-40, §9.6, §10.3, §10.5, §11.1, §20.1, issue 244) |
| 0.5.27 | 2027-01-02 | A. E. Tariq | A pharmacy has trade names, a legal name, a responsible pharmacist and a place. They change only after a new check, and only administrators read them, except the trade name (FR-PHA-001, INV-18, DR-01, §10.1, §10.3, §20.1, issue 73) |
| 0.5.28 | 2027-01-02 | A. E. Tariq | The owner of a pharmacy changes its trade names, its address and its phone number on a page, without a new check (FR-PHA-018, §20.1, issue 248) |
| 0.5.29 | 2027-01-02 | A. E. Tariq | The owner of a pharmacy sets its opening hours, holidays and night duty on a page (FR-PHA-015 and 016, §20.1, issue 250) |
| 0.5.30 | 2027-01-02 | A. E. Tariq | Administrators check, suspend, bring back, renew and end pharmacies on a page (FR-ADM-001 to 004, §20.1, issue 252) |
| 0.5.31 | 2027-01-02 | A. E. Tariq | Administrators register a pharmacy and correct its papers on a page (FR-PHA-001, FR-PHA-008, §20.1, issue 254) |
| 0.5.32 | 2027-01-02 | A. E. Tariq | Administrators have an overview: `discovery` counts the requests and `notification` the alerts, each on a route of its own (FR-ADM-008, §20.1, issue 256) |
| 0.5.33 | 2027-01-02 | A. E. Tariq | The check alert is built: when it is due, its own queue, and who hears that no alert arrives (§11.4, §20.1, issue 258) |

### How to read this document

| If you are… | Read |
|---|---|
| The supervisor or an examiner | §1–§4 (drivers and strategy), §15 (quality analysis), §21 (evaluation, risks, change requests to the SRS) |
| A developer starting work | §4, §6–§11, §17, then the ADRs in `adr/` |
| Reviewing security or privacy | §13, §14, §10.3 (invariant enforcement), ADR-0009, ADR-0010, ADR-0015, ADR-0016, ADR-0019, ADR-0021 |
| Planning the pilot | §12 (deployment), §18 (operations), §20 (roadmap) |

---

## Table of contents

1. [Introduction](#1-introduction)
2. [Architectural drivers](#2-architectural-drivers)
3. [Architecture principles](#3-architecture-principles)
4. [Solution strategy](#4-solution-strategy)
5. [Context view (C4 level 1)](#5-context-view-c4-level-1)
6. [Container view (C4 level 2)](#6-container-view-c4-level-2)
7. [Logical view: modules and bounded contexts](#7-logical-view-modules-and-bounded-contexts)
8. [Technology selection](#8-technology-selection)
9. [Runtime view](#9-runtime-view)
10. [Data architecture](#10-data-architecture)
11. [Integration architecture](#11-integration-architecture)
12. [Deployment view](#12-deployment-view)
13. [Security architecture](#13-security-architecture)
14. [Privacy architecture](#14-privacy-architecture)
15. [Quality attribute analysis](#15-quality-attribute-analysis)
16. [Cross-cutting concepts](#16-cross-cutting-concepts)
17. [Development view](#17-development-view)
18. [Operations and observability](#18-operations-and-observability)
19. [Evolution path](#19-evolution-path)
20. [Delivery roadmap](#20-delivery-roadmap)
21. [Architecture evaluation](#21-architecture-evaluation)
22. [Architecture decision log](#22-architecture-decision-log)
- [Appendix A. Glossary of architecture terms](#appendix-a-glossary-of-architecture-terms)
- [Appendix B. References](#appendix-b-references)

---

## 1. Introduction

### 1.1 Purpose

This document describes the software architecture of Dawa: its structure, the technologies chosen, how the parts behave at run time, how it is deployed and secured, and why. It answers the question the SRS deliberately left open (SRS §1, "Out of scope for this version"): *how* the requirements will be met.

It has three jobs:

1. **Guide construction.** Developers build to the module boundaries, data model, patterns and invariant-enforcement mechanisms set out here.
2. **Justify decisions.** Every significant choice is traced to a requirement or constraint, compared with alternatives, and recorded as an ADR (NFR-MNT-06).
3. **Support evaluation.** The quality attribute analysis (§15) and evaluation (§21) show, before code exists, whether the design can meet the measurable NFRs and where it is at risk. This is also the material for the thesis's design chapter.

### 1.2 Scope

In scope: release R1 as specified in `SRS-DAWA` v0.7.15 — patient PWA, staff dashboard, optional Telegram bot, admin and research consoles, back end, data stores, integrations, deployment, security, privacy, operations, and the offline leakage evaluation tool (FR-RSH-020…023).

Out of scope: detailed UI design (wireframes), the complete physical schema (this document fixes the parts that carry invariants), and R2 native apps (only their architectural accommodation, §19).

### 1.3 Conventions

| Prefix | Meaning | Defined in |
|---|---|---|
| UC, FR, NFR, INV, BR, DR, D, C, A, P, TBD, IF, OE | Requirement artefacts | SRS |
| **ADR-nnnn** | Architecture Decision Record | §22, `adr/` |
| **AP-nn** | Architecture principle | §3 |
| **QS-nn** | Quality attribute scenario | §15.2 |
| **T-nn** | STRIDE threat | §13.4 |
| **L-nn** | LINDDUN privacy threat | §14.3 |
| **AC-nn** | Abuse case | §13.5 |
| **R-nn / SP-nn / TO-nn / NR-nn** | Risk, sensitivity point, trade-off, non-risk (ATAM outputs) | §21 |
| **CR-nn** | Change request proposed to the SRS | §21.6 |

Diagrams are Mermaid, rendered by GitHub (NFR-ORG-01). C4 diagrams are drawn as flowcharts with the C4 notation in the labels, because Mermaid's native C4 syntax is still experimental. Rounded boxes are people, rectangles are containers or components, cylinders are data stores, and dashed boxes are boundaries.

"Must", "should" and "may" are used as in the SRS. Where this document refines an SRS requirement, the refinement is listed as a change request in §21.6 rather than silently diverging.

### 1.4 Relationship to other documents

```mermaid
flowchart LR
    LR["Literature review<br/>(problem, RQ1–RQ5)"] --> SRS["SRS-DAWA<br/>(what)"]
    SRS --> SAD["SAD-DAWA<br/>(how, why)"]
    SAD --> ADR["ADR-0001…0028<br/>(one decision each)"]
    SAD --> CODE["Code, schema,<br/>OpenAPI, tests"]
    SAD -. "CR-01…CR-40" .-> SRS
    CODE -. "fitness functions<br/>verify" .-> SAD
```

---

## 2. Architectural drivers

Architectural drivers are the requirements that shape the structure. Most functional requirements could be met by many architectures; the drivers below are the ones that could not.

### 2.1 Business and research goals

| ID | Goal | Architectural consequence |
|---|---|---|
| BG-1 | **Answer the research questions** (MRQ, SQ1–SQ3): measure discovery time, participation reliability and inventory leakage in a real pilot. | Every state transition must be time-stamped and exportable (FR-RSH-010); abuse controls must be reusable in an offline simulator so that SQ3 is measured against the *same* code that runs in production (ADR-0017). |
| BG-2 | **Become a viable service** after the pilot ("a real business and research idea"). | Industry-standard, maintainable stack; security and privacy strong enough to win pharmacists' trust; a path to national scale and native apps without a rewrite (§19). |
| BG-3 | **Be buildable by two developers in one academic year** (C-06). | Minimise moving parts: one deployable back end, one database, managed services where they remove toil, no infrastructure a two-person team cannot operate at 02:00. |
| BG-4 | **Keep running costs near zero** during the pilot. | Prefer free tiers and small instances; avoid per-message channels (D-02); avoid services that need a dedicated operator. |

### 2.2 Stakeholders and concerns (ISO/IEC/IEEE 42010)

| Stakeholder | Main concerns | Addressed in |
|---|---|---|
| Patient | Speed of finding medicine; privacy of what they need and where they are; works on a weak phone and network; works offline at the counter | §9.2, §14, §15 (QS-01, QS-09), NFR-REL-07 |
| Pharmacist / assistant | One-tap answers; few interruptions; nothing to keep in sync; stock not exposed to competitors | §11.2, §14.2, ADR-0011 |
| Pharmacy owner | Who can act for the pharmacy; commercial confidentiality; B2B anonymity until acceptance | §10.3 (INV-13, INV-16), §13.6 |
| Administrator (team) | Low operational toil; visibility of abuse and failures; safe configuration | §18, §16.4 |
| Researcher (team) | Reproducible, pseudonymised, consented data; leakage experiments that reflect production controls | §14.5, ADR-0017 |
| Supervisor, examiners | Rigour, traceability, justified choices, honest risk analysis | §2.5, §15, §21, §22 |
| Ethics committee | Data minimisation, consent, separation of research data | §14, NFR-ETH-03 |
| Future maintainers / investors | Evolvability, standard technology, documented decisions | §8, §19, ADRs |
| Telegram, WhatsApp / SMS code provider, map provider | Terms of service, rate limits | §11 |

### 2.3 Key functional drivers

These use cases dominate the design because they combine concurrency, time, external channels and privacy:

| Driver | Use cases | Why it is architecturally significant |
|---|---|---|
| FD-1 Reverse broadcast | UC-10, UC-14, UC-16 | Fan-out to up to 30 pharmacies within seconds (NFR-PERF-01), over push and, optionally, a rate-limited third party; eligibility must be exact at the moment of broadcast (INV-01, INV-02, INV-30). |
| FD-2 Reservation race | UC-20, UC-21 | Many patients may compete for the same scarce stock; at most one active reservation per line (INV-04, NFR-REL-05). |
| FD-3 Deadlines | UC-26, UC-27 | Ten kinds of deadline; each must take effect within 60 s and never be "late-accepted" (NFR-PERF-06, INV-06). |
| FD-4 Two-tap answers from an alert | UC-16, UC-21 | The alert must reach a phone in a pocket (FR-NOT-015). Where Telegram is used, inbound callbacks are retried and replayed by Telegram; must be idempotent and authorised per staff member (FR-RSP-008, FR-NOT-007). |
| FD-5 Leakage control | FR-ABU-*, UC-61 | The research novelty: quotas, caps and response visibility rules that limit what an adversary learns, evaluated offline (FR-RSH-020…023). |
| FD-6 B2B accounting | UC-42…UC-44 | Listing quantities must balance under concurrent offers (INV-12). |

### 2.4 Quality attribute drivers (architecturally significant requirements)

Ranked by business importance (H/M/L) and architectural difficulty (H/M/L). The full scenarios are in §15.2.

| ASR | Source NFRs | Importance | Difficulty |
|---|---|---|---|
| Correctness under concurrency and retries (invariants hold) | §7.1, NFR-REL-03, NFR-REL-05 | H | H |
| Broadcast latency within a rate-limited channel | NFR-PERF-01, NFR-CAP-03, NFR-PERF-07 | H | H |
| Privacy of patient identity and location; confidentiality of pharmacy stock | INV-03, INV-11, INV-20, NFR-PRIV-* | H | H |
| Security at ASVS Level 2 | NFR-SEC-01…16 | H | M |
| Timely, exact deadlines | NFR-PERF-06, INV-06 | H | M |
| Availability 99.5%, RPO 15 min, RTO 4 h | NFR-AVL-01, NFR-REL-01/02 | H | M |
| Graceful degradation when an alert or code channel fails or is blocked | NFR-REL-04 | H | M |
| Channel-independent domain; R2 apps without back-end change | NFR-MNT-01, NFR-PORT-03 | M | M |
| Live updates to patients ≤ 3 s | NFR-PERF-02, FR-RSP-020 | M | L |
| Usable on low-end devices, RTL, three languages, offline pickup code | NFR-PERF-05, NFR-LOC-*, NFR-REL-07 | H | M |
| Testability: every invariant tested | NFR-MNT-02/03 | M | M |
| Low operational cost and toil | C-06, BG-3, BG-4 | H | M |

### 2.5 Constraints

| ID | Constraint | Effect on the architecture |
|---|---|---|
| C-01 | TypeScript on Node.js; React or Angular | Back end and front ends share one language and one set of schemas (§8). |
| C-02 | Relational database with geospatial support | PostgreSQL + PostGIS (ADR-0004). |
| C-03 | Telegram is the only third-party staff channel in R1 and is optional; its limits apply | First-party Web Push is primary (ADR-0020); Telegram behind a paced dispatcher (ADR-0011) |
| C-04 | No payments | No payment component or PCI scope. |
| C-05 | RTL scripts | Component library with first-class RTL (ADR-0013). |
| C-06 | Two developers, one academic year | Modular monolith, one database, managed services (ADR-0002, ADR-0005). |
| C-07 | Git on GitHub with the process in SRS §8.3 | CI/CD on GitHub Actions (§17.5). |
| C-08 | Ethics-acceptable data handling | Research data store separated (ADR-0017); DPIA inputs (§14.6). |
| OE-04 | Containers on a cloud/VPS near Iraq (TBD-04) | Portable OCI images, env-only config; hosting decision criteria in §12.4. |
| OE-05 | `Asia/Baghdad` display time; UTC storage | `timestamptz` everywhere; calendar logic in one place (§16.3). |

### 2.6 Assumptions made by the architecture

In addition to SRS A-01…A-09:

| ID | Assumption | If false |
|---|---|---|
| AA-1 | Pilot volume is at most one tenth of the design load (SRS NFR-CAP-01): at least 15 pharmacies and tens of requests per day at most. | Capacity margins in §15.4 shrink; the scaling path in §19 applies earlier. |
| AA-2 | Where Telegram is used, most pharmacies link **one** target (a group or one staff member's chat), not several personal chats. | Telegram message volume multiplies (§15.4.2); SRS `P-59` caps personal-chat targets per pharmacy (CR-05). |
| AA-3 | Cloudflare (or an equivalent CDN/WAF) is reachable from Iraqi mobile networks without blocking. | Fall back to the hosting provider's load balancer and rate limiting (§12.3). |
| AA-4 | The team can obtain a managed PostgreSQL service with PostGIS and point-in-time recovery in the chosen region. | Self-managed PostgreSQL with pgBackRest; higher operational load (R-06). |
| AA-5 | Web Push reaches a locked mid-range Android phone within seconds, also overnight. | Battery-saving settings can delay it. Tested on every pilot device (SRS G1-09); install guide per phone brand; repeated reservation alerts (FR-NOT-016); a native app is the fallback (R-19). |

---

## 3. Architecture principles

Principles turn the drivers into rules that resolve day-to-day design questions consistently. Each is testable or reviewable.

| ID | Principle | Rationale | Implication |
|---|---|---|---|
| AP-01 | **One database is the source of truth.** State, jobs, timers, sessions, rate counters and the audit trail live in PostgreSQL. | Transactions across all of them make invariants and "exactly once" effects achievable for a two-person team (BG-3). | No Redis, no message broker in R1. Revisit only when a measured bottleneck appears (§19). |
| AP-02 | **Invariants are enforced where data lives.** If the database can enforce an invariant (constraint, index, trigger, guarded update), it must; application checks are for good error messages. | Application-only checks fail under races and retries (NFR-REL-05). | §10.3 maps every INV to a mechanism; each has a named test. |
| AP-03 | **The stored deadline is the truth; timers are only a trigger.** | Timers can be late, lost or duplicated; guarded transitions make lateness harmless (NFR-PERF-06). | Every command checks `deadline > now()` in the same SQL statement that changes state. |
| AP-04 | **Privacy by architecture, not by policy.** Data that must not leave a boundary is never placed in a type, table or message that crosses it. | INV-03, INV-11, INV-20 must hold even if a developer makes a mistake. | Patient coordinates never reach the server (ADR-0010); channel message models contain no patient fields; strict response schemas. |
| AP-05 | **The domain does not know its channels.** Telegram, web, Web Push and future apps are adapters around one application core. | NFR-MNT-01, NFR-PORT-03, R2 native apps. | Hexagonal modules (ADR-0002); one command handler per use case, called by every channel. |
| AP-06 | **Every external effect is idempotent and every inbound message may be duplicated.** | Telegram retries webhooks; mobile networks drop responses; workers crash mid-job (NFR-REL-03). | Idempotency keys, natural keys, de-duplication tables, at-least-once jobs with idempotent handlers. |
| AP-07 | **Boring, mainstream technology; few of it.** | Hiring, documentation, longevity, examiner confidence (BG-2, BG-3). | Each new runtime dependency needs an ADR or a line in §8.4 with its alternative. |
| AP-08 | **API first, contracts shared.** One versioned HTTP API serves all clients; its schema is the single source for validation and documentation. | NFR-PORT-03, NFR-MNT-05. | `packages/contracts` (zod) generates OpenAPI 3.1 and is imported by clients and server (ADR-0014). |
| AP-09 | **Secure and observable by default.** Deny by default; every request has a server-generated trace ID that follows it through jobs and channels; personal data, secrets, medicine and pharmacy identifiers are kept out of telemetry by configuration and tests, not by discipline. | ASVS L2, NFR-PRIV-04, NFR-OBS-01…09. | Global auth guard with explicit `@Public()` opt-out; OpenTelemetry from day one with an attribute allowlist and a CI redaction test (ADR-0019). |
| AP-10 | **Design for the pilot, leave room for the business.** Choose designs that are simple at pilot scale but have a known next step. | BG-2 versus BG-3. | Every "not now" in this document names its trigger and next step (§19). |

---

## 4. Solution strategy

The architecture in one page. Each line links a driver to the approach and the decision record.

| Driver | Approach | ADR |
|---|---|---|
| Two developers, evolvable product | **Modular monolith** in NestJS: eleven modules with enforced boundaries, each hexagonal inside; one container image run in two roles (`api`, `worker`). | 0002, 0003 |
| Invariants under concurrency | **PostgreSQL 18 + PostGIS 3.6** as the only system of record; constraints, partial unique indexes, guarded `UPDATE … WHERE`, row locks in a fixed order. | 0004, 0007 |
| Reliable side effects | **Transactional job enqueue** with pg-boss in the same transaction as the state change (the outbox pattern without a separate relay). | 0005 |
| Deadlines | **Deadline-driven timers**: stored deadline + delayed job + one-minute reconciliation sweep + guarded transitions. | 0006 |
| Persistence code | **Drizzle ORM** for typed queries and explicit locking; hand-reviewed SQL migrations for constraints and triggers; expand/contract changes. | 0008 |
| Staff alerts that no third party can switch off | **Installable staff web app with Web Push**, delivery receipts and a daily check alert; other channels are optional adapters. | 0020 |
| Telegram limits and latency (optional channel) | **Prioritised, paced dispatcher**: a single leader-elected sender with global and per-chat token buckets; reservation alerts first; edits best-effort. Dashboard and SSE are a parallel, unlimited channel. | 0011 |
| Live updates | **Server-Sent Events** fed by PostgreSQL `LISTEN/NOTIFY`; events carry IDs only and clients refetch. | 0012 |
| Location privacy | **Client-side H3 snapping**: the browser converts coordinates to an H3 cell; the server never receives coordinates. | 0010 |
| Authentication and sessions | **Opaque server-side sessions** in host-only `__Host-` cookies, one origin per audience (patient, staff, admin); codes by WhatsApp or SMS plus optional passkeys for patients; Argon2id + TOTP, or a passkey, for all staff. | 0009, 0021 |
| Personal data at rest | **Field-level envelope encryption** of phone numbers with a keyed blind index. | 0015 |
| Audit integrity | **Trigger-written audit rows** in the same transaction, **hash-chained asynchronously** and anchored outside the database. | 0016 |
| Clients | **React 19 + Vite PWA**, Mantine (RTL), TanStack Query/Router, i18next (ICU), MapLibre with self-hosted vector tiles. | 0013, 0018 |
| API | **REST + OpenAPI 3.1** generated from shared zod contracts; RFC 9457 errors; `Idempotency-Key`. | 0014 |
| Edge | **Cloudflare** for DNS, TLS, CDN, WAF, rate limiting and Turnstile on OTP. | 0018 |
| Research validity | **Separate research store**; **shared `abuse-policy` package** used by both the server and the leakage simulator. | 0017 |


### 4.1 Pattern catalogue

The patterns below recur throughout the design. Naming them gives developers a shared vocabulary and makes reviews faster.

| Level | Pattern | Where and why |
|---|---|---|
| Architecture | **Modular monolith** | One deployable, eleven enforced modules (ADR-0002) |
| Architecture | **Hexagonal (ports and adapters)** | Every module; channels and infrastructure are adapters (AP-05) |
| Architecture | **Domain-driven design: bounded contexts, aggregates, context map** | §7.1–§7.2; aggregates are the consistency boundaries locked in transactions |
| Architecture | **Edge gateway** | Cloudflare terminates TLS, filters and routes; the origin has no inbound ports (§12) |
| Application | **Command handler per use case; CQRS-lite read models** | Commands change state through aggregates; staff and patient views are separate query models, which is also how INV-03 is guaranteed by construction |
| Application | **State machine with guarded transitions** | Every lifecycle in SRS §7.3; conditional `UPDATE … WHERE state = …` (§10.5) |
| Application | **Policy-based authorisation (deny by default)** | `can(actor, action, resource)` with the SRS §5.13 matrix as data (§13.6) |
| Application | **Domain events → persisted jobs** | Side effects never run in memory only (§7.5) |
| Integration | **Transactional outbox** (implemented by in-transaction enqueue) | pg-boss job rows commit with the state change (ADR-0005) |
| Integration | **Idempotent receiver** | `Idempotency-Key`, `update_id` table, single-use callback tokens (§10.5) |
| Integration | **Anti-corruption layer** | Channel adapters translate Telegram/WhatsApp/SMS/Push models to and from domain commands (§11) |
| Integration | **Retry with exponential back-off and jitter; dead-letter queue; circuit breaker** | Telegram, SMS, push (§11.2–§11.4) |
| Integration | **Priority queue + token bucket rate limiter** | Telegram dispatcher (ADR-0011) |
| Integration | **Leader election** | One active dispatcher via a PostgreSQL advisory lock (§11.2) |
| Integration | **Publish–subscribe over `LISTEN/NOTIFY`**, **event-carried notification + refetch** | SSE fan-out (ADR-0012) |
| Data | **Pessimistic locking with a global lock order** | Reservation and quota races (§10.5) |
| Data | **Optimistic concurrency (ETag / version)** | Profile-like edits (§10.5) |
| Data | **Snapshot of configuration** | Fixed parameters copied onto entities with `param_version` (INV-06, §10.7) |
| Data | **Expand/contract migrations** | Zero-downtime schema change (§10.10) |
| Security | **Envelope encryption; blind index** | Phone numbers, pickup codes (ADR-0015) |
| Security | **Hash chain with external anchoring** | Audit integrity (ADR-0016) |
| Security | **Privacy by construction (type-level data minimisation)** | Message models without patient fields (INV-20) |
| Operations | **Feature flags**; **health check / readiness gate**; **rolling deployment with automatic rollback** | §10.7, §12.5 |
| Operations | **Distributed tracing across asynchronous boundaries**; **privacy-bounded telemetry** (OpenTelemetry → Collector → OTLP backend; Sentry for errors only) | §18, ADR-0019 |

---

## 5. Context view (C4 level 1)

The system boundary is the one in SRS §2.1. This view adds what each external system is trusted with.

```mermaid
flowchart TB
    PAT(["Patient / caregiver<br/>[Person]<br/>Finds and reserves medicines"])
    STAFF(["Pharmacy staff<br/>[Person]<br/>Answers requests, confirms holds,<br/>trades near-expiry stock"])
    OWN(["Pharmacy owner<br/>[Person]<br/>Manages profile, staff, B2B"])
    ADM(["Administrator<br/>[Person]<br/>Verifies, moderates, configures"])
    RES(["Researcher<br/>[Person]<br/>Exports pseudonymised data,<br/>runs leakage experiments"])

    SYS["Dawa platform<br/>[Software system]<br/>Reverse-broadcast medicine discovery,<br/>reservations and B2B redistribution"]

    TG[("Telegram Bot API<br/>[External, optional]<br/>Staff alerts and one-tap answers.<br/>Sees: product, qty, distance band.<br/>Never: patient data (INV-20)")]
    SMS[("Code gateway<br/>[External, TBD-05]<br/>Sign-in codes by WhatsApp or SMS.<br/>Sees: phone number + code")]
    WP[("Web Push services<br/>[External]<br/>Staff alerts, patient notifications.<br/>Sees: encrypted payload only")]
    CF[("Cloudflare<br/>[External]<br/>DNS, TLS, CDN, WAF, Turnstile.<br/>Sees: TLS-terminated traffic")]
    OBJ[("Object storage<br/>[External, S3 API]<br/>Licence documents, listing photos,<br/>map tiles, backups")]
    OBS[("Error tracking and telemetry<br/>[External]<br/>Scrubbed errors, metrics, traces.<br/>Never: personal data, secrets,<br/>medicine or pharmacy identifiers")]

    PAT -- "HTTPS (PWA)" --> CF
    STAFF -- "HTTPS (dashboard)" --> CF
    OWN -- "HTTPS (dashboard)" --> CF
    ADM -- "HTTPS (admin console)" --> CF
    RES -- "HTTPS (research console)" --> CF
    CF --> SYS
    STAFF <-. "Telegram apps" .-> TG
    SYS <-. "Bot API / webhook" .-> TG
    SYS -- "HTTPS API" --> SMS
    SMS -- "WhatsApp / SMS" --> PAT
    SYS -- "VAPID / RFC 8291" --> WP
    WP -- "push" --> PAT
    WP -- "push" --> STAFF
    SYS -- "S3 API, signed URLs" --> OBJ
    SYS -- "OTLP / HTTPS" --> OBS
```

**Trust notes.** The operator and the messaging providers (Telegram, WhatsApp) are honest-but-curious (A-06). Cloudflare terminates TLS and therefore sees request contents; this is accepted for the pilot because it removes the largest classes of attack (volumetric DoS, bots on OTP) and is recorded as privacy threat L-08 with its mitigation. No external system receives patient coordinates; the map tiles are self-hosted (ADR-0018), so even the tile requests stay with the operator.

---

## 6. Container view (C4 level 2)

```mermaid
flowchart TB
    PAT(["Patient"])
    STAFF(["Staff / Owner"])
    ADMR(["Admin / Researcher"])

    subgraph EDGE["Edge — Cloudflare"]
        CDN["CDN + WAF + rate limits<br/>[Cloudflare]<br/>Static assets, TLS 1.3, Turnstile"]
    end

    subgraph DAWA["Dawa platform"]
        PWA["Patient PWA<br/>[React 19, Vite, Workbox]<br/>app.dawa.example"]
        SWEB["Staff dashboard (installable PWA)<br/>[React 19, Vite, Workbox]<br/>staff.dawa.example"]
        AWEB["Admin & research console<br/>[React 19, Vite]<br/>admin.dawa.example<br/>(access-restricted origin)"]
        API["API process<br/>[Node.js 26, NestJS]<br/>REST /v1, SSE, Telegram webhook"]
        WRK["Worker process<br/>[same image, role=worker]<br/>Jobs, timers, sweeps, retention,<br/>Telegram dispatcher (leader)"]
        DB[("Operational database<br/>[PostgreSQL 18 + PostGIS 3.6]<br/>State, jobs (pg-boss), sessions,<br/>audit, parameters")]
        RDB[("Research store<br/>[PostgreSQL, separate DB + role]<br/>Pseudonymised exports only")]
        AV["Malware scanner<br/>[ClamAV daemon]<br/>Upload scanning"]
    end

    subgraph EXT["Third-party services"]
        TG[("Telegram Bot API<br/>(optional)")]
        SMS[("Code gateway<br/>(WhatsApp, SMS)")]
        WP[("Web Push services")]
        OBS[("OTel Collector → OTLP backend;<br/>Sentry (errors only)")]
    end
    OBJ[("Object storage<br/>[S3-compatible]")]

    PAT --> CDN
    STAFF --> CDN
    ADMR --> CDN
    CDN -- "static files" --> PWA & SWEB & AWEB
    CDN -- "/api/* (same-origin proxy)" --> API
    API -- "SQL (pooled), LISTEN" --> DB
    WRK -- "SQL (pooled), pg-boss" --> DB
    WRK -- "export jobs" --> RDB
    API -- "signed URLs" --> OBJ
    WRK -- "upload pipeline" --> OBJ
    WRK --> AV
    TG -- "webhook (secret token)" --> CDN
    WRK -- "paced sends and edits" --> TG
    API -- "callback answers" --> TG
    WRK --> SMS
    WRK --> WP
    API & WRK -. "scrubbed telemetry" .-> OBS
```

### 6.1 Container responsibilities

| Container | Responsibility | Technology | Scales by | State |
|---|---|---|---|---|
| Patient PWA | Sign-in, catalogue search, request builder with cell/radius map, live responses, reservations with offline pickup code, settings, consent | React 19, Vite, vite-plugin-pwa (Workbox), Mantine, TanStack Query/Router, i18next, MapLibre GL, h3-js | CDN | IndexedDB cache of own active reservations only |
| Staff dashboard | Installable web app with push alerts and delivery receipts. Live board of broadcasts, answer controls, reservations, pickup verification (code/QR), pause, profile, hours, staff, Telegram linking, metrics, B2B | Same stack, separate build and service worker | CDN | None beyond session cookie and push subscription |
| Admin & research console | Verification queue, catalogue, recalls, parameters, flags, sanctions, audit search, operations dashboard; research: consent stats, aggregates, exports, simulator runs | Same stack; served on a separate origin with access restriction (Cloudflare Access or IP allow-list) | CDN | None |
| API process | HTTP API, authentication, authorisation, command handling, queries, SSE streams, Telegram webhook intake | Node.js 26 LTS, NestJS (Fastify adapter), Drizzle, zod | Horizontally (stateless, NFR-CAP-02) | None (sessions in DB) |
| Worker process | pg-boss job handlers (notifications, timers, retention, exports, uploads), schedules and sweeps, Telegram dispatcher (single leader) | Same image, `ROLE=worker` | Horizontally for jobs; dispatcher is leader-elected | None |
| Operational DB | System of record; job queue; sessions; rate counters; audit | PostgreSQL 18, PostGIS 3.6, pgcrypto | Vertically; read replica later (§19) | All operational state |
| Research store | Pseudonymised, consented exports and aggregate tables (NFR-ETH-03) | PostgreSQL database with its own role and credentials (may share the server in R1) | — | Research datasets |
| Malware scanner | Scans uploaded PDFs/images before they are released (NFR-SEC-12) | ClamAV `clamd` container, private network only | — | Signature DB |
| Object storage | Private buckets: `quarantine`, `documents`, `photos`; public-read bucket for map tiles; backup bucket in another region | S3-compatible | Provider | Files |

### 6.2 Why one image, two roles

The API and the worker run the same code base and the same container image, started with `ROLE=api` or `ROLE=worker`. This keeps one build, one dependency set and one version in production (NFR-PORT-04), while letting the two scale and fail independently: a burst of Telegram sends cannot slow HTTP responses, and an API deployment does not interrupt a long export. Both are stateless; either can be killed at any time without losing work, because all work is in PostgreSQL.

---

## 7. Logical view: modules and bounded contexts

### 7.1 Bounded contexts

The domain splits into eleven bounded contexts. Each is one NestJS module with its own PostgreSQL schema. The classification follows domain-driven design: *core* contexts are where the research novelty and competitive value live and get the most design effort; *supporting* contexts are specific to Dawa but not differentiating; *generic* contexts are problems with known solutions.

| Module | SRS scope | Type | Owns (aggregates) | Schema |
|---|---|---|---|---|
| **Identity & Access** | FR-ACC-* | Generic | Account, OtpChallenge, Session, StaffCredential, TotpSecret, Passkey, RecoveryCode, RoleGrant | `identity` |
| **Pharmacy** | FR-PHA-*, UC-30…34 | Supporting | Pharmacy (with OpeningIntervals, ScheduleExceptions, DutyPeriods), StaffMembership, VerificationCase, LinkToken | `pharmacy` |
| **Catalogue** | FR-CAT-*, FR-ADM-040…044 | Supporting | Product, EquivalenceGroup, Recall, ProductSuggestion | `catalogue` |
| **Discovery** | FR-REQ-*, FR-RSP-* | **Core** | Request (with RequestLines), Broadcast, Response | `discovery` |
| **Reservation** | FR-RES-* | **Core** | Reservation (with ReservationLines, PickupCode) | `reservation` |
| **Redistribution** | FR-B2B-* | Supporting | Listing, Offer, WantedPost, WantedAnswer, DealRating | `b2b` |
| **Trust & Safety** | FR-ABU-* | **Core** | QuotaLedger, Report, Flag, Sanction; the `abuse-policy` rules. As long as it has no table of its own (flags, reports, sanctions), there is no module: Discovery asks the package itself, about its own requests | `trust` |
| **Notification** | FR-NOT-* | Generic | OutboundMessage, Delivery, NotificationTarget (push devices by account, Telegram groups by pharmacy), PushReceipt, ChannelThrottleState, TelegramUpdateLog, CallbackToken | `notify` |
| **Administration** | FR-ADM-001…030 | Supporting | Parameter (versioned), FeatureFlag, ServiceArea, Announcement | `admin` |
| **Audit** | FR-AUD-* | Generic | AuditRecord, AuditSeal, AuditAnchor | `audit` |
| **Research** | FR-RSH-* | Supporting | Consent, ExportJob, ExportManifest, SimulationRun | `research` (+ research store) |

A **shared kernel** (`packages/kernel`) holds value objects every module uses: opaque IDs, `Quantity` (positive integer packs, INV-23), `MoneyIqd`, `H3Cell`, `DistanceBand`, `Clock`, `Locale`, `DomainError`. It contains no I/O.

### 7.2 Context map

```mermaid
flowchart LR
    subgraph UP["Upstream of every module"]
        ID["Identity & Access<br/>(generic)"]
        ADMN["Administration<br/>(supporting)"]
    end
    subgraph BIZ["Business modules"]
        CAT["Catalogue<br/>(supporting)"]
        PH["Pharmacy<br/>(supporting)"]
        TS["Trust & Safety<br/>(CORE)"]
        DIS["Discovery<br/>(CORE)"]
        RSV["Reservation<br/>(CORE)"]
        B2B["Redistribution<br/>(supporting)"]
    end
    subgraph DOWN["Downstream consumers"]
        NOT["Notification<br/>(generic)"]
        RSH["Research<br/>(supporting)"]
        AUD["Audit<br/>(generic)"]
    end
    UP -- "OHS: actor and roles;<br/>parameters and flags" --> BIZ
    CAT -- "OHS: product facts,<br/>equivalence, recalls" --> DIS
    CAT -- "OHS" --> B2B
    PH -- "OHS: eligibility facts,<br/>schedule, targets" --> DIS
    PH -- "OHS" --> RSV
    PH -- "OHS" --> B2B
    TS -- "OHS: policy decisions" --> DIS
    TS -- "OHS" --> RSV
    DIS -- "customer–supplier:<br/>responses, request state" --> RSV
    BIZ -- "jobs with IDs; OHS: is it<br/>still needed, who works there" --> NOT
    BIZ -- "published events" --> RSH
    BIZ -. "DB trigger rows,<br/>same transaction" .-> AUD
```

*OHS* = open host service: the upstream module exposes a stable facade that downstream modules call. *Conformist*: Research accepts the upstream event schemas as they are. Notification gets jobs that hold only IDs, and asks the facades `RequestAlerts`, `ReservationAlerts` and `PharmacyAlerts` (§7.3).

**Roles and workplaces.** *Actor and roles* come from Identity, but who works at which pharmacy belongs to Pharmacy. Identity therefore declares a port (`Workplaces`), and Pharmacy implements it, so that the arrow keeps its direction (ADR-0025).

**Suspension.** When a pharmacy stops taking part, its reservations have to end in the same transaction (INV-21), but Pharmacy knows nothing about reservations. It declares a port (`OpenReservations`), and Reservation implements it.

### 7.3 Module dependency rules

These rules are enforced in CI by `dependency-cruiser` (fitness function FF-01, §17.4); a violation fails the build.

1. A module may import another module **only through its public facade** (`modules/<name>/index.ts`), never its `domain/`, `infrastructure/` or schema files.
2. Dependencies must follow the arrows in §7.2. No cycles. Discovery must not depend on Reservation (Reservation depends on Discovery); nobody depends on Notification. It gets jobs with IDs, and asks Pharmacy, Discovery and Reservation through their facades, because right before sending it has to know whether an alert is still needed and who works there now (FR-NOT-032, FR-PHA-032). Message models that arrive with the job would be old by then. When a business module has to know something of Notification, such as whether a pharmacy has a working device (INV-01, FR-PHA-038, planned), Pharmacy declares a port and Notification implements it, as with `OpenReservations`.
3. `domain/` code imports nothing from NestJS, Drizzle, pg-boss or any I/O library. It is plain TypeScript, unit-testable in milliseconds.
4. Only a module's own repositories may read or write its schema. Cross-schema **foreign keys** are allowed and encouraged (integrity is a key benefit of one database); cross-schema **queries in code** are not. The tables of each module have their own import path, so CI sees who uses them. A module that shows names or addresses of another one stores only the ID and asks that module for a list of cards in one query (`CatalogueService.cards`, `PharmacyDirectory.cards`). *Only exception:* the demo, which never runs in production, uses all tables.
5. Notification's channel renderers accept only the types `AlertContent` and `PushMessage` defined in Notification (`push-gateway.ts`). They have no fields for patient identity, phone, name or coordinates (INV-20 by construction, §14.2).

### 7.4 Inside a module: hexagonal structure

```mermaid
flowchart LR
    subgraph IN["Driving adapters (interface/)"]
        HTTP["HTTP controllers<br/>(REST, SSE)"]
        TGIN["Telegram update handler"]
        JOB["Job handlers<br/>(pg-boss)"]
    end
    subgraph APP["Application layer (application/)"]
        CMD["Command handlers<br/>one per use case"]
        QRY["Query handlers<br/>(read models)"]
    end
    subgraph DOM["Domain layer (domain/)"]
        AGG["Aggregates + state machines"]
        VO["Value objects"]
        EVT["Domain events"]
        RULE["Pure rules<br/>(e.g. abuse-policy)"]
    end
    subgraph OUT["Driven adapters (infrastructure/)"]
        REPO["Drizzle repositories"]
        QUE["Job enqueuer (pg-boss)"]
        CH["Channel gateways<br/>(Push, Telegram, codes)"]
        CLK["Clock, ID, crypto"]
    end
    HTTP & TGIN & JOB --> CMD & QRY
    CMD --> AGG
    AGG --> VO & EVT & RULE
    CMD -- "ports (interfaces)" --> REPO & QUE & CH & CLK
    QRY --> REPO
```

Folder layout per module:

```text
apps/api/src/modules/discovery/
├── index.ts                 # public facade: exported providers and types only
├── discovery.module.ts      # NestJS wiring
├── domain/                  # pure: Request with its states, rules for answers and offers, later events
├── application/
│   ├── commands/            # SubmitRequest, ExpandRadius, RespondToBroadcast, CloseRequest, …
│   ├── queries/             # PatientRequestView, StaffBroadcastView, …
│   └── ports/               # RequestRepository, AnswerRepository, RequestReader, …
├── infrastructure/          # repositories/ (Drizzle, SQL), adapters/
└── interface/               # controllers/, mappers/, jobs/, Telegram callback routes
```

The authorisation policies of all modules stand in one table in `app/access/`, so that the matrix of SRS §5.13 can be read and tested in one place. `docs/standards/architecture.md` has the daily rules, and says what the code does not follow yet (issue 105).

### 7.5 Inter-module communication

| Need | Mechanism | Transactional? | Example |
|---|---|---|---|
| A decision needs another module's facts *now* | Synchronous call to the other module's facade, inside the caller's transaction (transaction propagated by `@nestjs-cls/transactional`) | Yes — same transaction | Reservation asks Discovery for the current response; Discovery asks Trust & Safety whether a quota allows submission |
| Something must happen *because* a state changed | Domain event → job enqueued in the same transaction → handler runs after commit (at-least-once) | Enqueue is atomic with the change; handler is idempotent | `ReservationConfirmed` → notify patient, research event |
| A row must be written *exactly once per transition* | Database trigger in the same transaction | Yes | Audit record per state change (INV-14, ADR-0016) |
| UI must refresh | `pg_notify` in the transaction → API instances → SSE | Delivered only on commit | "request R changed" to its patient |

There is deliberately **no in-memory event bus between modules for side effects**: an in-memory event lost in a crash after commit would silently drop a notification (violating FR-NOT-011's "never drop silently"). Every side effect is a persisted job.

---

## 8. Technology selection

### 8.1 Method

Each major choice was scored against weighted criteria derived from the drivers in §2. Scores run from 1 (poor) to 5 (excellent); weights from 1 (nice to have) to 3 (decisive). Where two options score within about 10%, the text says so and names the runner-up as the fallback, because a near tie is a judgment call, not a proof. The scores reflect this project's constraints (two developers, one database, a pilot in Iraq), not a general ranking of the technologies.

### 8.2 Decision matrices

#### 8.2.1 Architecture style (ADR-0002)

| Criterion (weight) | Modular monolith | Microservices | Serverless functions | Unstructured monolith |
|---|---|---|---|---|
| Transactions across invariants (3) | 5 | 2 | 2 | 5 |
| Operable by two people (3) | 5 | 1 | 3 | 4 |
| Evolvability / path to scale (2) | 4 | 5 | 3 | 1 |
| Fault isolation (1) | 3 | 5 | 4 | 2 |
| Running cost (2) | 5 | 2 | 4 | 5 |
| **Weighted total (max 55)** | **51** | 28 | 33 | 41 |

Microservices would split invariants such as INV-04 (reservation) and INV-05 (response) across services and force sagas for what is one database transaction today. The modular monolith keeps that transaction while still giving module boundaries that can later become service boundaries (§19).

#### 8.2.2 Job queue and timers (ADR-0005, ADR-0006)

| Criterion (weight) | pg-boss (PostgreSQL) | Graphile Worker (PostgreSQL) | BullMQ + Redis | RabbitMQ | Temporal |
|---|---|---|---|---|---|
| Enqueue atomically with the domain change (3) | 5 | 5 | 1 | 1 | 3 |
| Operational footprint (3) | 5 | 5 | 2 | 2 | 1 |
| Delayed jobs for deadlines (2) | 5 | 5 | 5 | 2 | 5 |
| Throughput headroom (1) | 3 | 4 | 5 | 5 | 4 |
| Features: priority, singleton keys, dead letter, cron (2) | 5 | 4 | 5 | 4 | 4 |
| **Weighted total (max 55)** | **51** | 50 | 34 | 28 | 34 |

A queue in another system (Redis, RabbitMQ) creates a dual write: the database commits but the enqueue fails, or the reverse. That needs a transactional outbox plus a relay process to fix. A PostgreSQL-backed queue removes the problem because the job row commits or rolls back with the state change. pg-boss supports passing an ORM transaction to `send()`, with ready-made adapters including Drizzle (added in v12.17, April 2026), and its jobs accept `startAfter` for delayed execution, `singletonKey` for uniqueness, priorities and dead-letter queues. Graphile Worker is a near tie and is the fallback if pg-boss falls short.

#### 8.2.3 Persistence library (ADR-0008)

| Criterion (weight) | Drizzle ORM | Kysely | Prisma | TypeORM |
|---|---|---|---|---|
| SQL transparency, explicit row locks (3) | 5 | 5 | 2 | 3 |
| Type safety end to end (3) | 5 | 5 | 5 | 2 |
| Migrations, raw SQL for triggers/constraints (2) | 4 | 3 | 3 | 3 |
| PostGIS and custom types (2) | 4 | 4 | 2 | 3 |
| Maturity and community (2) | 4 | 4 | 5 | 4 |
| **Weighted total (max 60)** | **54** | 52 | 41 | 35 |

This design depends on `SELECT … FOR UPDATE`, `ON CONFLICT`, partial indexes, guarded `UPDATE … WHERE … RETURNING`, PostGIS functions and triggers. Drizzle writes these in typed SQL-like code and gets out of the way when raw SQL is clearer. Kysely is equally good as a query builder; Drizzle wins on schema-as-code and migration tooling.

#### 8.2.4 Web front end (ADR-0013)

| Criterion (weight) | React 19 + Vite (SPA/PWA) | Next.js (React, SSR) | Angular | Vue 3 |
|---|---|---|---|---|
| RTL, i18n and component ecosystem (3) | 5 | 5 | 4 | 4 |
| PWA, offline, small bundle (2) | 4 | 3 | 3 | 5 |
| Team familiarity (3) | 5 | 4 | 3 | 3 |
| Maps, QR, charts libraries (2) | 5 | 5 | 4 | 4 |
| Longevity and hiring (2) | 5 | 4 | 5 | 4 |
| **Weighted total (max 60)** | **58** | 51 | 45 | 47 |

The apps sit behind sign-in, so server-side rendering brings no SEO benefit while adding a Node server to run, secure and scale for the front end. A static SPA served from the CDN is cheaper, simpler to secure (strict CSP, no server-side template injection surface) and natural for an offline-capable PWA. A public marketing page, if needed, can be a separate static site.

#### 8.2.5 Other choices (qualitative)

| Decision | Chosen | Alternatives | Deciding reasons |
|---|---|---|---|
| Back-end framework (ADR-0003) | **NestJS** on the **Fastify** adapter | Plain Fastify; Express | NestJS's modules and dependency injection map one-to-one onto bounded contexts and ports (§7), which helps two developers keep structure as the code grows; guards and interceptors give one place for authentication, authorisation, idempotency and logging. Plain Fastify is faster to start but leaves structure to discipline. Express is minimal and slower, with the same structural gap. |
| Database (ADR-0004) | **PostgreSQL 18 + PostGIS 3.6** | MySQL 8 (spatial); MongoDB | Partial unique indexes, deferrable constraints, `LISTEN/NOTIFY`, transactional DDL, mature PostGIS, row-level locking semantics. MySQL lacks partial indexes and deferrable constraints, which several invariants need. MongoDB lacks the relational integrity the invariants rely on. |
| Live updates (ADR-0012) | **Server-Sent Events** | WebSocket; polling | Traffic is one-way (server → client); SSE works over plain HTTP through CDNs and proxies, reconnects automatically, and needs no extra protocol. Clients send commands over normal REST. Polling at ≤ 5 s (FR-RSP-020) would multiply request volume by ~10×. |
| Sessions (ADR-0009) | **Opaque server-side sessions** in cookies | JWT access + refresh tokens | Immediate revocation (FR-ACC-006, FR-PHA-032, NFR-SEC-10) is trivial with a session table and hard with JWTs; no token in JavaScript reach; no signing-key management. The cost (one indexed lookup per request) is negligible at this scale. R2 native apps use the same opaque tokens in an `Authorization` header. |
| Location grid (ADR-0010) | **H3 hexagonal cells, snapped in the browser** | Square grid in a local projection; geohash; server-side snapping | Snapping on the client means the server never receives raw coordinates — a stronger guarantee than "received then discarded" (FR-REQ-006, D-06). H3 has equal-area-ish cells with uniform neighbours and mature libraries for browser (`h3-js`) and database (`h3-pg`). Geohash cells are rectangles whose size varies with latitude. |
| Authentication implementation (ADR-0025) | **`@nestjs/authentication` and `@nestjs/authorization` behind our own module**; for the public launch also Argon2id via `@node-rs/argon2` and TOTP via `otplib` | `@simplewebauthn/server` with our own sessions; `@nestjs/passport`; Keycloak; hosted identity (Auth0, Firebase Auth); auth libraries | Requirements are specific (phone codes and passkeys for patients, blind-indexed phones, staff-linked detection INV-17, pharmacy-scoped roles). A separate identity server is another system to run and secure; hosted identity sends phone numbers to another processor. Tokens, cookies and WebAuthn come from the packages; accounts, invitations and roles are ours. The risk is contained by exact versions, attack tests, ASVS V6/V7 and a review by both authors (NFR-ORG-12). |
| Catalogue search | **PostgreSQL `pg_trgm`** on a normalised search key | Elasticsearch / OpenSearch; Meilisearch | 20,000 products (NFR-PERF-03) is small. Trigram similarity on a key normalised per FR-CAT-010 (Arabic and Kurdish letter folding, diacritics stripped) handles typos and mixed scripts. A search engine would be another stateful system. |
| Maps (ADR-0018) | **MapLibre GL JS** with a self-hosted **PMTiles** extract of OpenStreetMap | Google Maps; Mapbox; hosted OSM tiles | No third party learns which area a patient views (NFR-PRIV-07, TBD-08); no per-load fees; one static file on object storage behind the CDN. OSM attribution displayed (NFR-LEG-02). |
| Telegram library | **grammY** (API client and update types only) | node-telegram-bot-api; Telegraf; raw HTTP | TypeScript-first, maintained, typed Bot API. Its throttling plugin is *not* used: pacing is done by our own dispatcher because it must be global, prioritised and persistent (ADR-0011). |

### 8.3 Technology stack

| Layer | Technology | Version policy | Purpose |
|---|---|---|---|
| Runtime | Node.js | **26 LTS** (Active LTS since October 2026; end of life April 2029). Node 24 LTS is the fallback if a dependency lags. | Server runtime |
| Language | TypeScript | Latest stable; `strict: true`, `noUncheckedIndexedAccess` | All code (C-01) |
| Server framework | NestJS + Fastify adapter | Latest stable major at Sprint 1, then minor/patch via Dependabot | HTTP, DI, modules, guards |
| Validation and contracts | zod | Latest stable | Shared request/response schemas; OpenAPI generation |
| Persistence | Drizzle ORM + drizzle-kit; node-postgres (`pg`) driver | Latest stable | Typed SQL, migrations |
| Database | PostgreSQL | **18** | System of record |
| Extensions | PostGIS **3.6**, `pgcrypto`, `pg_trgm`, `h3` (h3-pg, optional), `btree_gist` | Matching PostgreSQL 18 | Geo, crypto helpers, search, cells |
| Jobs and timers | pg-boss | **≥ 12.17** (needed for in-transaction `send` with the Drizzle adapter) | Queue, delayed jobs, cron schedules |
| Transaction propagation | `nestjs-cls` + `@nestjs-cls/transactional` (Drizzle adapter) | Latest stable | One transaction across module facades |
| Telegram | grammY (client only) | Latest stable | Bot API calls and types |
| Password hashing | `@node-rs/argon2` (Argon2id) | Latest stable | NFR-SEC-04 |
| TOTP | `otplib` | Latest stable | NFR-SEC-13 |
| Sessions and passkeys (WebAuthn) | `@nestjs/authentication`; in the browser the standard API without a library | Exact version, read before each update (ADR-0025) | FR-ACC-006, FR-ACC-010, FR-ACC-016 |
| Permissions | `@nestjs/authorization` | Exact version | FR-ACC-013, FF-03 |
| Limits against guessing | `@nestjs/throttler` | Exact version | NFR-SEC-10 |
| Web Push | `web-push` | Latest stable | FR-NOT-014 |
| Images | `sharp` | Latest stable | Re-encode uploads, strip EXIF (FR-B2B-011) |
| File type detection | `file-type` | Latest stable | Content sniffing (NFR-SEC-12) |
| Logging | pino (`nestjs-pino`) with the OpenTelemetry pino instrumentation | Latest stable | JSON logs carrying `trace_id`/`span_id`; allowlist serializer and redaction (NFR-OBS-01, NFR-OBS-06) |
| Telemetry | OpenTelemetry SDK for Node (HTTP, NestJS, `pg`, pino, undici instrumentations); OpenTelemetry Collector; OTLP backend (TBD-14); Sentry SDK for errors only | Latest stable | Traces and metrics through the Collector; errors to Sentry (ADR-0019) |
| Front end | React **19**, Vite, TypeScript | Latest stable | Three web apps |
| UI kit | Mantine | Latest stable major | Components with RTL support (C-05) |
| Data fetching and routing | TanStack Query, TanStack Router | Latest stable | Cache, refetch on SSE events, type-safe routes |
| Forms | react-hook-form + zod resolver | Latest stable | Client validation with the shared schemas |
| i18n | i18next + ICU MessageFormat | Latest stable | `ar`, `ckb`, `en`; plurals; digits (NFR-LOC-*) |
| PWA | vite-plugin-pwa (Workbox) | Latest stable | Service worker, offline shell, push |
| Maps and cells | MapLibre GL JS, PMTiles, h3-js | Latest stable | Map, client-side snapping |
| QR | `qrcode` (render), `@zxing/browser` (scan) | Latest stable | Pickup code (FR-RES-005, IF-HW-02) |
| Monorepo | pnpm workspaces + Turborepo | Latest stable | Builds, caching |
| Testing | Vitest, Testcontainers (`postgis/postgis` image), fast-check, Supertest, Playwright, k6, axe-core, OWASP ZAP | Latest stable | §17.3 |
| Quality gates | oxlint, oxfmt, dependency-cruiser, convention check in CI (ADR-0022) | Latest stable | NFR-MNT-04, NFR-ORG-04 |
| Supply chain | Dependabot, OSV-Scanner, Trivy, gitleaks, Syft (CycloneDX SBOM), cosign (optional) | Latest stable | NFR-SEC-07/08 |
| Containers | Distroless or `node:26-slim` base, non-root user | Pinned by digest | NFR-PORT-04 |
| Edge | Cloudflare (DNS, CDN, WAF, rate limiting, Turnstile, Access) | Service | §12.3 |

All versions are pinned by the lockfile and image digest. Dependabot opens grouped monthly PRs; security updates are merged within the NFR-SEC-08 windows (critical ≤ 7 days, high ≤ 30 days).

### 8.4 Technologies deliberately not used in R1

| Technology | Why not now | Trigger to reconsider |
|---|---|---|
| Redis | Every use (queue, cache, rate limits, sessions, pub/sub) is covered by PostgreSQL at this scale (AP-01); one less stateful system to secure and back up. | Measured DB CPU > 60% at peak from cache-able reads, or SSE fan-out needs beyond `LISTEN/NOTIFY` |
| Kafka / event streaming | No high-volume event consumers; research exports read from the database. | National-scale analytics or many independent consumers |
| Kubernetes | Two to four containers do not justify a cluster's operational cost. | > 10 services or multi-region active-active |
| GraphQL | Clients are first-party with known screens; REST + OpenAPI is simpler to secure, cache and rate-limit, and fits R2 native apps. | Many third-party API consumers with divergent needs |
| WebSocket | No client-to-server streaming need (§8.2.5). | Real-time collaboration features |
| Microservices | §8.2.1 | Team > ~8 engineers or independently scaling hot spots |
| A separate search engine | §8.2.5 | Catalogue > 500k items or fuzzy-search quality limits |

---

## 9. Runtime view

The scenarios below are the ones that stress the architecture (§2.3). Each sequence shows the transaction boundary, because that is where correctness is decided.

### 9.1 Patient sign-in with OTP (UC-01)

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient (PWA)
    participant CF as Cloudflare
    participant API as API
    participant DB as PostgreSQL
    participant W as Worker
    participant SMS as Code gateway (WhatsApp, SMS)
    P->>CF: POST /api/v1/auth/otp {phone, channel?, turnstileToken}
    CF->>CF: WAF + IP rate limit
    CF->>API: forward
    API->>API: verify Turnstile token, normalise to E.164, check P-28 country allow-list
    API->>DB: BEGIN, check per-number, per-IP and global OTP budgets (P-17d, P-17e)
    API->>DB: insert otp_challenge {phone_bidx, code_mac, expires_at, attempts=0}, supersede older ones
    API->>DB: enqueue job otp.send (same transaction), COMMIT
    API-->>P: 202 Accepted {challengeId, resendAfter}
    W->>DB: fetch otp.send, pick channel from P-62 or the patient's choice
    W->>SMS: send "Dawa code: 123456"
    SMS-->>W: accepted {providerMsgId}
    P->>API: POST /api/v1/auth/otp/verify {challengeId, code}
    API->>DB: BEGIN, SELECT challenge FOR UPDATE
    API->>API: constant-time compare of MAC, check expiry and attempts (P-17b, P-17c)
    API->>DB: mark used, upsert account by phone_bidx, unlink old history if inactive > P-64, create session {token_hash, audience=patient}
    API->>DB: COMMIT (audit rows written by trigger)
    API-->>P: 200 Set-Cookie __Host-dawa_sid (Secure, HttpOnly, SameSite=Lax)
```

Notes: the OTP itself is never stored, only an HMAC of it (§13.7). The response to step 1 is identical whether or not the number already has an account, which prevents account enumeration. SMS-pumping controls are described in AC-02 (§13.5).

**Recycled numbers (FR-ACC-015).** Operators reassign unused numbers. If the account has been inactive for more than `P-64` days, step "mark used" also sets `patient_id = NULL` on its past requests and reservations in the same transaction, so a new holder of the number never sees them. Because `P-29` ≤ `P-64`, no old session can still be alive at that point. Sanctions stay with the number.

**Passkeys.** Registration and sign-in follow WebAuthn with user verification required. The relying-party ID is the host of each audience, so a patient passkey cannot be used on the staff origin (ADR-0021).

### 9.2 Submit request and broadcast (UC-10, FD-1)

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient (PWA)
    participant API as API (Discovery)
    participant TS as Trust & Safety
    participant DB as PostgreSQL
    participant W as Worker (dispatcher leader)
    participant WP as Web Push service
    participant TG as Telegram (optional)
    participant S as Staff dashboards (SSE) and devices
    Note over P: Browser snaps location to an H3 cell. Coordinates never leave the device.
    P->>API: POST /api/v1/requests/{id}/submit (Idempotency-Key)
    API->>DB: BEGIN, insert idempotency key (or return stored result)
    API->>DB: SELECT patient FOR UPDATE, then request FOR UPDATE (fixed lock order)
    API->>TS: evaluate quotas and restrictions (INV-29, P-06…P-08, P-53, P-54)
    TS-->>API: allowed
    API->>DB: SELECT eligible candidates FOR SHARE (verified, not paused, target ok, within radius, INV-30)
    API->>API: Schedule.isOpenAt(now) per candidate, rank by distance, cap at P-24
    API->>DB: UPDATE request DRAFT to OPEN, expires_at = now + P-03 (snapshot)
    API->>DB: INSERT broadcasts ... ON CONFLICT (request_id, pharmacy_id) DO NOTHING
    API->>DB: enqueue notify.broadcast per pharmacy (priority 1), enqueue timer request.expire at expires_at
    API->>DB: pg_notify(pharmacy channels), COMMIT
    API-->>P: 200 {state: OPEN, notified: n}
    DB-->>S: NOTIFY, API pushes "new broadcast" event, dashboards refetch
    W->>DB: fetch notify.broadcast jobs by priority
    W->>W: re-check request OPEN and pharmacy open (FR-NOT-032), render model without patient fields
    W->>WP: Web Push to each subscribed staff device (urgency high, TTL = time left)
    WP-->>S: device shows the alert and returns a delivery receipt (FR-NOT-015)
    Note over W,TG: Only if Telegram is enabled and linked
    W->>W: take tokens (global bucket and per-chat bucket)
    W->>TG: sendMessage with inline buttons (opaque callback tokens)
    TG-->>W: message_id
    W->>DB: record delivery {sent, message_id}
```

The picture shows the plan. As long as Trust & Safety has no table of its own, Discovery itself asks the `abuse-policy` rules about quotas in this transaction, and there is no worker, no push and no Telegram (§7.1).

If E is empty, the transaction stops before the state change and the request stays `DRAFT` without counting against quotas (FR-REQ-024). Neither the dashboard nor Web Push depends on Telegram, so an outage or block never hides a broadcast (FR-NOT-010, NFR-REL-04). NFR-PERF-01 is measured from submission to the commit, and to the last send call of each channel; §15.4.2 analyses the Telegram part at peak.

### 9.3 Answering a broadcast (UC-16, FD-4)

**From the staff dashboard (primary).** Tapping the alert opens the request card; tapping an answer calls `POST /api/v1/broadcasts/{id}/responses` with an `Idempotency-Key`. The handler runs the same command, checks and inserts as below, with the actor taken from the session. The diagram shows the optional Telegram path, which has more steps because the actor must be resolved from the callback.

```mermaid
sequenceDiagram
    autonumber
    actor ST as Staff (Telegram)
    participant TG as Telegram
    participant API as API (webhook)
    participant DB as PostgreSQL
    participant W as Worker
    actor P as Patient (PWA)
    ST->>TG: taps "All available"
    TG->>API: POST /api/telegram/webhook (X-Telegram-Bot-Api-Secret-Token)
    API->>API: constant-time check of secret token, else 401 and security event
    API->>DB: BEGIN, INSERT telegram_update(update_id) (duplicate: COMMIT and reply 200)
    API->>DB: resolve callback token (hash lookup), require unused and unexpired
    API->>DB: resolve from.id to linked active staff of that pharmacy (FR-NOT-007)
    API->>DB: SELECT request FOR SHARE, require OPEN or SATISFIED, pharmacy in E and its broadcast not closed (FR-RSP-010, FR-REQ-044)
    API->>DB: INSERT response ... (partial unique index on current response, INV-05)
    API->>DB: mark token used, enqueue edit of this pharmacy's messages (priority 2)
    API->>DB: pg_notify(patient channel), COMMIT
    API-->>TG: 200 with answerCallbackQuery "Sent" in the webhook reply body
    DB-->>P: NOTIFY, SSE "request changed", PWA refetches responses
    W->>TG: editMessageText for every target of the pharmacy (FR-NOT-004)
```

A replayed update stops at step 4; a second tap on a used token gets "Already answered" (FR-RSP-008). A concurrent answer by a colleague in the same group loses on the partial unique index and receives the first answer (FR-RSP-007). Replying with `answerCallbackQuery` inside the webhook response saves one round trip and stops the Telegram button spinner immediately.

### 9.4 Reserve and confirm (UC-20, UC-21, FD-2)

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient
    participant API as API (Reservation)
    participant DB as PostgreSQL
    participant W as Worker
    actor ST as Staff
    P->>API: POST /api/v1/reservations {requestId, pharmacyId, lines} (Idempotency-Key)
    API->>DB: BEGIN, lock order: products FOR SHARE, patient FOR UPDATE, request FOR UPDATE, pharmacy FOR SHARE
    API->>API: check request OPEN, pharmacy VERIFIED and open now (INV-28), P-09 quota (INV-29)
    API->>DB: read current positive responses for the lines (INV-27), check qty within response (INV-05)
    API->>DB: INSERT reservation PENDING_CONFIRMATION, confirm_by = now + P-22, pickup code (MAC + encrypted)
    API->>DB: INSERT reservation_lines (partial unique index: one holding reservation per line, INV-04)
    alt another pharmacy already holds a line
        DB-->>API: unique violation
        API->>DB: ROLLBACK
        API-->>P: 409 problem "already-reserved"
    else success
        API->>DB: enqueue alert on every channel (priority 0, repeated every P-67) and timer reservation.lapse at confirm_by, COMMIT
        API-->>P: 201 {state: PENDING_CONFIRMATION, confirmBy}
        W->>ST: push alert "Reservation R-7KQ2M" (Telegram too, if used)
        ST->>API: opens card, sees packs already promised (FR-RES-024), taps "Set aside"
        API->>DB: UPDATE reservation SET state=CONFIRMED, expires_at=now+P-04 WHERE id=$1 AND state=PENDING_CONFIRMATION AND confirm_by > now()
        API->>DB: enqueue patient push and timer reservation.expire at expires_at, COMMIT
    end
```

The request row lock serialises all reservation attempts for one request, and the partial unique index is a second, independent guarantee. NFR-REL-05's test (50 parallel attempts, exactly one success) exercises both. A fixed lock order — product → patient → request → reservation → offer → listing → pharmacy — applies to every transaction in the system and prevents deadlocks (§10.5); it is checked in code review and by the concurrency tests.

### 9.5 Deadlines (UC-26, FD-3)

```mermaid
sequenceDiagram
    autonumber
    participant J as pg-boss (delayed job)
    participant SW as Sweeper (every minute)
    participant W as Worker handler
    participant DB as PostgreSQL
    participant C as Any command (patient or staff)
    Note over DB: reservation.confirm_by is stored at creation (INV-06)
    J->>W: reservation.lapse(resId) at confirm_by
    W->>DB: UPDATE reservation SET state=LAPSED WHERE id=$1 AND state=PENDING_CONFIRMATION AND confirm_by <= now() RETURNING id
    alt one row updated
        W->>DB: release lines (trigger), response to UNAVAILABLE, enqueue notifications, COMMIT
    else zero rows (already confirmed, cancelled or lapsed)
        W->>DB: no-op, COMMIT
    end
    SW->>DB: find overdue rows (state active AND deadline <= now() - 5 s), enqueue handler for each
    C->>DB: e.g. confirm: UPDATE ... WHERE state=PENDING_CONFIRMATION AND confirm_by > now()
    Note over C,DB: A late command matches zero rows and gets "expired", even if the timer has not yet fired (NFR-PERF-06)
```

Three layers make deadlines exact: (1) guarded commands make late actions impossible; (2) a delayed job applies the transition and its side effects within seconds; (3) a one-minute sweep catches any job lost or delayed, bounding lateness to about 60 s. Handlers are idempotent, so a job and the sweep can both run safely.

**A hold that fails after the request's time is up (FR-REQ-042, FR-REQ-045).** The hold (`P-04`) usually outlasts the request (`P-03`), so `request.expire` moves a request with an active reservation to `HOLDING` rather than to a final state. Answers stop at `broadcast.answer_until`, which was set from the original `expires_at`. When a decline, lapse or pharmacy cancellation ends that reservation, the same transaction locks the request, then the reservation, and:

1. ends the reservation and releases its lines;
2. gives more time only if that makes a difference: if `expires_at < now() + P-63` and `reopen_count` < `P-66`, sets `state = 'OPEN'`, `expires_at = now() + P-63`, `reopen_count = reopen_count + 1`, and enqueues a new `request.expire`. A request with enough time left opens again without using one up. If nothing more is allowed, the request closes, or stays `HOLDING` while another of its reservations is active;
3. notifies the patient with the remaining positive responses.

The same steps extend a request that is still `OPEN` or `SATISFIED` when the hold fails. In both cases `answer_until` of existing broadcasts stays as it was, so pharmacies learn nothing from a reopening or extension. A radius expansion moves `answer_until` of broadcasts that are still open, creates new ones, and never shortens `expires_at`. An older `request.expire` job finds `expires_at` in the future and does nothing.

**Several medicines (FR-REQ-041).** One request can have several reservations. After each change to one of them, in the same transaction and with the request locked, its state follows from what is left: `OPEN` while a medicine is free, `SATISFIED` when every one is reserved or collected. A pharmacy that stops ends all its reservations of a request in one step, so that this uses up at most one reopening.

### 9.6 Pickup verification (UC-23)

Staff type or scan the code, or send `/pickup ABC123` to the bot. The API computes the HMAC of the normalised code and looks it up with `pharmacy_id` and `state = 'CONFIRMED'` (INV-15). Failed lookups count against `P-27` per staff member per 15 minutes in the rate-counter table; on the limit, lookups are refused and a security event is logged (NFR-SEC-14). Recording collection is a guarded update to `COLLECTED`, after which the partial unique index no longer covers the code, so it cannot be redeemed twice. If a recall of the product is in force, also one that came before the reservation, staff confirm first that they have read it and checked the packs (FR-ADM-044). The command sends the IDs of the recalls that were confirmed. They are stored with the reservation, and the trigger `recalls_are_checked` refuses `COLLECTED` while one is missing. A wrong code is refused first, so it tells nothing about a recall. A medicine of which all packs are recalled stays at the pharmacy (`reservation_line.is_kept_back`), and the others are handed over; if none is left, the command is refused (CR-40). The IDs must be exactly those in force: otherwise somebody could confirm that a medicine stays, although its recall has just ended.

### 9.7 Accept a B2B offer (UC-43, FD-6)

```mermaid
sequenceDiagram
    autonumber
    actor S as Seller pharmacist
    participant API as API (Redistribution)
    participant DB as PostgreSQL
    S->>API: POST /api/v1/b2b/offers/{id}/accept (Idempotency-Key)
    API->>DB: BEGIN, SELECT offer FOR UPDATE, require PROPOSED, respond_by > now(), seller = own pharmacy
    API->>DB: UPDATE listing SET available=available-q, committed=committed+q WHERE id=$l AND state='ACTIVE' AND available >= q RETURNING
    alt zero rows
        API->>DB: ROLLBACK
        API-->>S: 409 "insufficient-quantity"
    else updated
        Note over DB: CHECK listed = available + committed + transferred (INV-12) is re-evaluated
        API->>DB: UPDATE offer SET state=ACCEPTED, handover_by = now + P-16, reveal contacts (INV-13 ends here)
        API->>DB: enqueue notifications, timer offer.handoverDue, COMMIT
        API-->>S: 200 {counterpart details}
    end
```

The arithmetic happens inside one `UPDATE`, so 50 parallel acceptances can never over-commit (NFR-REL-05); the `CHECK` constraint is a second guard if a future code path forgets the `WHERE` clause.

---

## 10. Data architecture

### 10.1 Principles

1. **One schema per module**, all in one PostgreSQL database (`identity`, `pharmacy`, `catalogue`, `discovery`, `reservation`, `b2b`, `trust`, `notify`, `admin`, `audit`, `research`, plus `kernel` for shared functions and `pgboss` for the queue).
2. **Identifiers.** Every entity exposed outside the database has a random UUIDv4 primary key (NFR-SEC-16). UUIDv7 was rejected for exposed IDs because its first 48 bits are a creation timestamp, which would leak request timing through URLs — the same thing FR-REQ-011 forbids for public references. Human-facing references (`R-7KQ2M`, pickup codes) are separate random strings from an unambiguous Crockford-style alphabet, with a unique constraint and retry on collision. Internal append-only tables (audit, job, delivery log) use `bigint` identity keys that are never exposed.
3. **Time.** All instants are `timestamptz`; the database session time zone is `UTC` (INV-22). Calendar questions (opening hours, expiry dates, "today") are answered by a few functions of the database using `Asia/Baghdad` (§16.3). Plain `timestamp` columns are banned by a migration lint (FF-05).
4. **Quantities and money** are `integer` with `CHECK` constraints (INV-23). No floating point anywhere in the domain.
5. **States** are `text` with `CHECK (state IN (…))`, plus a transition table enforced by trigger (INV-08). Enumerated types were rejected because adding a value to a PostgreSQL enum inside a transaction has historically been awkward for expand/contract migrations.
6. **Snapshot, don't recompute.** Values derived from *fixed* parameters (`expires_at`, `confirm_by`, radius step, shelf-life bounds) are written onto the entity when it is created (INV-06), together with the parameter-set version used.
7. **Personal data is classified at the column level** (SRS §9.3). Each column carries a comment `classification=<class>; purpose=<…>; retention=<…>` that the DPIA and retention jobs read (NFR-PRIV-01).

### 10.2 Physical model (core of discovery and reservation)

```mermaid
erDiagram
    ACCOUNT {
        uuid id PK
        text kind "patient|staff|admin|researcher"
        bytea phone_enc "AES-256-GCM envelope"
        bytea phone_bidx "HMAC-SHA256 blind index, unique"
        text language
        text state
        bool staff_linked
    }
    PATIENT_PROFILE {
        uuid account_id PK "FK (account_id, kind) to ACCOUNT"
        text kind "CHECK = patient"
        text first_name_enc "optional"
        timestamptz restricted_until
    }
    PHARMACY {
        uuid id PK
        text state
        geography location "Point, SRID 4326, GiST"
        text notification_mode
        timestamptz paused_until
        text trade_name "in ckb, ar and en"
        text legal_name "with pharmacist, syndicate number, district and place: all or none"
        text licence_no_norm "partial unique"
    }
    REQUEST {
        uuid id PK
        text public_ref UK
        uuid patient_id FK
        text h3_cell
        geography cell_centre
        int radius_m
        int expansions
        int max_expansions "snapshot of P-02b"
        int reopen_count "FR-REQ-045"
        text state
        timestamptz opened_at
        timestamptz expires_at "snapshot"
        int param_version
    }
    REQUEST_LINE {
        uuid id PK
        uuid request_id FK "UNIQUE (id, request_id)"
        uuid product_id FK "nullable"
        uuid equivalence_group_id FK "nullable"
        int position "UNIQUE (request_id, position)"
        text typed_name "nullable, with typed_strength and typed_form"
        timestamptz typed_deleted_at "nullable"
        timestamptz typed_checked_at "nullable, with typed_checked_by"
        int quantity "CHECK >= 1"
    }
    BROADCAST {
        uuid id PK
        uuid request_id FK "UNIQUE (request_id, pharmacy_id)"
        uuid pharmacy_id FK
        int ring
        text distance_band
        timestamptz created_at
        timestamptz answer_until "answers accepted before this"
    }
    RESPONSE {
        uuid id PK
        uuid request_line_id FK
        uuid pharmacy_id FK
        text status
        int quantity
        uuid alt_product_id FK
        uuid staff_id FK
        text channel
        timestamptz superseded_at "NULL = current"
        timestamptz shown_at "first shown to the patient"
    }
    RESERVATION {
        uuid id PK
        uuid request_id FK "UNIQUE (id, request_id)"
        uuid pharmacy_id FK
        text state
        bytea pickup_code_mac "partial unique per pharmacy while active"
        bytea pickup_code_enc
        timestamptz confirm_by "snapshot"
        int param_version "of the newest deadline"
        timestamptz expires_at "snapshot"
    }
    RESERVATION_LINE {
        uuid reservation_id PK
        uuid request_line_id PK
        uuid request_id "composite FKs"
        uuid response_id FK
        uuid product_id FK
        int quantity
        int collected_qty
        bool holds_line "partial unique on request_line_id"
    }
    ACCOUNT ||--o| PATIENT_PROFILE : is
    PATIENT_PROFILE ||--o{ REQUEST : creates
    REQUEST ||--|{ REQUEST_LINE : contains
    REQUEST ||--o{ BROADCAST : "sent as"
    PHARMACY ||--o{ BROADCAST : receives
    REQUEST_LINE ||--o{ RESPONSE : "answered by"
    PHARMACY ||--o{ RESPONSE : gives
    REQUEST ||--o{ RESERVATION : "reserved via"
    PHARMACY ||--o{ RESERVATION : holds
    RESERVATION ||--|{ RESERVATION_LINE : contains
    REQUEST_LINE ||--o{ RESERVATION_LINE : "covered by"
    RESPONSE ||--o{ RESERVATION_LINE : "basis of"
```

The remaining entities follow SRS §9.1–9.2 directly; the design choices that matter are captured in the enforcement matrix below.

### 10.3 Invariant enforcement matrix

SRS §7.1 requires the design to name the mechanism for each invariant. The *primary* mechanism is the one that guarantees the invariant even if application code is wrong; the *secondary* one gives users good error messages or defends in depth. Every row has an automated test named after the invariant (NFR-MNT-03), and the concurrency-sensitive ones (marked ⚡) also have a parallel-transaction test.

| INV | Primary mechanism | Secondary mechanism |
|---|---|---|
| INV-01 eligibility at broadcast | Eligibility evaluated inside the submit/expand transaction; candidate pharmacy rows read `FOR SHARE` so their state, pause and targets cannot change until commit ⚡ | Re-check at send time; stale sends discarded (FR-NOT-032) |
| INV-02 one broadcast per (request, pharmacy) | `UNIQUE (request_id, pharmacy_id)`; inserts use `ON CONFLICT DO NOTHING` ⚡ | Expansion query excludes existing broadcasts |
| INV-03 no patient identity to staff | **By construction**: staff-facing query handlers select from views that contain no patient columns; staff DTO schemas are `zod.strict()`. **Remaining risk:** a typed medicine name (ADR-0026) is the patient's own text; numbers, links and handles are refused, but a person's name cannot be recognised with certainty | Contract tests assert forbidden field names never appear; property test renders random requests and scans output for phone-number patterns |
| INV-04 one holding reservation per line | Partial unique index on `reservation_line(request_line_id) WHERE holds_line`; `holds_line` maintained by trigger from the reservation's state ⚡ | Request row `FOR UPDATE` serialises reservation attempts per request |
| INV-05 one current response; reserved qty ≤ response qty | Partial unique index on `response(request_line_id, pharmacy_id) WHERE superseded_at IS NULL` ⚡; trigger on `reservation_line` insert compares quantity with the referenced current response; trigger on `response` insert allows `PARTIAL` only with fewer packs than asked for | Command validation |
| INV-06 deadlines fixed at creation | Deadlines stored as columns at creation with `param_version`; a hold begins at confirmation and takes the values of that moment, while a reopening extends the request and takes the values the request began with; no code path recomputes them (`expires_at` is extended only by FR-REQ-032, FR-REQ-045 and FR-RES-013, which use snapshotted steps) | Unit tests change parameters mid-life and assert unchanged deadlines |
| INV-07 amend only while open and unreserved | Guarded `UPDATE … WHERE request.state = 'OPEN' AND broadcast.answer_until > now() AND NOT EXISTS (holding reservation_line at this pharmacy)`; amend takes the request row `FOR SHARE`, which conflicts with reservation's `FOR UPDATE` ⚡ | Command validation |
| INV-08 terminal states final | `BEFORE UPDATE OF state` trigger checks `kernel.allowed_transition(entity, from, to)`; terminal states have no outgoing rows | Domain state machines in `domain/` |
| INV-09 no controlled products | `BEFORE INSERT` triggers on `request_line`, `response` (alternative, or the product chosen for a typed name), `reservation_line`, `listing`, `wanted_post` call `catalogue.assert_product_allowed()` which reads the product `FOR SHARE` and refuses an empty one. `CHECK`: a request line has exactly one of product, group or typed name (or the mark that its text was deleted). A trigger compares a typed name with the blocked names in three scripts, as whole words, at the beginning of a word and in neighbouring words written together, after `catalogue.same_letters()` and `catalogue.comparable()` have brought both to one spelling, with digits also read as letters (ADR-0026). It also refuses letters of other alphabets, phone numbers, links and handles (FR-REQ-017), and counts `P-68` behind a lock for the patient. `catalogue.controlled_name` holds the names of the national list and those that administrators have blocked. The import changes only its own (`official`) | Catalogue search never returns controlled products to patients, and answers their names and brands (`catalogue.controlled_name`), anywhere in the text and in three scripts, with "cannot be asked for here"; staff can answer "cannot be asked for here" |
| INV-10 listing shelf life | `CHECK (expiry_date - created_local_date BETWEEN min_shelf_days AND max_shelf_days)` using snapshotted bounds; daily job + guarded update move listings to `EXPIRED` below `P-14` | Marketplace queries filter on `auto_expire_on > today` |
| INV-11 no stock or holder-set exposure | `response.shown_at` says which offers the patient has seen. A trigger lets only those be reserved, and only of those does the patient hear that they were taken back. `P-11` holds at one time, not over the whole life of a request (issue 92). **By construction**: no endpoint, view or export joins product → set of pharmacies except the patient's own request view (capped at `P-11` in SQL) and research exports | dependency-cruiser rule forbids Redistribution/Catalogue facades from exposing response data; ZAP + manual authorisation test (NFR-SEC-15) |
| INV-12 listing quantities balance | `CHECK (listed_qty = available_qty + committed_qty + transferred_qty)` and non-negativity checks; all changes are single guarded `UPDATE`s ⚡. Every decrease of `committed_qty` adds the same amount to `available_qty` or `transferred_qty`, whatever the listing's state | Offer state machine; new offers require `state = 'ACTIVE'`, so stock on an ended listing cannot be offered |
| INV-13 B2B anonymity until acceptance | Counterpart details are read only through a query that joins on `offer.state IN ('ACCEPTED','COMPLETED',…)`; listing/offer DTOs carry no identity fields; notes pass the contact-data filter | Contract tests; photo re-encoding strips EXIF (FR-B2B-011) |
| INV-14 exactly one audit record per transition | `AFTER INSERT OR UPDATE OF state` trigger on each core table writes the audit row in the same transaction; it raises if the transaction has not set the actor context (`SET LOCAL dawa.actor_*`) | Test counts audit rows per transition; ADR-0016 |
| INV-15 pickup code unique, single use | Partial unique index on `reservation(pharmacy_id, pickup_code_mac) WHERE state IN ('PENDING_CONFIRMATION','CONFIRMED')`; redemption is a guarded update from `CONFIRMED` ⚡ | Lookup throttling (`P-27`) |
| INV-16 exactly one owner | Partial unique index on `staff_membership(pharmacy_id) WHERE role = 'OWNER' AND active` (at most one) + deferred constraint trigger asserting exactly one at commit (at least one) | Ownership transfer is one command |
| INV-17 patient xor staff | `account.kind` plus composite foreign keys `(account_id, kind)` from `patient_profile` (kind = patient) and `staff_profile` (kind = staff): a row in the wrong profile table cannot exist | `staff_linked` flag set by trigger when a patient's `phone_bidx` matches a staff account |
| INV-18 licence uniqueness; protected fields | Partial unique index on `licence_no_norm WHERE state NOT IN ('REJECTED','DEACTIVATED')`; trigger blocks direct updates of licence, legal name and location outside the re-verification command (which sets a transaction flag). Built (issue 73): the flag is `dawa.licence_checked`; the same trigger refuses to verify a pharmacy without a legal name (DR-01) | Command validation; each of the facts is changed once without the flag in a test |
| INV-19 no recalled items in live B2B | Recall insert locks the product first (`FOR NO KEY UPDATE`, §10.5) and withdraws affected listings/offers in the same transaction (FR-ADM-041); `assert_product_allowed()` also checks batch recalls | Daily consistency check job |
| INV-20 no patient data in third-party messages | **By construction**: renderers accept only `AlertContent`, a type with no patient fields; Notification may not import Identity's patient types (FF-01) | Output scanner in the dispatcher rejects any payload matching phone or coordinate patterns and raises an alert |
| INV-21 only verified pharmacies act | Authorisation policy `requireActivePharmacy`; state-changing SQL joins `pharmacy.state IN ('VERIFIED','PENDING_CHANGE')` in its `WHERE` clause | Suspension or deactivation ends the pharmacy's reservations in the same transaction (§10.5, FR-ADM-004) |
| INV-22 UTC storage, Baghdad calendar | `timestamptz` only (FF-05); `timezone = 'UTC'` on the role; one calendar in the database (§16.3) | Tests around midnight and month ends |
| INV-23 positive integer quantities, IQD integers | Column types and `CHECK`s | zod schemas (`int().positive()`) |
| INV-24 no self-dealing | `CHECK (buyer_pharmacy_id <> seller_pharmacy_id)` | Marketplace hides own listings (FR-B2B-012) |
| INV-25 lines immutable after draft | Trigger on `request_line` rejects insert/update/delete unless parent `request.state = 'DRAFT'`. The one update it allows later removes the typed text and sets `typed_deleted_at` | No update endpoint exists |
| INV-26 cell fixed; radius only grows | Trigger on `request`: `h3_cell`/`cell_centre` immutable after `OPEN`; `NEW.radius_m >= OLD.radius_m`; `expansions <= max_expansions` | Command validation |
| INV-27 reservation lines from one request with positive responses | Composite FKs `(request_line_id, request_id)` → `request_line(id, request_id)` and `(reservation_id, request_id)` → `reservation(id, request_id)`, and `(request_id, patient_id)` → `request(id, patient_id)` for the patient; trigger checks the response is current, positive and from the same pharmacy, and that the product is the requested one or the one in the response | Command validation |
| INV-28 reserve only at open, verified pharmacy | Trigger: pharmacy row `FOR SHARE`, then `pharmacy.is_open(id, now())` in a statement of its own, so that it sees the hours after a wait ⚡ | UI marks "closed now" (FR-RSP-025) |
| INV-29 patient concurrency quotas | Advisory lock of the patient (`kernel.lock_patient`) before counting open requests / active reservations, so two parallel submissions cannot both pass; two triggers take it and count again. Not the row of the patient, because it belongs to `identity` ⚡ | Trust & Safety policy messages |
| INV-30 no broadcast to own pharmacy | Eligibility query excludes pharmacies with an active staff member whose `phone_bidx` equals the patient's | Staff-linked quota `P-06s` |
| INV-31 no patient link older than `P-19` | `retention.requestPseudonymise` sets the patient links to `NULL`; audit rows carry only a daily patient pseudonym whose key is destroyed after `P-19` days (ADR-0016) | Daily check query counts linked rows older than `P-19` (must be 0); alert if the job is late |

### 10.4 Key DDL excerpts

```sql
-- INV-17: an account is exactly one kind; profile tables can only reference the right kind
CREATE TABLE identity.account (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        text NOT NULL CHECK (kind IN ('patient','staff','admin','researcher')),
  phone_enc   bytea,                       -- envelope-encrypted E.164 (ADR-0015)
  phone_bidx  bytea UNIQUE,                -- HMAC-SHA256(key_bidx, E.164)
  state       text NOT NULL,
  UNIQUE (id, kind)
);
CREATE TABLE identity.patient_profile (
  account_id uuid PRIMARY KEY,
  kind       text NOT NULL DEFAULT 'patient' CHECK (kind = 'patient'),
  FOREIGN KEY (account_id, kind) REFERENCES identity.account (id, kind)
);

-- INV-02
CREATE TABLE discovery.broadcast (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id   uuid NOT NULL REFERENCES discovery.request (id),
  pharmacy_id  uuid NOT NULL REFERENCES pharmacy.pharmacy (id),
  ring         smallint NOT NULL CHECK (ring >= 0),
  distance_band text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  answer_until timestamptz NOT NULL,        -- = expires_at; not moved by FR-REQ-045; now() on close or cancel
  UNIQUE (request_id, pharmacy_id)
);

-- INV-04 and INV-27
CREATE TABLE reservation.reservation_line (
  reservation_id  uuid NOT NULL,
  request_id      uuid NOT NULL,
  request_line_id uuid NOT NULL,
  response_id     uuid NOT NULL REFERENCES discovery.response (id),
  product_id      uuid NOT NULL REFERENCES catalogue.product (id),
  quantity        integer NOT NULL CHECK (quantity >= 1),
  collected_qty   integer CHECK (collected_qty BETWEEN 0 AND quantity),
  holds_line      boolean NOT NULL DEFAULT true,
  PRIMARY KEY (reservation_id, request_line_id),
  FOREIGN KEY (reservation_id, request_id)  REFERENCES reservation.reservation (id, request_id),
  FOREIGN KEY (request_line_id, request_id) REFERENCES discovery.request_line (id, request_id)
);
CREATE UNIQUE INDEX reservation_line_one_holder
  ON reservation.reservation_line (request_line_id) WHERE holds_line;

-- INV-15
CREATE UNIQUE INDEX reservation_pickup_code_active
  ON reservation.reservation (pharmacy_id, pickup_code_mac)
  WHERE state IN ('PENDING_CONFIRMATION', 'CONFIRMED');

-- INV-12 and INV-24
CREATE TABLE b2b.listing (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id      uuid NOT NULL REFERENCES pharmacy.pharmacy (id),
  listed_qty       integer NOT NULL CHECK (listed_qty >= 1),
  available_qty    integer NOT NULL CHECK (available_qty >= 0),
  committed_qty    integer NOT NULL DEFAULT 0 CHECK (committed_qty >= 0),
  transferred_qty  integer NOT NULL DEFAULT 0 CHECK (transferred_qty >= 0),
  expiry_date      date NOT NULL,
  created_local_date date NOT NULL,          -- Asia/Baghdad date at creation
  min_shelf_days   integer NOT NULL,          -- snapshot of P-14
  max_shelf_days   integer NOT NULL,          -- snapshot of P-13
  CONSTRAINT inv12_balance CHECK (listed_qty = available_qty + committed_qty + transferred_qty),
  CONSTRAINT inv10_window  CHECK (expiry_date - created_local_date BETWEEN min_shelf_days AND max_shelf_days)
  -- state, product, batch, price … omitted
);
ALTER TABLE b2b.offer ADD CONSTRAINT inv24_no_self_dealing
  CHECK (buyer_pharmacy_id <> seller_pharmacy_id);

-- INV-16: at most one owner (index) and at least one (deferred trigger)
CREATE UNIQUE INDEX staff_membership_one_owner
  ON pharmacy.staff_membership (pharmacy_id) WHERE role = 'OWNER' AND active;
CREATE CONSTRAINT TRIGGER staff_membership_owner_exists
  AFTER INSERT OR UPDATE OR DELETE ON pharmacy.staff_membership
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION pharmacy.assert_exactly_one_owner();
```

### 10.5 Concurrency control

| Concern | Rule |
|---|---|
| Isolation level | `READ COMMITTED`, set by the application for every transaction, plus explicit row locks and constraints. `SERIALIZABLE` is available through a `withSerializableRetry()` helper for rare multi-row checks, but no R1 path needs it; this avoids pervasive retry logic. |
| Lock order | product → patient → request → reservation → offer → listing → pharmacy; several rows of one table in ID order. Any transaction that locks more than one of these follows the order. The lock of a patient is an advisory lock with the ID, `kernel.lock_patient`. A handler that starts from a child row (for example a reservation timer that may reopen its request) first locks the parent request, then the child. A reservation is only locked by whoever holds its request, so it does not matter whether the pharmacy comes before or after the reservation: commands on one reservation take the pharmacy first, a suspension takes it last. |
| Products | Every command that inserts a row naming a product (request line, alternative, reservation line, listing, wanted post) takes the product `FOR SHARE` as its **first** lock; the triggers of INV-09 and INV-19 then find it already held. A recall takes it `FOR NO KEY UPDATE`, so it waits for running commands and blocks new ones, without blocking foreign-key checks. Handing over takes the products `FOR SHARE` too, before the request and the reservation, so a recall comes before it or after it (QS-23). |
| Pharmacy suspension and deactivation | Commands that create something take the pharmacy row last, `FOR SHARE`. The suspension transaction locks the affected requests, reservations, offers and listings in order, then the pharmacy `FOR UPDATE`, and reads the affected rows again. If a new one appeared in between, it rolls back and retries. After it commits, no new one can be created. |
| Guarded transitions | Every state change is `UPDATE … SET state = $to WHERE id = $id AND state = $from [AND deadline > now()] RETURNING …`. Zero rows means "someone else got there first or the deadline passed"; the handler reports the current state. |
| Optimistic concurrency for edits | Profile-like resources (pharmacy profile, hours, listings) carry a `version` integer; `PATCH` requires `If-Match`; mismatch → `412 Precondition Failed`. |
| Idempotent writes | `Idempotency-Key` (UUID) header on every non-idempotent `POST`. The key row is inserted in the same transaction as the business change; a concurrent duplicate blocks on the key's unique index until the first commits, then returns the stored response. Same key with a different body → `422`. A refused command is not remembered. Keys belong to one account and expire after 24 h. The browser keeps the key of a command without an answer for one minute, or until another command is answered: a second touch in that time is a repeat, a later one is a new wish. A refusal by a guard (`401`, `403`, `429`) after a lost try says nothing about that try, so the key stays. |
| Inbound duplicates | Telegram `update_id` primary key table; callback tokens single-use; push/SMS delivery reports keyed by provider message ID. |
| Deadlocks and serialisation failures | Caught by the transaction helper and retried up to 3 times with jitter; counted as a metric (a rising count means a lock-order bug). |
| Connection pool | API: 10 connections per instance; worker: 10; plus 1 dedicated `LISTEN` connection per API instance. As long as the jobs run inside the API, up to 4 more for pg-boss, one of them its own `LISTEN`: 15 in all. PostgreSQL `max_connections` sized for ≤ 4 instances of each role with headroom. A pooler (PgBouncer in transaction mode) is not used in R1 because `LISTEN` and session-level features complicate it; it is the first step if instances grow (§19). |

### 10.6 Indexing and critical queries

| Query | Index | Expected cost at design load |
|---|---|---|
| Eligible pharmacies within radius of the cell centre | GiST on `pharmacy.location` (`geography`), partial `WHERE state IN ('VERIFIED','PENDING_CHANGE')` | ≤ 100 rows scanned; sub-millisecond |
| Patient's open requests / active reservations (quotas) | Partial indexes `request(patient_id) WHERE state IN ('OPEN','SATISFIED') AND reopen_count = 0`, `reservation(patient_id) WHERE state IN ('PENDING_CONFIRMATION','CONFIRMED')` | Index-only |
| Staff live board | `broadcast(pharmacy_id, created_at DESC)` joined to open requests | ≤ a few hundred rows |
| Overdue deadlines (sweeper) | Partial indexes on each deadline column `WHERE state IN (<active states>)` | Index range scan |
| Catalogue search | GIN `gin_trgm_ops` on `product_name.search_key`. Exact parts of names first; similar names only if nothing fits (`<%`). The domain code ranks the candidates and groups them by `product.family` (ADR-0027) | p95 below 300 ms for 20k products (NFR-PERF-03), held by a test |
| Rolling quota counts (P-06, P-53, P-54) | Planned: `request(patient_id, submitted_at)`. Today the index on `patient_id` finds the few requests of one patient | ≤ dozens of rows per patient |

### 10.7 Parameters and feature flags

Parameters (SRS Appendix B) are stored in `admin.parameter_set` as immutable versions: a change creates version *n+1* with the full set, the actor and reason (FR-ADM-022), after validating ranges and cross-parameter constraints (FR-ADM-020). Whoever needs a value reads the newest version in its own transaction. There is no copy in the memory of a process: it would save one lookup by primary key, and could be old or come from a change that was undone. If a measurement ever shows the need, a copy accepts only higher versions and is never filled inside a transaction. Two changes at the same moment wait for each other (advisory lock). Migrations that bring new parameters write the next version themselves; a default that was released never changes. A deadline is computed from the *fixed* parameters at the moment its entity or transition begins, and stored. `param_version` on the entity says which version, also for fixed steps that come later, such as `P-63` and `P-66` (INV-06); *live* parameters are read from the current version at check time (FR-ADM-021). Values are for staff and administrators (SRS §9.3); a patient only gets the one limit that their counter of packs shows anyway (`P-23`). Feature flags use the same mechanism. Turning B2B off hides routes through a guard and pauses B2B jobs without touching data (FR-ADM-030).

### 10.8 Retention and pseudonymisation

Scheduled pg-boss jobs implement SRS §9.4; each run writes an evidence row (`job, cutoff, rows_affected, started_at, finished_at`) as NFR-PRIV-05 requires.

| Job | Schedule | Action |
|---|---|---|
| `retention.otp` | hourly | Delete OTP challenges older than 24 h |
| `retention.requestPseudonymise` | daily 03:10 Baghdad | For requests ended more than `P-19` days ago: set the patient link to `NULL` on the request, its reservations, its notification records and reports about it, drop `note`, coarsen `cell` to H3 resolution 7. No per-patient pseudonym is kept, because whoever holds its key could rebuild the profile (INV-31) |
| `retention.typedNames` | daily | Remove the text of typed medicine names older than `P-69` days, also in the review queue; also runs in the pilot (ADR-0026) |
| `retention.auditPatientKeys` | daily | Destroy the patient-pseudonym key of the day `P-19` days ago (FR-AUD-007) |
| `retention.notificationContent` | daily | Null message bodies older than 30 days; keep delivery metadata |
| `retention.deviceFingerprint` | daily | Delete fingerprints older than `P-18c` |
| `retention.accountDeletion` | hourly | Complete deletions requested `P-18b` days ago (FR-ACC-022): erase phone, name, push subscriptions, sessions; pseudonymise history |
| `retention.audit` | monthly | Runs as the `audit_retention` role: verify the hash chain, write a signed anchor of the new chain start, then delete records older than `P-18d` (ADR-0016) |
| `retention.staffAccounts` | monthly | Pseudonymise staff inactive more than 12 months |

Logs, traces and error events live outside PostgreSQL, so no job deletes them. Their retention is set in the telemetry backend and in Sentry to `P-60` days (default 14), well below `P-19`, so telemetry cannot re-link requests that `retention.requestPseudonymise` has already pseudonymised (NFR-OBS-07). The setting is checked at each release (ADR-0019).

**Backups.** A backup keeps deleted data and destroyed keys for up to 30 more days (NFR-REL-02). The privacy notice says so. After any restore, all retention jobs run before the system is opened to users.

### 10.9 Backup and recovery

| Requirement | Mechanism |
|---|---|
| RPO ≤ 15 min (NFR-REL-01) | Continuous WAL archiving with `archive_timeout = 60s` to object storage in a **different region and provider account** than the database; managed point-in-time recovery where the provider offers it |
| Daily encrypted backups, 30 days (NFR-REL-02) | Nightly base backup (provider snapshot or pgBackRest), encrypted with a key held outside the database provider; 30-day lifecycle rule |
| RTO ≤ 4 h | Documented, rehearsed restore runbook: provision database from base backup + WAL to a target time, point the app at it, run smoke tests. Infrastructure as code makes the rest of the stack re-creatable in < 1 h. |
| Monthly restore test | A scheduled GitHub Actions workflow restores the latest backup into a throw-away instance, runs the invariant checks and the audit-chain verifier, and records the timing |
| Regional disaster | Backups live in another region, so a total loss of the primary region is recoverable within RTO by restoring elsewhere (§12.4 explains why this matters for the Middle East) |

### 10.10 Schema migrations

Migrations are SQL files generated by drizzle-kit and then hand-edited for constraints, triggers and data moves; each is reviewed in the PR (NFR-MNT-07). They follow **expand → migrate → contract**: add the new structure in a backward-compatible way, deploy code that writes both, backfill, switch reads, and remove the old structure in a later release. This keeps every deployment rolling-compatible (old and new API instances can run at once) and makes rollback a code rollback, not a schema rollback. Migrations run as a one-off job before the new image receives traffic; a lock timeout (`SET lock_timeout = '5s'`) prevents a migration from stalling production traffic.

### 10.11 Research store

Research exports (FR-RSH-010…014) are written by a worker job into a **separate database** with its own role (NFR-ETH-03). The job reads operational data through a read-only role, filters to consenting patients and participating pharmacies, replaces identifiers with per-export keyed pseudonyms, coarsens timestamps where NFR-PRIV-08 requires, writes the manifest and data dictionary, and logs the export in the audit trail. Researchers' credentials grant access to the research database only; they have no role on the operational database (FR-RSH-015). The leakage simulator runs on synthetic data or an isolated restored copy, never on production (FR-RSH-023); the production database role it would need does not exist.

---

## 11. Integration architecture

### 11.1 HTTP API

| Aspect | Design |
|---|---|
| Style | REST over HTTPS, JSON (UTF-8), resource-oriented with explicit command sub-resources for state transitions (`POST /requests/{id}/submit`, `/expand`, `/close`) so that each transition is one auditable operation |
| Versioning | Path prefix `/v1`; additive changes only within a version; breaking changes create `/v2` with a deprecation window (needed once R2 apps are in app stores) |
| Contract | zod schemas in `packages/contracts` → OpenAPI 3.1 document in `docs/openapi.json`, written with `pnpm openapi`; CI makes it again and fails if it differs. The server does not show it; the server validates every request and every response against the same schemas (NFR-MNT-05). A field that the contract does not know never leaves the server (INV-03): a strict shape turns the answer into a 500, another one drops the field. The routes for sign-in, accounts and staff follow, after both authors have read the change; until then only the tests check their answers |
| Errors | RFC 9457 `application/problem+json` with stable `type` URIs (e.g. `…/problems/quota-exceeded`), a stable `code`, and `instance` = correlation ID. The server sends no text for the person: the web app has one for each code in three languages, which says what went wrong and what to do (NFR-USE-04, ADR-0014). All codes: `docs/guides/errors.md`. `Retry-After` comes as a header. Two extension fields help the person: `until`, when the same wish is refused only for some time, and `requestId`, the person's own request that is there already |
| Idempotency | `Idempotency-Key` required on non-idempotent `POST` (§10.5), except where the answer holds a secret or belongs to signing in (§20.1) |
| Concurrency | `ETag` / `If-Match` on editable resources |
| Pagination | Cursor-based (`?cursor=…&limit=…`), opaque cursors |
| Time | ISO 8601 UTC with `Z` (IF-COM-01) |
| Rate limits | `429` with `Retry-After`; `RateLimit` headers per the IETF draft |
| Live updates | `GET /v1/streams` (SSE, §11.7). The server chooses the topics from the session: the own patient or the own pharmacies. The stream ends with the session |
| Same-origin | Each web app calls `/api/*` on its own origin; Cloudflare routes it to the API. No CORS is needed, cookies stay host-only, and CSRF is simpler (§13.6) |

Main resources (illustrative):

| Resource | Operations | Actor |
|---|---|---|
| `/v1/session`, `/v1/join`, `/v1/account/*` (pilot, §13.6); `/v1/auth/otp`, `/v1/auth/otp/verify`, `/v1/auth/staff/login`, `/v1/auth/totp`, `/v1/auth/passkeys`, `/v1/auth/recovery`, `/v1/sessions` | sign-in, sign-out, list/revoke sessions | All |
| `/v1/medicines?text=`, `/v1/medicines/{id}`, `/v1/medicines/recalled` | search, one medicine with all its strengths, and those of which all packs are recalled now, which the search does not find | All signed-in |
| `/v1/requests`, `/{id}/submit`, `/{id}/expand`, `/{id}/close`, `/{id}/cancel`, `/{id}/responses` | create draft, transitions, live responses | Patient (own) |
| `/v1/reservations`, `/{id}/cancel` | create, cancel, view | Patient (own) |
| `/v1/reservations/recalled` | what the patient has collected in the last `P-18a` days and is recalled entirely (FR-ADM-044) | Patient (own) |
| `/v1/pharmacies/{id}/broadcasts`, `/v1/broadcasts/{id}/responses`, `/v1/pharmacies/{id}/broadcasts/search` | live board, answer, search of closed requests (a `POST` that only reads: what somebody types stands in no address) | Staff (own pharmacy) |
| `/v1/pharmacies/{id}/broadcasts/numbers`, `/v1/pharmacies/{id}/reservations/numbers` | how this pharmacy answers, and what becomes of its reservations, over 7 and 30 days. Two addresses, because each module counts its own tables | Pharmacist and owner of that pharmacy, only with `OWN_NUMBERS=on` (CR-39); administrator |
| `/v1/parameters`, `/v1/parameters/changes`, `/v1/parameters/change` | limits and times with their ranges, the latest changes, change one | Administrator; a change only with a passkey of the last 15 minutes |
| `/v1/typed-names`, `/v1/typed-names/check` | what patients have typed, without who and where; nothing is to do | Administrator |
| `/v1/blocked-names`, `/v1/blocked-names/block`, `/v1/blocked-names/allow` | names that administrators have blocked, beside the national list; block one, allow it again | Administrator; a change only with a passkey of the last 15 minutes |
| `/v1/recalls`, `/v1/recalls/{recallId}/end` | what authorities have recalled; record one, end it. Pharmacies and patients see it at the medicine itself | Administrator |
| `/v1/pharmacies/{id}/reservations`, `/{rid}/confirm`, `/decline`, `/collect`, `/cancel`, `/not-dispensed`, `/v1/pharmacies/{id}/pickup-lookup` | reservation handling | Staff |
| `/v1/pharmacies`, `/{id}/profile`, `/hours`, `/exceptions`, `/staff`, `/telegram-links`, `/pause` | onboarding and management | Owner / staff |
| `/v1/alerts/devices`, `/{id}/test`, `/{id}/remove`, `/v1/alerts/receipts` | add a device, test alert, remove a device, delivery receipt | Patient (own), staff (own) |
| `/v1/b2b/listings`, `/v1/b2b/offers`, `/v1/b2b/wanted` | marketplace | Pharmacist / Owner |
| `/v1/admin/*` | verification, catalogue, recalls, flags, sanctions, audit | Admin (admin origin only) |
| `/v1/research/*` | consent stats, aggregates, exports | Researcher (admin origin only) |

### 11.2 Telegram Bot API (IF-SW-01), optional

This channel is behind a feature flag and is not needed for the pilot (ADR-0020). Telegram has been blocked in federal Iraq since November 2026, and the Kurdistan Region has passed the order to internet providers (SRS A-03). Its API still accepts messages for users who can no longer open the app, so successful sends prove nothing: only a tap by linked staff counts as evidence that the channel works (FR-NOT-015).

**Inbound.** Updates arrive by webhook at `POST https://hooks.dawa.example/telegram/{random-path-segment}`, a dedicated hostname with no session audience. `setWebhook` is called with a `secret_token`, which Telegram echoes in the `X-Telegram-Bot-Api-Secret-Token` header; the API compares it in constant time and rejects mismatches (NFR-SEC-05). `allowed_updates` is limited to `message`, `callback_query` and `my_chat_member`. Bot **privacy mode stays on**, so in groups the bot receives only commands and replies to itself — it never sees pharmacists' other group conversation (data minimisation). Every update is de-duplicated by `update_id` inside the handling transaction.

**Callback data.** Inline buttons carry `v1:<22-char base64url token>` (16 random bytes), well under Telegram's 64-byte limit. The server stores only `SHA-256(token)` with `(action, entity_id, pharmacy_id, expires_at, used_at)`. Tokens are bound to a pharmacy, not to a person, because any linked staff member in a group may answer; the *actor* is authorised at tap time from `from.id` → linked active staff of that pharmacy (FR-NOT-007). State-changing tokens are single-use.

**Linking (UC-33).** The dashboard creates a one-time link token (`P-37`, 15 min, single-use) and shows a deep link `https://t.me/<bot>?start=<token>` for a personal chat or `?startgroup=<token>` to add the bot to a pharmacy group. The bot binds the chat to the staff member or pharmacy and confirms in both places.

**Outbound: the dispatcher (ADR-0011).** All sends and edits go through one dispatcher, run by exactly one worker at a time (leader election with a PostgreSQL advisory lock; a standby takes over within seconds if the leader dies).

```mermaid
flowchart LR
    subgraph Q["pg-boss queues (persistent)"]
        Q0["P0 reservation alerts<br/>and reservation edits"]
        Q1["P1 first-ring broadcasts"]
        Q2["P2 response edits,<br/>expansion broadcasts"]
        Q3["P3 closure edits, digests,<br/>B2B notices"]
    end
    subgraph D["Dispatcher (leader only)"]
        PICK["Pick highest priority<br/>whose chat bucket has a token"]
        GB["Global token bucket<br/>25 msg/s (below ~30/s limit)"]
        CB["Per-chat buckets<br/>private 1 msg/s, group 20 msg/min"]
        SEND["Bot API call"]
    end
    Q0 & Q1 & Q2 & Q3 --> PICK --> GB --> CB --> SEND
    SEND -- "200" --> OK["record sent / edited"]
    SEND -- "429 retry_after" --> BACK["pause bucket for retry_after,<br/>re-queue same priority"]
    SEND -- "400/403 permanent" --> BROKEN["mark target broken,<br/>notify owner (FR-NOT-013)"]
    SEND -- "5xx / timeout" --> RETRY["exponential back-off,<br/>≤ P-45 attempts (FR-NOT-012)"]
```

Design rules: (1) limits are configured below Telegram's documented guidance (about one message per second per chat, 20 per minute per group, ~30 per second overall) because Telegram does not publish exact limits and they can change; (2) `retry_after` from a 429 is always honoured; (3) priority order puts reservation alerts first because a delayed hold costs the patient their medicine, while a delayed closure edit costs nothing — stale buttons are already rejected server-side; (4) the per-pharmacy hourly cap and digests (`P-12`, `P-47`, FR-NOT-030) are applied *before* enqueue, so they reduce load rather than queue it; (5) a closure edit is dropped if the message was already edited to its final state.

### 11.3 Code gateway: WhatsApp and SMS (IF-SW-02)

An `OtpSender` port with one adapter per provider and channel (ADR-0021, TBD-05). Channels are tried in the order of `P-62`. If no delivery report arrives, the patient can request a new code by the other channel after `P-17d` seconds; the system never sends one code by two channels, because each send costs money and widens interception. The SMS text is "Dawa code: NNNNNN" plus the app's domain-bound line for WebOTP autofill; WhatsApp uses an approved authentication template. Delivery reports arrive at a signed webhook. A circuit breaker per channel opens after repeated failures and moves traffic to the other channel. If both are open, the PWA tells users that codes are delayed; existing sessions and passkeys keep working (NFR-REL-04). Cost controls are part of AC-02 and apply across both channels.

### 11.4 Web Push (IF-SW-04)

**Common.** VAPID keys are in the secrets manager. On `404/410` from the push service a device is marked broken (FR-NOT-013) until the person switches it on again or removes it. Payloads are encrypted end to end to the browser (RFC 8291), so push services cannot read them; content still follows INV-20. A subscription endpoint is a URL supplied by the client, so the server sends only to an allow-list of known push-service hosts (T-26). **Built so far** (issues 44, 228, 258): staff add and remove devices, and get alerts for tests, requests and reservations, each with a receipt. Open pharmacies get a check alert. Nothing is sent to patients yet, and production sends nothing until the addresses and keys are encrypted.

**Staff (primary alert channel, ADR-0020).**

- *Lifetime.* A staff subscription belongs to the account of the person and a device (CR-37), not to a session, because staff sessions end after 12 idle hours and night alerts must still arrive. A browser has one subscription for each address, so a subscription for each pharmacy could not exist. Just before sending, the job asks where the person works now: a person who was removed from a pharmacy gets none of its alerts from that moment. The subscription is deleted when the person signs out on that device or removes it, when a device is reported lost and replaced, and when they work at no pharmacy any more. Sessions that end because of time, or because the person was removed from one of several pharmacies, do not delete it. If the device has no valid session, the alert names no medicine and asks the staff member to sign in (FR-NOT-014).
- *Sending.* A new request adds one job for each pharmacy, and a reservation one for its pharmacy, in the same transaction. That job writes one `delivery` for each device of everybody who works there, and adds one job for each. A unique key over what the alert is about, the device and the round makes sure that a job that runs twice writes nothing twice. Only if the server dies between sending and noting it, a phone rings a second time, with the same alert in the same place. Before sending, the last job looks again: a request must be open and not answered, its pharmacy open and not paused, a reservation not decided, and the person must work there. Otherwise the delivery is stored as not needed. A reservation is announced again every `P-67` minutes, and each of these alerts is good until the next one. Urgency is `high`, and the TTL is the time left. The `Topic` is an HMAC of kind and pharmacy: of what waits while a phone is off, only the newest arrives. Its key is the `auth` secret of the browser, which the push service does not know. With a plain hash, the service could try all pharmacies and see who works together. Five sends run at the same time, and reservation alerts have their own queue. No global pacing is needed.
- *Recalls.* A recall of a medicine adds one job, which adds one for each pharmacy that holds the medicine. It rings once there, whatever the number of reservations and also while the pharmacy is closed, and not any more when the recall has ended or nothing is held (FR-ADM-044).
- *Content.* The kind and the number of the pharmacy, because a person can work at two. No medicine, and nothing about a patient. A tap opens the page of that pharmacy.
- *Receipts.* On each push the service worker shows the alert and posts a single-use receipt token to `/v1/alerts/receipts`. The database holds only its SHA-256, and a wrong, used or late token gets the same answer. Receipts set `last_confirmed_at` on the target.
- *Check alert.* At each opening time the worker sends a visible "Alerts are working" notification, because browsers do not permit silent pushes reliably. A target without a receipt for `P-61` hours stops counting as working, the owner is told, and a pharmacy with no working target stops receiving broadcasts (FR-PHA-038). **Built** (issue 258), without the last two: nobody sends the owner a message, and such a pharmacy still receives broadcasts. A check is due at the opening and again after each `P-61` hours; for a pharmacy that never closes, at 9:00 in Baghdad, or in steps of `P-61` hours from there if that is not a whole number of days. Periods that touch, such as a night on duty before a normal day, are one opening. A clock looks once a minute, and a unique index allows one check for each due time and device. Checks have a queue of their own, because many pharmacies open at the same minute. Ten minutes after a check a pharmacy without evidence counts as not reached; without any device, at once. The clock tells open pages of each change, and of the first state after a start of the server. They do not ask by themselves, which would keep people signed in (NFR-SEC-10). News makes them ask once, so a pharmacy that closes without a warning sends none. `delivery` and `last_confirmed_at` show when a phone was switched on, so they are personal data and are deleted with the rest (issue 62).
- *Limits.* On iOS, Web Push needs iOS 16.4 or later and a Home Screen install. Some Android phones delay pushes in battery-saving mode, so every pilot device is tested (SRS G1-09).

**Patients.** Subscriptions are stored per session. Pushes are coalesced per request (`P-46`) and follow FR-NOT-021 (discreet mode hides medicine names). On older iOS (OE-01 allows iOS 15) the PWA relies on the open-page SSE stream and in-app notices (R-08).

### 11.5 Object storage and uploads (IF-SW-05)

```mermaid
flowchart LR
    C["Client"] -- "1. request upload URL" --> API["API"]
    API -- "2. presigned PUT (size, type, 5 min)" --> C
    C -- "3. PUT file" --> QB[("quarantine bucket")]
    QB -- "4. job upload.process" --> W["Worker"]
    W -- "5. sniff type, check size,<br/>re-encode images (strip EXIF),<br/>scan PDFs" --> AV["ClamAV"]
    W -- "6a. clean: move" --> PB[("private bucket")]
    W -- "6b. infected or invalid: delete,<br/>security event" --> X["rejected"]
    U["Authorised viewer"] -- "7. GET via API" --> API
    API -- "8. short-lived signed GET (60 s)" --> U
```

Buckets block public access, use server-side encryption, and have lifecycle rules matching retention (licence documents: pharmacy active + 12 months).

### 11.6 Maps (IF-SW-03)

The PWA and dashboard use MapLibre GL JS with a vector-tile extract of OpenStreetMap for the service area, stored as one PMTiles file in the public tiles bucket behind the CDN. Tile requests therefore go only to Dawa's own domain. OSM attribution is shown on every map (NFR-LEG-02). Address search uses a locally held gazetteer of districts and landmarks in the database; no patient text or location is sent to a geocoder (NFR-PRIV-07).

### 11.7 Server-Sent Events (ADR-0012)

Each API instance keeps one dedicated connection that `LISTEN`s on a few channels (`patient_events`, `pharmacy_events`). Transactions call `pg_notify(channel, payload)`; PostgreSQL delivers notifications only when the transaction commits, so clients never see uncommitted state. The payload is tiny (`{"t":"request.changed","id":"…","to":"<patient or pharmacy id>"}`); the instance forwards it to that user's open streams; the client invalidates its TanStack Query cache and refetches through the normal authorised endpoint. Events therefore carry no sensitive data and need no separate authorisation logic. Streams send a comment heartbeat every 20 s to keep proxies from closing idle connections, and clients reconnect automatically; any event missed during a disconnect is harmless because the client refetches on reconnect.

A browser opens at most six HTTP/1.1 connections to one server, and every stream keeps one of them. All pages of a browser therefore share one stream through a `SharedWorker`; each message names its topic, and the worker passes it on to the pages that asked for it. Browsers without shared workers open one stream per page.

---

## 12. Deployment view

### 12.1 Environments

| Environment | Purpose | Data | How it runs |
|---|---|---|---|
| `local` | Development | Synthetic seed data | `docker compose up`: PostGIS, ClamAV, a fake Telegram server (records sends, lets developers "tap" buttons from a small web page), a fake SMS sink, MinIO for S3. API and worker run with hot reload. |
| `ci` | Automated tests | Generated per test | Testcontainers start a real `postgis/postgis` container per test suite (NFR-ORG-06) |
| `staging` | Integration, end-to-end smoke tests, demos, usability tests | Synthetic only (NFR-ORG-11) | Same images and infrastructure code as production at smaller size; a separate staging Telegram bot; SMS to team numbers only |
| `production` | Pilot | Real | §12.2 |

### 12.2 Production topology

```mermaid
flowchart LR
    USERS(["Patients, staff, admins<br/>(Iraq)"])
    TG[("Telegram")]
    subgraph CFE["Cloudflare edge"]
        EDGE["DNS, TLS 1.3, HSTS<br/>WAF, rate limits, Turnstile<br/>Access (admin origin)"]
        PAGES["Static hosting<br/>3 web apps + map tiles"]
    end
    subgraph REGA["Primary region (TBD-04)"]
        subgraph PRIV["Private network, no public ingress"]
            TUN["cloudflared tunnel ×2"]
            API["api ×2<br/>(stateless)"]
            WK["worker ×2<br/>(dispatcher leader + standby)"]
            CLAM["clamd"]
        end
        PG[("Managed PostgreSQL 18 + PostGIS<br/>encrypted, PITR<br/>(+ standby when budget allows)")]
        RS[("Research DB<br/>separate role")]
        S3A[("Object storage<br/>private buckets")]
        SEC["Secrets manager / KMS"]
    end
    subgraph REGB["Secondary region, separate account"]
        BK[("Encrypted backups<br/>+ WAL archive")]
    end
    ANC[("Audit anchors<br/>separate private repo")]
    EXT[("Code gateway, Web Push,<br/>Sentry / telemetry")]

    USERS --> EDGE
    EDGE --> PAGES
    EDGE -- "/api/*, hooks." --> TUN --> API
    TG -- "webhook" --> EDGE
    API --> PG
    WK --> PG
    WK --> RS
    WK --> CLAM
    API & WK --> S3A
    API & WK -.-> SEC
    PG -- "WAL + nightly base backup" --> BK
    WK -- "paced sends" --> TG
    WK -- "daily head hash" --> ANC
    API & WK --> EXT
```

**Why a tunnel.** With `cloudflared`, the origin makes an outbound connection to Cloudflare and opens **no inbound ports**. Nobody can bypass the WAF by finding the origin IP, and the API can trust edge-added headers (client IP, audience host). If Cloudflare becomes unusable (AA-3), the fallback is the provider's load balancer with TLS and the application-level rate limits that exist anyway (§13.8); the switch is a DNS change documented in the runbook.

**Sizing for the pilot** (design load has large headroom, §15.4): two API containers (0.5 vCPU, 512 MB each), two workers (same), PostgreSQL with 2 vCPU / 4 GB / 40 GB SSD. A database standby is the first item to add when budget allows; without it, a database host failure means a restore or provider failover within the RTO (§15.5).

### 12.3 Edge configuration

| Concern | Setting |
|---|---|
| TLS | Edge certificates managed by Cloudflare; minimum TLS 1.2, TLS 1.3 preferred; HSTS `max-age=63072000; includeSubDomains; preload` (NFR-SEC-02) |
| Origins | `app.`, `staff.`, `admin.` serve static builds; `/api/*` on each is routed through the tunnel to the API, so every app is same-origin with its API |
| Admin origin | Cloudflare Access in front of `admin.` (team e-mail allow-list with one-time PIN or hardware key) — a second, independent gate before the application's own password + TOTP |
| Caching | Static assets: immutable, hashed file names, long cache. `index.html` and service worker: no-cache. `/api/*`: bypass cache. SSE: no buffering |
| WAF | Managed rule sets; block non-JSON bodies on `/api/*` except uploads; the `hooks.` hostname accepts only Telegram's published webhook source IP ranges |
| Rate limiting | Per-IP rules: OTP request 5/min, OTP verify 10/min, staff login 10/min, general API 300/min; tighter app-level per-account limits behind them |
| Turnstile | Required on OTP request and on staff login after 2 failures (AC-02, T-02) |

### 12.4 Hosting decision (TBD-04)

The SRS leaves the provider and region open (TBD-04) and links it to data-residency law (TBD-07). The architecture is portable — OCI images, configuration only through environment variables and secrets, infrastructure as code — so the choice can change without redesign. The criteria and a recommendation:

| Criterion | Weight | Notes |
|---|---|---|
| Physical and geopolitical resilience | High | In March 2026, drone strikes damaged AWS data centres in the UAE (ME-CENTRAL-1) and Bahrain (ME-SOUTH-1), causing one of the most severe outages in AWS's history, and as of mid-September 2026 AWS had still not restored full operations in Bahrain or in one UAE availability zone. Gulf regions are geographically closest to Iraq but carry this risk. |
| Data residency (TBD-07) | High | If Iraqi law or the ethics committee requires in-country storage, only local data centres qualify; managed services there are limited (R-06). |
| Managed PostgreSQL with PostGIS and point-in-time recovery | High | Removes the hardest operational work (AA-4). |
| Latency to Iraqi mobile users | Medium | A European region adds some tens of milliseconds per round trip compared with the Gulf; the budgets in §15.4 absorb it because most work happens on the server and pages are cached at the edge. |
| Cost and free credits | Medium | Student and startup credit programmes |
| Team familiarity | Medium | |

**Recommendation.** Unless TBD-07 requires in-country storage, host the primary in a **European region of a provider that offers managed PostgreSQL 18 with PostGIS and PITR**, and keep **backups and the WAL archive in a second region under a separate account**. This trades a little latency for resilience and mature managed services. Revisit the decision before the pilot if residency rules or the regional situation change. Recorded in ADR-0018 as part of the edge and hosting decision.

### 12.5 Runtime configuration and lifecycle

| Concern | Design |
|---|---|
| Configuration | Environment variables validated at start-up by a zod schema; the process refuses to start on any invalid or missing value |
| Secrets | Injected at run time from the secrets manager; never in images, Git or logs (NFR-SEC-07). Locally, SOPS-encrypted `.env` files with `age` keys |
| Health | `GET /health/live` (process alive) and `GET /health/ready` (DB reachable, migrations at expected version, `LISTEN` connected; worker: pg-boss started) (NFR-OBS-04) |
| Graceful shutdown | On `SIGTERM`: stop accepting connections, send SSE clients a `retry` hint and close, finish in-flight HTTP requests (≤ 10 s), let pg-boss finish or release active jobs (≤ 30 s), release the dispatcher advisory lock so the standby takes over |
| Deployment | GitHub Actions builds once, signs, pushes the image; staging deploys on merge to `develop`; production deploys the same digest after manual approval on a `main` tag (NFR-ORG-07). Order: run migrations job → roll API instances one at a time (readiness-gated) → roll workers → smoke tests → automatic rollback to the previous digest if smoke tests fail |
| Maintenance windows | Only for operations that cannot be rolling (major PostgreSQL upgrade): 02:00–05:00 `Asia/Baghdad`, announced 24 h ahead (NFR-AVL-01) |

---

## 13. Security architecture

### 13.1 Security objectives and assets

| Asset | Class (SRS §9.3) | C | I | A | Main threats |
|---|---|---|---|---|---|
| Patient phone numbers | Sensitive personal | H | M | M | Breach, insider lookup, enumeration |
| Request contents linked to a patient (medicines, cell, times) | Sensitive personal | H | H | M | Disclosure to pharmacies/third parties, re-identification |
| Pharmacy responses, stock signals, prices | Confidential (commercial) | H | H | M | Competitor probing (FD-5), cross-pharmacy leaks |
| Reservations and pickup codes | Sensitive personal / Secret | M | H | H | Code guessing, squatting, race conditions |
| B2B listings, offers, counterpart identities | Confidential | H | H | M | Premature de-anonymisation |
| Staff credentials, TOTP secrets, sessions | Secret | H | H | M | Credential stuffing, session theft |
| Bot token, webhook secret, encryption keys | Secret | H | H | H | Leakage → impersonation of the bot or decryption |
| Audit trail | Internal | M | H | M | Tampering by insiders |
| Research datasets | Sensitive (pseudonymised) | H | H | L | Re-identification |
| Service availability during shortages | — | — | — | H | DoS, Telegram limits, DB failure |

### 13.2 Security principles applied

Defence in depth (edge → application → database); least privilege (per-role database grants, per-origin sessions, per-pharmacy authorisation); deny by default (global guard; routes must declare a policy); secure defaults (strict schemas, CSP, no inline scripts); minimise attack surface (no inbound ports, no public bucket for private files, no admin on public origins); fail securely (errors return problem details without internals); and keep security simple enough to review (ASVS L2, both authors review security paths, NFR-ORG-12).

### 13.3 Trust boundaries and data flows

```mermaid
flowchart LR
    subgraph TB0["TB-0 Untrusted: Internet"]
        PB["Patient browser<br/>(holds raw location,<br/>snaps to H3 cell)"]
        SB["Staff browser"]
        AB["Admin browser"]
        TGU["Telegram users<br/>(staff and non-staff in groups)"]
    end
    subgraph TB1["TB-1 Edge (Cloudflare)"]
        EDGE["TLS termination, WAF,<br/>rate limits, Turnstile, Access"]
    end
    subgraph TB2["TB-2 Application (private network)"]
        APIX["API: authn, authz,<br/>validation, commands"]
        WKX["Worker: jobs,<br/>dispatcher, exports"]
    end
    subgraph TB3["TB-3 Data"]
        DBX[("Operational DB<br/>role-separated")]
        RSX[("Research DB")]
        OBX[("Object storage")]
        KMS["Secrets / KMS"]
    end
    subgraph TB4["TB-4 Third parties"]
        TGX["Telegram"]
        SMSX["Code gateway"]
        WPX["Push services"]
        OBSX["Telemetry"]
    end
    PB -- "cell id, request lines, OTP<br/>(never coordinates)" --> EDGE
    SB & AB --> EDGE
    TGU --> TGX
    TGX -- "webhook + secret token" --> EDGE
    EDGE --> APIX
    APIX <--> DBX
    WKX <--> DBX
    WKX --> RSX
    APIX & WKX --> OBX
    APIX & WKX --> KMS
    WKX -- "message models without<br/>patient fields (INV-20)" --> TGX
    WKX -- "phone + OTP only" --> SMSX
    WKX -- "encrypted payload" --> WPX
    APIX & WKX -- "scrubbed telemetry" --> OBSX
```

Every arrow that crosses a boundary is authenticated (TLS plus a credential appropriate to the hop), validated on the receiving side, and listed in the STRIDE analysis below.

### 13.4 STRIDE threat analysis

Likelihood (L) and impact (I) are rated H/M/L *after* the listed mitigations; the residual risk is what remains.

| ID | Element / flow | Threat (STRIDE) | Mitigations | L / I residual |
|---|---|---|---|---|
| T-01 | Patient sign-in | **S** — account taken over via SIM swap, intercepted SMS or a hijacked WhatsApp account | 5-minute single-use OTP, 5 attempts (`P-17*`); passkey as a stronger option (FR-ACC-016); new-device notice (FR-ACC-017); session list with "sign out everywhere"; history limited to 90 days; no payment data | L / M |
| T-02 | Staff sign-in | **S** — credential stuffing, password spraying | Argon2id; breached-password check against an offline list (no third-party call); lockout `P-30/P-31`; Turnstile after failures; second factor or passkey mandatory for every staff account (FR-ACC-010); a phone code alone never resets a password (FR-ACC-011) | L / H |
| T-03 | Telegram webhook | **S** — forged updates | Secret-token header (constant-time compare), unguessable webhook path, WAF allow-list of Telegram source ranges, `update_id` de-duplication | L / H |
| T-04 | Telegram group | **S** — a non-staff group member taps a button | Actor authorised by `from.id` → linked active staff of that pharmacy on every callback (FR-NOT-007) | L / M |
| T-05 | All HTTP flows | **T** — tampering in transit | TLS 1.3 at the edge, tunnel to origin, TLS to the database | L / H |
| T-06 | Request submission | **T** — client sends a forged cell, radius or quantity | Cell must be a valid H3 index at the configured resolution inside the service polygon (`P-39`); radius comes from parameters, never from the client; quantities validated against `P-23` | L / M |
| T-07 | Resource access | **T/I** — insecure direct object reference | Every query is scoped by policy (own records `O`, own pharmacy `P`, SRS §5.13); random UUIDs are not relied on for secrecy; generated authorisation tests for every matrix cell | L / H |
| T-08 | Audit trail | **T** — insider edits or deletes audit rows | Application roles have `INSERT, SELECT` only; hash chain sealed by a separate role; daily anchor outside the database (ADR-0016) | L / M |
| T-09 | Staff actions | **R** — staff deny a cancellation or decline | Audit record per transition with actor, channel, Telegram user ID and correlation ID (FR-AUD-002) | L / M |
| T-10 | Staff views, bot messages | **I** — patient identity reaches pharmacies | INV-03 and INV-20 by construction (§10.3) | L / H |
| T-11 | Discovery API | **I** — competitor infers stock by probing | AC-01 controls; FD-5; evaluated by the simulator (§14.5) | M / M |
| T-12 | Logs, errors, telemetry | **I** — personal data, medicine names (from URL queries or SQL parameters) or pharmacy-linked response data exported to the telemetry or error-tracking vendor | Content policy with attribute allowlist (ADR-0019): no query strings, headers, bodies, SQL parameters, medicine or pharmacy identifiers; pino serializer and redaction; Sentry `beforeSend`/`beforeBreadcrumb` scrubbing; Collector redaction as a second line; CI redaction test; retention `P-60`; problem details never include stack traces (NFR-PRIV-04, NFR-OBS-06) | L / M |
| T-13 | Database | **I** — breach of database or backup | Encryption at rest; phone numbers field-encrypted with keys outside the database (ADR-0015); backups encrypted with a separate key; minimal data by design | L / H |
| T-14 | Web clients | **I/E** — cross-site scripting steals data or acts as the user | React escaping; no `dangerouslySetInnerHTML` (lint rule); strict CSP without `unsafe-inline`; Trusted Types; HttpOnly cookies; user text rendered as text only | L / H |
| T-15 | Public endpoints | **D** — floods | Cloudflare DDoS protection and rate limits; app-level per-account limits; quotas | M / M |
| T-16 | SSE | **D** — connection exhaustion | Authentication required; ≤ 3 streams per session; per-instance connection cap; idle timeout | L / M |
| T-17 | Telegram channel | **D** — spam requests exhaust Telegram budget | Patient quotas; per-pharmacy cap and digests (`P-12`, `P-47`); priority queues; dashboard unaffected | M / M |
| T-18 | Reservations | **D** — squatting on scarce stock | `P-09` active reservations; no-show restriction (FR-ABU-020); 10-minute confirmation window | M / M |
| T-19 | API | **E** — mass assignment raises role or changes protected fields | `zod.strict()` schemas reject unknown fields; role and protected-field changes only through dedicated commands with policies | L / H |
| T-20 | Database access | **E** — SQL injection | Parameterised queries only; lint rule bans `sql.raw()` with interpolated values; least-privilege roles limit blast radius | L / H |
| T-21 | Uploads | **E/I** — malicious file, metadata leakage | Quarantine → sniff → re-encode → scan → private bucket; signed short-lived GET; EXIF stripped (§11.5) | L / M |
| T-22 | Build pipeline | **E/T** — compromised dependency or CI action | Lockfile with integrity, Dependabot review, OSV/Trivy scans, actions pinned by commit SHA, OIDC to cloud (no long-lived keys), SBOM per image | M / H |
| T-23 | Bot token | **S/I** — token leaked from a log, a repository, or telemetry (Bot API URLs contain the token, and HTTP client spans and error breadcrumbs record URLs) | Secrets manager only; gitleaks in CI and pre-commit; automatic outbound span suppressed for `api.telegram.org` and replaced by a manual span without the URL; breadcrumb scrubbing; CI redaction test with a sentinel token (ADR-0019); rotation runbook (revoke via BotFather, update secret, re-register webhook) | L / H |
| T-24 | Patient account | **I** — the new holder of a reassigned number sees the previous holder's medicine history | History is unlinked at an OTP sign-in after `P-64` inactive days (FR-ACC-015); history limited to `P-18a` | L / H |
| T-25 | Account recovery | **S/E** — an attacker talks support into resetting a staff second factor or transferring a pharmacy | Identity check as strict as at enrolment (FR-ACC-019); two administrators and documents for ownership (FR-PHA-039); all sessions revoked; every recovery audited and notified | L / H |
| T-26 | Web Push sender | **T/I** — a client registers an internal address as its push endpoint, so the server calls it (server-side request forgery) | HTTPS only; allow-list of push-service hosts, by exact name or by the fixed ending of a browser maker, checked on subscription and on send; no redirects; response bodies ignored | L / M |

### 13.5 Abuse cases

Abuse cases describe misuse by people who are *allowed* to use the system. They are where generic security checklists fall short.

| ID | Abuser and goal | Controls | Detection |
|---|---|---|---|
| **AC-01** | **Competitor probing**: a pharmacy owner creates patient accounts and sends requests near a rival to learn what the rival stocks (inventory leakage, RQ SQ3) | Per-account quotas `P-06/P-07/P-08`; distinct products `P-53` and cells `P-54` per window; positive-response cap `P-11`; responses visible only to the requester; no "who has X" query exists; staff-linked accounts get `P-06s` and are never broadcast to their own pharmacy (INV-30); each new account costs a real +964 SIM | Flags `P-55…P-57`; staff reports "suspected probing" (FR-ABU-031); leakage simulator quantifies residual risk |
| **AC-02** | **Code pumping (toll fraud)**: an attacker triggers SMS or WhatsApp codes to premium or foreign numbers to earn a revenue share, running up the SMS bill | Country allow-list `+964` only (`P-28`); Turnstile on OTP request; per-number (`P-17e`), per-IP and **global hourly OTP budget** with a circuit breaker; provider-side spend cap and destination restrictions; no OTP resend without the wait (`P-17d`) | Alert when hourly OTP volume exceeds 3× the trailing median or the delivery-success rate falls (pumped numbers rarely complete sign-in) |
| **AC-03** | **Fake pharmacy** registers to harvest demand data or patient locations | Manual verification against licence documents and syndicate number (UC-50); unverified pharmacies receive nothing (INV-21); staff never see patient identity or exact location anyway (INV-03) | Verification audit; reports from patients |
| **AC-04** | **Callback replay or forgery**: someone replays an old button press or crafts callback data | Opaque random tokens stored hashed; single-use for state changes; bound to pharmacy and entity; expiry; `update_id` de-duplication | Security event on unknown or reused token |
| **AC-05** | **Curious insider (admin)** looks up a known person's requests | Admin search by exact phone only, request contents limited to 30 days (FR-ADM-006); every admin read of patient data audited; admin origin behind Access + TOTP; separation of duties (FR-ADM-003) | Monthly review of admin access logs by the other author |
| **AC-06** | **Reservation squatting** to deny scarce stock to others or to a rival pharmacy's customers | `P-09`, confirmation window `P-22`, hold `P-04`, no-show restriction `P-10a/P-10b` | No-show statistics per account |
| **AC-07** | **Drug-seeking**: one person collects the same prescription-only medicine across many pharmacies | System does not dispense; Rx notice shown (FR-REQ-016); pharmacists apply professional judgment (`NOT_DISPENSED`, DR-17); duplicate-request cooldown `P-08`; staff can report | Flags from staff reports; distinct-pharmacy collection pattern visible to admins (pseudonymous) |
| **AC-08** | **Staff account takeover** to cancel rivals' reservations or harvest B2B data | Strong staff authentication (T-02); new-device sign-in notice on the dashboard; owner can revoke sessions of any staff member (FR-PHA-032) | Unusual cancellation rates in pharmacy metrics |
| **AC-09** | **B2B de-anonymisation** via notes, photos or batch numbers before acceptance | Contact-data filter on notes (FR-B2B-008); EXIF stripped and images re-encoded; seller shown only by district and tier (INV-13); batch numbers hidden until acceptance (design choice) | Reports |
| **AC-10** | **Location tracking** of a patient by someone with access to their account | Requests store only the cell; history visible `P-18a`; sessions listed and revocable | — |

### 13.6 Identity, authentication, sessions and authorisation

**Authentication per actor**

| Actor | Factors | Notes |
|---|---|---|
| Patient | Phone + code by WhatsApp or SMS, or a passkey (D-05) | Account created on first verification (FR-ACC-005); identical responses for new and existing numbers |
| Assistant, Pharmacist | Username or phone + password (≥ 12 chars, breached-list check, Argon2id) + **mandatory TOTP**, or a passkey with user verification | Second factor remembered per device for `P-65` days. Password reset needs the phone OTP **and** the second factor or a recovery code (FR-ACC-011) |
| Owner | As above | Re-authentication for staff management and B2B acceptance. Lost factor: FR-ACC-019 |
| Administrator | Cloudflare Access + password + **mandatory TOTP**, or a passkey | Second factor at every sign-in. Re-authentication within 15 min for destructive actions (NFR-SEC-13) |
| Researcher | Cloudflare Access + password + TOTP, or a passkey | Research console only |
| Telegram user | Telegram identity (`from.id`) **bound** to a staff account by a one-time link token | The binding, not Telegram alone, grants authority; unlinking is immediate |

**Sessions (ADR-0009).** A session token is 32 random bytes, sent only in a cookie named `__Host-dawa_sid` (`Secure`, `HttpOnly`, `Path=/`, no `Domain`, `SameSite=Lax`). The `__Host-` prefix makes the cookie host-only, so a patient's cookie on `app.` is never sent to `staff.` or `admin.`. The database stores `SHA-256(token)`, the audience (`patient`, `staff`, `admin`), the account, created/last-seen times and coarse device information. The API maps the request's host to an audience and rejects a session whose audience does not match. The token is rotated at sign-in and at every privilege change (TOTP step-up, role change). Timeouts:

| Audience | Idle timeout | Absolute timeout |
|---|---|---|
| Patient | `P-29` (30 days) | 180 days |
| Staff | 12 hours | 7 days |
| Admin / researcher | 30 minutes | 12 hours |

**CSRF.** State-changing requests must (1) carry `Content-Type: application/json`, which an HTML form cannot send cross-origin without a CORS preflight that the API never approves; (2) come with `Sec-Fetch-Site: same-origin` when the browser sends Fetch Metadata — this matters because sibling subdomains are *same-site*, so `SameSite` alone would not stop a request from `app.` to `staff.`; and (3) be authenticated by the host-only cookie. Together these meet NFR-SEC-10 without a synchronizer token.

**Authorisation.** A policy layer evaluates `can(actor, action, resource)`:

- **Actor**: account ID, kind, memberships `[{pharmacyId, role, active}]`, session audience, step-up time.
- **Resource attributes**: owner patient, pharmacy, state.
- **Rules**: the permission matrix (SRS §5.13) is stored as data in code; each route declares its action with a decorator; a global guard denies any route without one (FF-03). Queries are scoped in SQL (`WHERE patient_id = $actor` or `pharmacy_id = ANY($memberships)`), so a missing check returns nothing rather than someone else's data.
- **Tests**: a generator produces one positive and one negative test per matrix cell and role, covering the automated half of NFR-SEC-15.

PostgreSQL row-level security was considered as an extra layer and **deferred**: with pooled connections it requires setting the actor per transaction (`SET LOCAL`) — which the audit trigger already does, so the path is open — but the policies would duplicate the application rules and double the testing effort for R1. It is listed as a hardening step for R2 (§19).

**In the pilot (ADR-0025).** Everybody joins with a personal invitation and signs in with a passkey; phone codes, passwords and TOTP belong to the public launch. An administrator and the owner of a pharmacy can end a member's access or replace a lost device, which ends the old passkeys and sessions at once. Whoever is removed also loses the open live streams.

| Resource in the pilot | Who |
|---|---|
| `/v1/session`, `/end`, `/end-everywhere`, `/confirm` | Everybody who is signed in; signing in is public |
| `/v1/join`, `/look-up`, `/options` | Whoever has an invitation code |
| `/v1/account/places`, `/v1/account/passkeys` | Everybody, only the own ones |
| `/v1/invitations`, `/v1/administrators`, `/v1/pharmacies` | Administrator |
| `/v1/pharmacies/{id}/staff`, `/invitations`, `/{accountId}/role`, `/remove`, `/new-device` | Owner of that pharmacy, administrator |

### 13.7 Cryptography and key management

| Key / secret | Purpose | Algorithm | Stored in | Rotation |
|---|---|---|---|---|
| Edge TLS | HTTPS | TLS 1.3 (ECDHE) | Cloudflare | Automatic |
| Tunnel credentials | Origin ↔ edge | Cloudflare tunnel | Secrets manager | On team change |
| KEK (key-encryption key) | Wraps data keys | AES-256 (KMS) or age X25519 | KMS / secrets manager, never in DB | Yearly |
| DEKs per data class (phone, pickup code, first name) | Field encryption | AES-256-GCM, 96-bit random nonce, key ID prefix in ciphertext | DB, wrapped by KEK | Yearly; lazy re-encryption job |
| Blind-index key | Phone lookup (`phone_bidx`) | HMAC-SHA256 over E.164 | Secrets manager | Rare; dual index during rotation |
| MAC key | OTP and pickup-code MACs | HMAC-SHA256 | Secrets manager | Yearly (codes are short-lived) |
| Session tokens | Sessions | 256-bit random; stored as SHA-256 | DB (hash only) | Per session |
| Staff passwords | Authentication | Argon2id (memory ≥ 19 MiB, t ≥ 2, p = 1, per OWASP guidance) | DB (hash only) | On user change |
| Passkeys | Sign-in | WebAuthn public keys only; private keys never leave the user's device | DB | On removal |
| Recovery codes | Lost second factor | 80-bit random, single use, Argon2id | DB (hash only) | On use or re-enrolment |
| Daily patient audit keys | Patient pseudonyms in the audit trail (FR-AUD-007) | HMAC-SHA256, one random 256-bit key per day | DB, wrapped by KEK, readable only by the audit trigger's owner | Daily; **destroyed after `P-19` days** |
| TOTP secrets | Second factor | RFC 6238, SHA-1, 30 s, 6 digits; secret field-encrypted | DB (encrypted) | On re-enrolment |
| Bot token, webhook secret | Telegram | — | Secrets manager | Runbook; at least yearly |
| VAPID key pair | Web Push | ECDSA P-256 | Secrets manager | Rare (forces re-subscription) |
| Research pseudonym salt | Per-export pseudonyms (FR-RSH-011) | HMAC-SHA256 with a random 256-bit salt per export | **Discarded after export**, so exports cannot be linked to each other or back to accounts | Per export |
| Audit anchor | Proves chain integrity | SHA-256 chain head committed to a separate private repository | GitHub (separate repo, write-only deploy key) | Daily anchor |
| Backup encryption | Backups | AES-256 | Separate account / key | Yearly |
| Database role passwords | DB access | SCRAM-SHA-256 | Secrets manager | Quarterly |

**Why a MAC and not a hash for short codes.** A 6-digit OTP or a 6-character pickup code has at most about 10⁶ to 10⁹ possibilities; a plain hash could be reversed offline in seconds from a stolen database. An HMAC with a key held outside the database cannot. Pickup codes are also stored encrypted so the patient can see their code again on a new device (now in SRS §9.2, CR-09).

### 13.8 Application security controls

| Control | Implementation |
|---|---|
| Input validation | Every request body, query and path parameter is parsed by a strict zod schema at the controller boundary; unknown fields rejected; lengths, ranges, formats (E.164, H3 index, UUID) checked; free text normalised to NFC and limited (`P-40`; typed medicine names by their own field lengths, FR-REQ-017) |
| Output encoding | React text rendering; Telegram messages rendered with explicit HTML escaping in the template engine; CSV exports guard against formula injection (prefix `'` for `= + - @`) |
| Security headers (web apps) | `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; require-trusted-types-for 'script'` — the map uses MapLibre's CSP-compatible build (worker loaded from a file, not a `blob:` URL); if a library must inject a `<style>` element (for example UI-kit CSS variables), its exact hash is allowed rather than `'unsafe-inline'` (not yet: §20.1), and the policy is verified by an end-to-end test that fails on any CSP violation report; `X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer`; `Permissions-Policy: geolocation=(self), camera=(self)` (staff app only for camera); `Cross-Origin-Opener-Policy: same-origin` |
| API responses | `Cache-Control: no-store` for personal data; problem details without internals |
| Rate limiting (application) | Per-account and per-IP sliding windows in an `UNLOGGED` PostgreSQL table, cleaned every minute; separate limits for OTP, login, pickup lookup (`P-27`), search |
| SSRF | The only user-supplied URLs the server calls are Web Push endpoints, restricted to an allow-list of push-service hosts (T-26). All other outbound HTTP goes to configured hosts (code gateway, Telegram), enforced in the HTTP client |
| Deserialisation | JSON only; no object deserialisation of untrusted data; body size limits (1 MB API, uploads via presigned URLs) |
| Business-logic abuse | Quotas and caps in Trust & Safety; guarded state transitions; idempotency (§10.5) |
| Error handling | Global exception filter maps domain errors to problem types; unexpected errors return a generic problem with a correlation ID and are reported to Sentry after scrubbing |

### 13.9 Infrastructure and database security

| Area | Control |
|---|---|
| Network | Containers on a private network; no public ingress (tunnel); database reachable only from the private network; outbound egress restricted where the platform supports it |
| Database roles | `migrator` (DDL, used only by the migration job); `app_api` and `app_worker` (DML on their schemas; `INSERT, SELECT` only on `audit.record`); `audit_sealer` (`INSERT` on `audit.seal`, `SELECT` on `audit.record`); `audit_retention` (`DELETE` on both audit tables only through a function that refuses rows younger than `P-18d`; used only by the `retention.audit` job); `export_reader` (read-only on the views the exporter needs); `research_rw` (research DB only); `ops_readonly` (break-glass read access, audited) — NFR-SEC-09 |
| Containers | Distroless/slim base, non-root, read-only root filesystem, no shell in production image, image scanned and signed |
| Patching | Managed DB minor versions applied automatically in the maintenance window; base images rebuilt weekly |
| Access | Production access limited to the two authors with hardware-key or TOTP MFA on the cloud console and GitHub; break-glass procedure audited |

### 13.10 Secure development lifecycle and supply chain

Threat model reviewed at each release (this section is its first version); security requirements traced to ASVS (§13.12); both authors review security-sensitive paths (NFR-ORG-12); CI runs gitleaks, OSV-Scanner, Trivy (filesystem and image), oxlint rules, dependency-cruiser, and generates a CycloneDX SBOM per image; third-party GitHub Actions pinned to commit SHAs; deployment credentials obtained by GitHub OIDC federation, never stored; Dependabot grouped updates reviewed monthly, security updates at once; a ZAP baseline scan runs against staging on every `develop` deploy and blocks the release on high findings (NFR-SEC-15).

### 13.11 Security monitoring and incident response

Security events (failed sign-ins, lockouts, permission denials, rate-limit hits, webhook secret failures, unknown callback tokens, upload rejections, OTP budget breaches, dispatcher output-scanner hits) are logged with a `security=true` field and counted as metrics. Alerts fire on thresholds (NFR-SEC-14) to an operations channel and e-mail. A short incident runbook covers: contain (revoke sessions, rotate the affected secret, enable a WAF rule), assess (audit trail and logs), notify (supervisor; affected users and authorities where TBD-07 requires), recover, and record a post-incident review.

### 13.12 OWASP ASVS 5.0.0 Level 2 coverage

NFR-SEC-01 requires ASVS Level 2. Version 5.0.0, released in May 2025, is the current stable release; requirements should be cited with the version prefix (for example `v5.0.0-1.2.5`) to avoid ambiguity (CR-03). Chapter-level mapping:

| ASVS 5.0 chapter | How the architecture addresses it | Where |
|---|---|---|
| V1 Encoding and Sanitization | Parameterised SQL, React escaping, Telegram HTML escaping, CSV injection guard | §13.8 |
| V2 Validation and Business Logic | Strict zod schemas; quotas; guarded transitions; anti-automation (Turnstile, rate limits) | §10.5, §13.5, §13.8 |
| V3 Web Frontend Security | CSP, Trusted Types, `__Host-` cookies, COOP, no inline script, SRI unnecessary (self-hosted) | §13.6, §13.8 |
| V4 API and Web Service | Same-origin API, content-type enforcement, schema validation, rate limits, OpenAPI | §11.1 |
| V5 File Handling | Presigned uploads to quarantine, type sniffing, re-encoding, malware scan, private buckets, signed GETs | §11.5 |
| V6 Authentication | OTP limits, Argon2id, breached-password check, lockout, mandatory second factor for staff, passkeys, recovery with identity check, no enumeration. **Deviation for patients, see below** | §9.1, §13.6 |
| V7 Session Management | Opaque tokens, hashed at rest, rotation, idle/absolute timeouts, revocation | §13.6 |
| V8 Authorization | Policy layer, deny by default, SQL scoping, generated matrix tests | §13.6 |
| V9 Self-contained Tokens | Not used for sessions (opaque by design); only outbound VAPID JWTs, generated by the library | ADR-0009 |
| V10 OAuth and OIDC | Not used by the application; Cloudflare Access handles admin pre-authentication at the edge | §12.3 |
| V11 Cryptography | Approved algorithms only, keys outside DB, envelope encryption, MACs for short codes | §13.7 |
| V12 Secure Communication | TLS 1.2+/1.3, HSTS, tunnel, TLS to DB | §12.3 |
| V13 Configuration | Validated env config, secrets manager, hardened images, no debug in prod | §12.5, §13.9 |
| V14 Data Protection | Classification, minimisation, retention jobs, `no-store`, field encryption | §10.1, §10.8 |
| V15 Secure Coding and Architecture | Documented architecture and threat model, dependency management, SBOM, module boundaries | this document, §13.10 |
| V16 Security Logging and Error Handling | Structured security events, redaction, alerts, generic errors | §13.11, §18 |
| V17 WebRTC | Not applicable (no WebRTC) | — |

**Documented deviation: patient sign-in.** `v5.0.0-6.3.3` asks for more than one factor at Level 2. Patients may sign in with a phone code alone, which is one factor. Reasons: many patients use old or shared phones, and a second factor would exclude the people the service is for. Mitigations: passkeys are offered as the stronger option (`v5.0.0-6.6.1`), accounts hold 90 days of history and no payment data, new-device sign-ins are notified, codes are rate-limited and short-lived, and recycled numbers are handled (T-24). The DPIA must accept this deviation before the pilot. Staff, administrators and researchers have no deviation.

A per-requirement checklist (ASVS CSV filtered to L1+L2, with status and evidence links) will be kept in `docs/security/asvs-checklist.csv` and completed before the pilot.

---

## 14. Privacy architecture

### 14.1 Privacy design strategies

The design follows Hoepman's eight privacy design strategies, each mapped to concrete mechanisms:

| Strategy | Meaning | Mechanisms in Dawa |
|---|---|---|
| **Minimise** | Collect and process as little as possible | Phone + language only for patients (FR-ACC-005); a medicine is chosen from the list, and typed only if it is not there, with a filter, a daily limit and deletion after `P-69` days (ADR-0026); optional first name; no analytics SDKs (NFR-PRIV-03) |
| **Hide** | Make personal data unlinkable or unobservable | Coordinates never leave the device (H3 snapping); phone numbers encrypted with blind index; discreet push mode; third-party messages without patient fields |
| **Separate** | Process data in separate places | Research store separate from operations; per-audience origins and sessions; module schemas |
| **Aggregate** | Process at the highest useful level of aggregation | Distance bands to staff; small-cell suppression `P-58`; coarse product mode in exports; cell coarsening on pseudonymisation |
| **Inform** | Tell people what happens | Three-language privacy notice explaining exactly what pharmacies, Telegram and the operator see (NFR-PRIV-02); the visibility matrix below is its source |
| **Control** | Give people choices | Opt-in study consent and withdrawal (FR-RSH-001/002); data export; deletion; discreet notifications |
| **Enforce** | Apply policies technically | Retention jobs with evidence; database grants; invariants by construction |
| **Demonstrate** | Be able to prove compliance | Audit trail with hash chain; retention evidence rows; DPIA; ADRs; this document |

### 14.2 Who can see what

| Data | Patient (self) | Responding pharmacy | Other pharmacies | Telegram (if enabled) | Operator / admin | Researcher | Push / SMS / Cloudflare | Telemetry / Sentry (ADR-0019) |
|---|---|---|---|---|---|---|---|---|
| Phone number | ✓ | — | — | — | Encrypted; exact-match search only | — | WhatsApp (Meta) or SMS provider (OTP); Cloudflare at OTP request | — |
| Exact location | Device only | — | — | — | — | — | — | — |
| H3 cell | ✓ | Distance band only | — | Distance band (standard mode) | ✓ | Distance band | — | — |
| Requested medicines | ✓ | Lines of requests broadcast to it | — | Lines (standard mode) or reference only (minimal mode) | ✓ (30 days for abuse handling) | Equivalence group / ATC (coarse mode) | Push: generic text in discreet mode | — |
| Pharmacy responses | Own requests, capped `P-11` | Own | — | Own pharmacy's messages | ✓ (pharmacy link retention: SRS TBD-13, R-13) | Pseudonymised | — | Aggregate counts only; no pharmacy identity |
| Pharmacy stock level | — | Own | — | — | — | — | — | — |
| B2B counterpart identity | — | After acceptance | — | — | ✓ | Study codes | — | — |

The pharmacy column is guaranteed by construction (INV-03, INV-11); the Telegram column by the message-model types (INV-20); the "device only" location by client-side snapping (ADR-0010).

### 14.3 LINDDUN privacy threat analysis

| ID | LINDDUN category | Threat | Mitigation | Residual |
|---|---|---|---|---|
| L-01 | **Linking** | The operator links a patient's requests over time into a health profile | Patient link removed after `P-19` days (90), the same period the patient sees (`P-18a`); no lasting pseudonym; audit keys destroyed (INV-31); admin access limited and audited | Low within 90 days by design (needed for abuse handling) |
| L-02 | **Identifying** | A pharmacy re-identifies a patient from a rare medicine + small area + time | Pharmacies see a distance band, not the cell; no names; cell area ~0.74 km² at H3 resolution 8 (§14.4); request time is visible but not the patient | Medium for very rare medicines in sparse areas; documented in the privacy notice |
| L-03 | **Non-repudiation** | A patient cannot deny having sought a stigmatised medicine | Data minimised and pseudonymised on schedule; no patient-signed records; exports pseudonymised with discarded salts | Low |
| L-04 | **Detecting** | Someone near the patient's phone learns of their condition from a notification | Discreet notification mode hides medicine names on the lock screen (FR-NOT-021); PWA shows no medicine names in its app badge | Low |
| L-05 | **Data disclosure** | If enabled, Telegram learns medicine demand per pharmacy | Standard mode shows products but no patient data (D-03); minimal mode available (TBD-02); bot privacy mode on in groups | Accepted (D-03) |
| L-06 | **Data disclosure** | Research data re-identified | Consent filter, keyed pseudonyms with discarded salts, coarsened timestamps (NFR-PRIV-08), small-cell suppression | Low |
| L-07 | **Unawareness** | Users do not understand what pharmacies and Telegram see | Visibility matrix (§14.2) drives the privacy notice; in-app "who sees this?" link on the request screen | Low |
| L-08 | **Data disclosure** | Cloudflare, as TLS terminator, can see request contents | Cloudflare acts as a processor under its data processing terms; payloads contain no coordinates and phone numbers only at the OTP step; recorded in the DPIA; replaceable by the provider load balancer if the DPIA rejects it | Accepted, with fallback |
| L-09 | **Non-compliance** | Retention or consent not actually enforced | Scheduled jobs with evidence rows; consent version recorded; DPIA before pilot (NFR-PRIV-06) | Low |
| L-10 | **Data disclosure** | Meta (WhatsApp) or the SMS provider learns that a phone number uses a medicine-finding service | The message holds only the code and the service name; the patient can choose the channel; a passkey avoids later codes; recorded in the privacy notice and DPIA | Accepted if the DPIA agrees |

### 14.4 Location privacy

The browser converts the chosen point to an H3 cell with `h3-js` and sends only the cell index. The server derives the cell centre for distance calculations and never receives the original coordinates, so there is nothing to discard (FR-REQ-006 as amended by CR-01). The default resolution is **8**, whose hexagons average 0.737 km²; resolution 9 (0.105 km²) and 7 (5.16 km²) are the allowed alternatives. SRS v0.2.0 defines `P-21` as this H3 resolution (CR-01); it was previously a square-cell size, which does not map onto a hexagonal grid.

Effect on matching: the distance from the cell centre to any point in a resolution-8 cell is at most about one edge length (roughly half a kilometre), so a pharmacy just inside or outside the 5 km radius may be classified differently than with exact coordinates. This is small relative to the radius and is the deliberate price of not knowing where the patient is. The UI shows the cell and the radius before submission (FR-REQ-007), so the patient sees exactly what is used.

Abuse interaction: `P-54` (distinct cells per patient per day) limits an adversary who moves the pin around a rival pharmacy to triangulate stock (AC-01).

### 14.5 Inventory-leakage controls and the evaluation tool

Inventory leakage is the core research risk (SQ3): every positive response tells the requester that a pharmacy probably holds a product. The architecture makes leakage *controllable* and *measurable*:

```mermaid
flowchart LR
    subgraph PKG["packages/abuse-policy (pure TypeScript, no I/O)"]
        R1["evaluateSubmission(history, params, now)"]
        R2["selectVisibleResponses(responses, params)"]
        R3["isDuplicate(request, recent, params)"]
        R4["flagRules(history, params)"]
    end
    subgraph PROD["Production — Trust & Safety module"]
        LOAD["Load patient history<br/>from PostgreSQL"] --> R1
        R1 --> DEC["allow / reject with reason"]
    end
    subgraph SIM["tools/leakage-sim (offline, synthetic data)"]
        GEN["Synthetic city: pharmacies,<br/>stock processes, honest patients"]
        ADV["Adversary strategies:<br/>single-product probing, cell sweeping,<br/>Sybil accounts, timing"]
        GEN & ADV --> R1
        R1 & R2 --> INF["Bayesian estimate of<br/>target's stock"]
        INF --> OUT["Accuracy vs queries,<br/>per parameter grid (FR-RSH-021)"]
    end
    OUT --> PY["Python analysis<br/>(figures for the thesis)"]
```

Because production and the simulator call the **same functions** with the **same parameter schema**, the leakage numbers reported in the thesis describe the controls actually deployed, not a re-implementation (ADR-0017). The simulator also replays the real Discovery domain logic with in-memory adapters (the hexagonal ports make this possible), so ranking, caps and eligibility behave as in production. It never connects to the production database (FR-RSH-023): it has no credentials for it, and it runs only in CI or on a researcher's machine.

### 14.6 DPIA inputs and data subject rights

This document supplies the DPIA (NFR-PRIV-06) with: the data inventory and classification (§10.1, SRS §9.3), flows and recipients (§13.3, §14.2), retention and its enforcement (§10.8), security measures (§13), privacy risks with mitigations (§14.3), and processors (the code provider and WhatsApp, Telegram if enabled, push services, Cloudflare, hosting, telemetry).

| Right | Implementation |
|---|---|
| Access / portability (FR-ACC-021) | `GET /v1/me/export` builds a JSON archive of the account, requests, responses received, reservations and consents, delivered as a short-lived download |
| Erasure (FR-ACC-022/023) | Deletion request cancels active items immediately (notifying pharmacies), revokes sessions, and schedules erasure/pseudonymisation within `P-18b`; audit keeps pseudonymous references only |
| Withdraw consent (FR-RSH-002) | Takes effect for all later exports; recorded with version and time |
| Rectification | Language, first name and default location editable; phone change = new account (by design, the phone is the identity) |

---

## 15. Quality attribute analysis

### 15.1 Utility tree

The utility tree refines "a good system" into concrete scenarios, each rated for business importance and architectural difficulty (H/M/L). Scenarios rated (H, H) received the most design attention.

```mermaid
flowchart LR
    U(("Utility"))
    U --> COR["Correctness"]
    U --> PERF["Performance"]
    U --> SEC["Security"]
    U --> PRIV["Privacy"]
    U --> AVL["Availability and<br/>resilience"]
    U --> MOD["Modifiability"]
    U --> TST["Testability"]
    U --> USE["Usability"]
    COR --> QS04["QS-04 reservation race (H,H)"]
    COR --> QS05["QS-05 deadlines exact (H,M)"]
    COR --> QS16["QS-16 parameter change mid-flight (M,L)"]
    PERF --> QS01["QS-01 broadcast ≤ 5 s normal load (H,M)"]
    PERF --> QS02["QS-02 broadcast at design peak (H,H)"]
    PERF --> QS03["QS-03 response to patient ≤ 3 s (M,L)"]
    PERF --> QS15["QS-15 low-end device load time (H,M)"]
    SEC --> QS10["QS-10 cross-pharmacy access denied (H,M)"]
    SEC --> QS18["QS-18 forged Telegram callback (H,L)"]
    PRIV --> QS11["QS-11 probing adversary (H,H)"]
    PRIV --> QS17["QS-17 database dump (H,M)"]
    AVL --> QS06["QS-06 Telegram outage (H,M)"]
    AVL --> QS07["QS-07 worker crash mid-dispatch (H,M)"]
    AVL --> QS08["QS-08 database loss (H,M)"]
    AVL --> QS09["QS-09 offline at the counter (H,L)"]
    MOD --> QS12["QS-12 add WhatsApp channel (M,M)"]
    MOD --> QS13["QS-13 add native apps (M,L)"]
    TST --> QS14["QS-14 invariant regression caught (M,M)"]
    USE --> QS19["QS-19 answer in two taps (H,M)"]
```

### 15.2 Quality attribute scenarios

Six-part form: *source* → *stimulus* → *artefact* under *environment* → *response*, judged by a *measure*.

| ID | Source → stimulus | Artefact, environment | Response | Measure | NFR | Tactics (§15.3) |
|---|---|---|---|---|---|---|
| QS-01 | Patient submits a request | Discovery + dispatcher, normal load | Eligibility computed, broadcasts committed, dashboards notified, push sends issued (and Telegram, if enabled) | p95 ≤ 5 s, p99 ≤ 10 s from submit to last send issued | NFR-PERF-01 | Single transaction; low-latency job pickup; priority queue |
| QS-02 | 60 requests/min, each reaching 30 pharmacies | Dispatcher, design peak | Dashboards updated at once; Telegram sends paced within limits; reservation alerts never wait behind broadcasts | Dashboard p95 ≤ 5 s; reservation alerts p95 ≤ 5 s; push sends p95 ≤ 5 s; first-ring Telegram sends, if enabled, p95 ≤ 90 s (see §15.4.2, CR-13) | NFR-PERF-01, NFR-CAP-03 | Priority classes; token buckets; caps and digests before enqueue |
| QS-03 | Staff answer accepted | Discovery → SSE → PWA, normal load | Patient's open response screen updates without refresh | p95 ≤ 3 s | NFR-PERF-02 | `NOTIFY` on commit; SSE; refetch |
| QS-04 | 50 parallel attempts to reserve the same request line at different pharmacies (one patient, many devices or retries) | Reservation, peak | Exactly one succeeds; others get a clear "already reserved" | 1 success / 50 in 100% of 1,000 test runs | NFR-REL-05, INV-04 | Row lock + partial unique index |
| QS-05 | A reservation's `confirm_by` passes while the worker is down for 3 minutes | Reservation + timers | Staff confirmation attempted after the deadline is rejected; lapse applied within 60 s of the worker returning | 0 late acceptances; transition lag ≤ 60 s once workers run | NFR-PERF-06, INV-06 | Guarded commands; delayed jobs; sweeper |
| QS-06 | Telegram API or one push service unreachable for 30 minutes | Notification, degraded | All staff functions work on the dashboard; sends queued and retried; owners see a banner | 0 lost broadcasts; dashboard unaffected | NFR-REL-04, FR-NOT-010/012 | Parallel channel; persistent queue; back-off |
| QS-07 | Worker killed during a burst of sends | Worker, peak | Another worker takes the dispatcher lock; unfinished jobs retried | No lost message; no duplicate state change; a duplicate Telegram message is possible but rare and harmless | NFR-REL-03 | Leader election; at-least-once jobs; idempotent handlers |
| QS-08 | Primary database host lost | Data tier | Restore from base backup + WAL in another region | RPO ≤ 15 min; RTO ≤ 4 h (rehearsed monthly) | NFR-REL-01/02 | WAL archiving; cross-region backups; IaC |
| QS-09 | Patient reaches the counter with no signal | PWA, offline | Reservation, pickup code and QR display from local storage | Works in airplane mode after one online load | NFR-REL-07 | Service worker; IndexedDB persistence |
| QS-10 | Staff of pharmacy A calls an endpoint for pharmacy B's reservation | API, normal | Request denied with 404 (no existence leak), security event logged | 100% of generated matrix tests pass | NFR-SEC-15, SRS §5.13 | Policy layer; SQL scoping |
| QS-11 | Competitor with 5 SIM cards probes a rival for 30 days | Trust & Safety | Quotas and caps limit queries; accounts flagged | Inference accuracy vs. queries reported by the simulator for each parameter set; flag within `P-55` days | FR-ABU-*, FR-RSH-021 | Shared abuse-policy; quotas; caps; flags |
| QS-12 | Team adds WhatsApp as a staff channel | Notification | New adapter implementing the channel port; no change to Discovery/Reservation | 0 lines changed in core modules; ≤ 2 weeks | NFR-MNT-01 | Channel port; message models |
| QS-13 | Team ships native apps (R2) | API | Apps use the same `/v1` API with bearer opaque tokens and FCM/APNs adapters | No breaking API change | NFR-PORT-03 | API first; contracts |
| QS-14 | A developer removes a `WHERE state = …` guard by mistake | CI | Invariant and concurrency tests fail before merge | 100% of INV-xx have tests; CI blocks merge | NFR-MNT-03 | Named invariant tests; DB constraints as second line |
| QS-15 | First visit on a mid-range Android, Slow 4G | Patient PWA | Home screen usable | LCP ≤ 3 s first visit, ≤ 1.5 s repeat; initial JS ≤ 250 KB | NFR-PERF-05 | Code splitting (map lazy-loaded); CDN; bundle budget in CI |
| QS-16 | Admin changes `P-04` while reservations are confirmed | Admin + Reservation | Existing deadlines unchanged; new reservations use the new value | 0 changed deadlines | INV-06, FR-ADM-021 | Snapshot columns; versioned parameter sets |
| QS-17 | Attacker obtains a full database dump | Data tier | No coordinates exist; phone numbers unreadable without the external key; codes not reversible | 0 plaintext phones, OTPs or coordinates in the dump | NFR-SEC-03, D-06 | Client snapping; envelope encryption; MACs |
| QS-18 | Attacker posts crafted updates to the webhook | Notification | Rejected before any processing; security event | 100% rejected without valid secret | NFR-SEC-05 | Secret token; IP allow-list; token lookup |
| QS-19 | Pharmacist receives a single-line broadcast | Staff dashboard, from a push alert on a phone (also Telegram) | Answer in ≤ 2 taps | Median ≤ 10 s from opening the alert to accepted answer | NFR-USE-01 | Alert opens the request card; answer buttons on the card |
| QS-20 | On-call author → a broadcast is reported slow | Discovery, dispatcher, Telegram adapter; pilot | One trace shows submit → commit → every first-round send with its priority, wait in the bucket and Telegram outcome; timers and pharmacist answers appear as linked traces; no pharmacy or medicine identity in the trace | Cause located within 15 min; 100% of dispatch jobs carry trace context | NFR-OBS-05, NFR-OBS-06 | Context in job data; span links; manual Telegram span (ADR-0019) |
| QS-21 | A national block starts: Telegram accepts sends but no pharmacist sees them; or a phone stops receiving pushes | Notification, normal load | Targets without evidence of arrival stop counting as working; pharmacies with no other target leave the eligible set; owner and on-call author are told | Operations alert ≤ 60 min after receipts stop during opening hours; no broadcast sent only to a target silent for more than `P-61` h | FR-NOT-015, NFR-OBS-03 | Delivery receipts; check alert at opening time; evidence, not send success |
| QS-22 | A pharmacy cancels a confirmed hold 90 minutes after the request was opened | Discovery + Reservation | Request reopens; patient sees the other positive responses and reserves again | Patient notified ≤ 5 s; ≥ `P-63` min to act; the next reservation succeeds | FR-REQ-045 | `HOLDING` state; reopening in the same transaction |
| QS-23 | A recall and 50 parallel reservations and listings for the same product; a suspension during 50 parallel reservations | Catalogue, Reservation, Redistribution | Either the command completes before the recall or suspension and is then handled by it, or it is refused | 0 deadlocks; 0 live listings of the recalled product; 0 active reservations at the suspended pharmacy in 1,000 runs | INV-19, INV-21, NFR-REL-05 | Global lock order; product first; re-check after the pharmacy lock |

### 15.3 Tactics by quality attribute

| Attribute | Tactics used |
|---|---|
| Performance | Bound work per transaction (cap `P-24`); index every hot path (§10.6); push instead of poll (SSE); prioritise work (dispatcher classes); introduce concurrency only where safe (workers per queue); CDN for static content; lazy-load heavy client code |
| Availability | Redundant stateless instances; health checks and readiness gates; persistent queues with retry and back-off; degradation to a parallel channel (dashboard); leader election with standby; WAL archiving and rehearsed restore; rolling deployments |
| Security | Authenticate actors (OTP, Argon2id, TOTP, link tokens); authorise per resource; limit exposure (no inbound ports, separate admin origin); encrypt data; validate input; detect (security events, alerts); recover (secret rotation runbooks) |
| Privacy | Minimise; hide (client snapping, encryption); separate (research store); aggregate (bands, suppression); by-construction types for third-party messages |
| Modifiability | Hexagonal modules; ports for every external system; published contracts; dependency rules enforced in CI; feature flags; expand/contract migrations |
| Testability | Pure domain code; injectable `Clock`; in-memory adapters; Testcontainers for real PostgreSQL; fake Telegram server; deterministic IDs in tests |
| Usability | Answer from an alert in two taps; visible state and deadlines (NFR-USE-05); RTL-first components; offline pickup code; localised problem messages |

### 15.4 Capacity and performance model

#### 15.4.1 Database and API

Assumptions for an average request: 2 lines, 20 pharmacies notified, 60% answer, one reservation per two requests.

| Quantity | Per request | Design load: 1,000 requests/day | Design peak: 60 requests/min |
|---|---|---|---|
| Rows written (request, lines, broadcasts, jobs, responses, deliveries, audit, reservations) | ≈ 120 | ≈ 120,000/day (≈ 1.4/s average) | ≈ 120/s |
| Transactions | ≈ 35 | ≈ 35,000/day | ≈ 35/s |
| Storage growth (rows + indexes, before retention) | ≈ 60–120 KB | ≈ 60–120 MB/day | — |
| Concurrent SSE connections | — | ≤ 2,000 patients (NFR-CAP-01) + ≤ 300 staff | Same |

A 2-vCPU PostgreSQL instance sustains thousands of short write transactions per second, so the design peak uses a few per cent of its capacity; the main operational task is autovacuum on high-churn tables (`pgboss.job`, deliveries, rate counters), which get table-specific settings. Two thousand idle SSE connections cost tens of megabytes of memory across two Node processes. **Non-risk** NR-01: database and API capacity at design load have more than 10× headroom.

At pilot volume (about one tenth of design load, AA-1) storage is a few gigabytes per year after retention.

#### 15.4.2 Telegram throughput — the binding constraint of the optional channel

This section applies only if Telegram is enabled. Web Push has no comparable published global limit, and a design-peak minute (60 requests × 30 pharmacies × 2–3 devices) is about 60–90 sends per second, which one worker process can issue in parallel; the load test confirms this (SRS G1-07).

Telegram's Bot FAQ advises staying under about one message per second in a single chat, notes that bots cannot send more than 20 messages per minute to a group, and gives a free bulk-broadcast budget of about 30 messages per second; higher rates require paid broadcasts, which need at least 100,000 Stars and 100,000 monthly active users — out of reach for the pilot. The dispatcher is therefore configured at 25 messages/s globally.

Each broadcast creates one message per target, and each message receives at most one final edit (response or closure), so Telegram calls per request ≤ 2 × |E| × τ, where τ is targets per pharmacy.

| Scenario | Requests/min | \|E\| | τ | Offered calls/s | Budget used (25/s) | Result |
|---|---|---|---|---|---|---|
| Pilot peak | 6 | 15 | 1 | ≤ 3 | ≤ 12% | NFR-PERF-01 met with large margin |
| Design average (1,000/day) | ≈ 0.7 | 30 | 1 | ≤ 0.7 | ≤ 3% | Met |
| Design peak | 60 | 30 | 1 | ≤ 60 | **240%** | Backlog during the burst |
| Design peak, personal chats | 60 | 30 | 3 | ≤ 180 | **720%** | Large backlog |

What happens in the design-peak burst: with 100 pharmacies, each receives about 18 broadcasts per minute and reaches the hourly individual-message cap `P-12` (20) after roughly a minute; after that it gets digests every `P-47` minutes (FR-NOT-030). The burst is therefore bounded at about 100 × 20 = 2,000 individual sends plus their edits. At 25 messages/s, first-ring sends (priority 1) drain in about 80 s and edits follow. Reservation alerts (priority 0) are unaffected. The dashboard path shows every broadcast within the NFR-PERF-01 budget throughout.

**Conclusion (R-01).** On Telegram's free tier, no architecture can issue every first-ring send within 5 s at the design peak, because the limit is Telegram's. For that reason NFR-PERF-01 sets separate targets (CR-02): 5 s for the dashboard, Web Push and reservation alerts at design load, and 5 s for Telegram only up to 20 messages/s, with a looser target at the peak. The first of these is met with a large margin at pilot volume and at the design average. At the peak, the worst case above drains in about 80 s, so the earlier target of 60 s contradicted this section; SRS v0.3.0 sets it to 90 s (CR-13). `P-59` caps personal-chat targets per pharmacy, since τ multiplies load directly (CR-05).

#### 15.4.3 Latency budgets

| Path | Budget breakdown (normal load) | Target |
|---|---|---|
| Submit → last send issued, Telegram path (QS-01) | Network to edge and origin ≈ 0.2 s; transaction (quota, eligibility, inserts) ≈ 0.05 s; job pickup via pg-boss low-latency delivery ≤ 0.5 s; 30 sends at 25/s ≈ 1.2 s | ≈ 2 s typical vs p95 ≤ 5 s |
| Staff answer → patient screen (QS-03) | Webhook transaction ≈ 0.05 s; `NOTIFY` + SSE ≈ 0.05 s; refetch ≈ 0.3 s | ≈ 0.5 s vs p95 ≤ 3 s |
| Catalogue search (NFR-PERF-03) | Trigram index over 20,000 products: tens of milliseconds | p95 ≤ 300 ms server |
| PWA first load (QS-15) | App shell + React + Mantine + router + query + i18n within 250 KB compressed; **MapLibre (~200 KB compressed on its own) is loaded only on the request-builder route**; fonts subset per script | LCP ≤ 3 s on Slow 4G |

### 15.5 Availability analysis

The 99.5% monthly target allows about 3.6 hours of unplanned downtime per month. Telegram, the code gateway and push are *not* in the availability chain for core functions, because each degrades to the dashboard or existing sessions (NFR-REL-04). In practice, though, a pharmacist who gets no alert does not answer, so alert delivery is monitored by evidence of arrival, not by send success (FR-NOT-015).

| Component | Failure mode | Effect | Detection | Recovery | Expected time |
|---|---|---|---|---|---|
| API instance | Crash, OOM | None (other instance serves); SSE clients reconnect | Readiness probe | Platform restarts | Seconds |
| Worker / dispatcher leader | Crash | Sends pause until standby takes the lock | Lock-holder heartbeat metric | Standby acquires advisory lock | < 30 s |
| PostgreSQL primary (no standby) | Host failure | **Full outage** | Health checks, provider alerts | Provider recovery or restore from backup + WAL | Minutes to < 4 h |
| PostgreSQL primary (with standby) | Host failure | Brief outage | Provider | Automatic failover | 1–2 min |
| Cloudflare | Regional incident | Users cannot reach the service | External uptime check | Wait, or switch DNS to provider LB (runbook) | Minutes to hours |
| Tunnel | Connector crash | None (two replicas) | Cloudflare health | Restart | Seconds |
| Telegram (if enabled) | Outage | Alerts continue by Web Push; Telegram sends queued | Failure-rate alert (NFR-OBS-03) | Automatic retry; dashboard banner | — |
| Telegram (if enabled) | Blocked for users while the API works | Staff who rely on it see nothing, although every send succeeds | No staff actions for 60 min in opening hours (NFR-OBS-03); target silent for `P-61` h | Target stops counting as working; owner told to use the staff app | ≤ 60 min to detect |
| Web Push | Service outage, or a phone suppresses alerts | Staff see requests only on an open dashboard | Missing receipts per service (aggregate) and per target | Retry; owner told; dashboard-only mode while a dashboard is connected (FR-PHA-038) | Per device: next check alert |
| `LISTEN` connection (per API instance) | Silent drop | Dashboards on that instance stop updating while requests still succeed | Heartbeat age > 60 s (ADR-0019) | Readiness fails; platform replaces the instance; SSE clients reconnect | < 2 min |
| Collector or telemetry backend | Outage | None for users; monitoring blind spot | Export-failure counter (daily digest); external uptime check still runs | Bounded queues drop data; restart Collector | — |
| Code gateway | One channel fails | None: the other channel is used | Delivery-rate alert per channel | Circuit breaker | Seconds |
| Code gateway | Both channels fail | New sign-ins blocked, except with a passkey; existing sessions fine | Delivery-rate alert | Provider switch | — |
| Object storage | Outage | Uploads and document views fail; core flows unaffected | Error rate | Wait | — |
| Region | Total loss | Full outage | External check | Restore in another region from cross-region backups | < 4 h (RTO) |

The single database is the dominant risk to the target (R-02). With a provider-managed instance and no standby, typical monthly availability is in the same range as the target, so a standby is required before the public launch (NFR-OPR-06, SRS G2-06). During the pilot the rehearsed restore keeps RTO within 4 h.

---

## 16. Cross-cutting concepts

### 16.1 Error model

A broken rule is a `DomainError` with a code, such as `already-reserved` or `wrong-state`. A global filter maps it to RFC 9457 problem types with an HTTP status and a stable code. The web app turns the code into a text (ADR-0014). `docs/guides/errors.md` has all codes, and a test compares it with the code. A refusal by a limit also says when it ends, and which request is in the way. The same error codes drive Telegram callback answers ("This request has closed", "Already answered by a colleague"). Unknown errors become a generic problem with the correlation ID; the user sees what to do next (NFR-USE-04).

### 16.2 Internationalisation and localisation

| Concern | Design |
|---|---|
| Message catalogues | One package (`packages/i18n`) with ICU MessageFormat catalogues for `ar`, `ckb`, `en`, used by the three web apps **and** the Telegram bot, so wording is consistent across channels (NFR-LOC-01) |
| Missing translations | CI fails if any key lacks a translation in any language (part of the Definition of Done, NFR-ORG-10) |
| Right-to-left | `dir` and `lang` set on `<html>` per locale; Mantine direction provider; CSS logical properties only (`margin-inline-start`, never `margin-left`), enforced by a stylelint rule; icons that imply direction are mirrored |
| Bidirectional text | Latin drug names and numbers inside Arabic/Kurdish text wrapped in `<bdi>` or Unicode isolates, so "Amoxicillin 500 mg" never reorders (NFR-LOC-02); the Telegram renderer inserts isolate characters likewise |
| Digits and dates | Western Arabic digits by default with a per-user Eastern Arabic option; 24-hour times for `ar`/`ckb` (NFR-LOC-03), formatted with `Intl` |
| Search normalisation | One normaliser (FR-CAT-010) shared by the catalogue indexer and the query path: Arabic/Kurdish letter folding (e.g. ي/ی, ك/ک, ە/ه variants), diacritics removed, digits unified |
| Fonts | Noto Sans Arabic (covers Kurdish letters) and a Latin face, subset and self-hosted |

### 16.3 Time and calendar

A `Clock` port supplies `now()`; tests inject a controllable clock. The calendar is two functions of the database: `pharmacy.open_times(pharmacy, during)` gives the periods in which a pharmacy is open (including intervals crossing midnight, exceptions and duty periods), and `pharmacy.is_open(pharmacy, at)` uses it. They are the only code that knows these rules, because the triggers for INV-01 and INV-28 must judge in the same way as the application. A test passes the instant as an argument. The browser gets moments, not rules: it compares them with the server's time, and uses `Asia/Baghdad` only to write a date. `pharmacy.today()` is today's local date (for licences and shelf life, BR-07). The database uses `now()` only inside guarded statements, so the deciding clock for deadlines is the database server's clock, which is NTP-synchronised by the provider (NFR-REL-06).

### 16.4 Configuration, parameters and feature flags

Deployment configuration (URLs, credentials, sizes) comes from environment variables and secrets (§12.5). Business parameters and flags live in the database as versioned sets (§10.7) and are changed only through the admin console with range validation, a reason and an audit record. No business rule reads a parameter from an environment variable.

### 16.5 Logging, correlation and redaction

**One identifier.** The correlation ID is the OpenTelemetry trace ID. Public requests and Telegram webhooks always start a new trace on our server. A `traceparent` sent by a client is recorded only as a span link and never adopted, so outsiders cannot choose our identifiers. The trace context is held in `AsyncLocalStorage`, written into job data and `NOTIFY` payloads, and attached to logs, audit rows (`correlation_id`) and problem responses (`instance`). §18.2 and ADR-0019 give the propagation rules.

**Logs.** Logs are JSON with `time, level, service, role, version, trace_id, span_id, actor (pseudonymous), module, event, durationMs` (NFR-OBS-01). The pseudonymous actor ID is an HMAC of the account ID with a logging key, so logs can be correlated without exposing account IDs.

**What is kept out.** A pino serializer drops fields outside an allowlist. Redaction removes known sensitive paths (`*.phone`, `*.otp`, `*.code`, `*.token`, `*.password`, `authorization`, `cookie`), and a final pass masks any phone-like digit run as a safety net (NFR-PRIV-04). Logs never contain URL query strings, request bodies, medicine or product identifiers, pharmacy identifiers or H3 cells (NFR-OBS-06). The same content policy applies to spans, metrics and error events (§18.2), and a CI test enforces it. Logs are kept `P-60` days (§10.8).

### 16.6 Audit trail (ADR-0016)

```mermaid
flowchart LR
    TX["Business transaction<br/>SET LOCAL dawa.actor_type, actor_id,<br/>channel, correlation_id"] -- "UPDATE state" --> TRG["AFTER trigger<br/>writes audit.record<br/>(same transaction)"]
    TRG --> REC[("audit.record<br/>append-only:<br/>INSERT, SELECT only")]
    SEAL["Sealer job (single instance,<br/>every 10 s, role audit_sealer)"] -- "reads committed rows in seq order" --> REC
    SEAL -- "chain_pos, prev_hash,<br/>hash = SHA-256(prev_hash ‖ record)" --> SEALT[("audit.seal<br/>append-only")]
    ANCH["Anchor job (daily)"] -- "latest chain head" --> SEALT
    ANCH -- "commit head hash" --> EXT[("Separate private<br/>Git repository")]
    VER["Verifier (on demand,<br/>monthly restore drill)"] --> REC & SEALT & EXT
```

Why asynchronous sealing: computing the chain inside each business transaction would serialise every state change in the system on a single "chain head" row. Instead, the trigger only *inserts* (no contention), and a single sealer chains rows in the order it sees them committed — uncommitted rows are invisible to it, so a row from a slow transaction is simply sealed in a later batch with a higher chain position. INV-14 (one record per transition, same transaction) is met by the trigger; FR-AUD-004 (hash chaining and verification) by the sealer and verifier; tampering by a database superuser is detected because the anchors live outside the database.

**Unlinking patients without breaking the chain.** Rows are never edited, so a patient's identity must not be in them in a form that lasts. For patient actors the trigger writes `HMAC(key_of_day, account_id)` instead of the account ID. The same patient has the same pseudonym within one day, which is enough to investigate abuse, and a different one the next day. Within `P-19` days an administrator can compute a known account's pseudonyms day by day; this read is itself audited. After `P-19` days the day's key is destroyed, so nobody can link the row to an account, while the hash chain, computed over the stored pseudonym, still verifies. The audit row points to a request ID, but by then the request no longer points to a patient (§10.8).

### 16.7 Caching

Client: TanStack Query caches server state per screen and invalidates on SSE events. Edge: static assets only. Server: small in-process caches for feature flags and catalogue reference data, but not for parameters (§10.7), invalidated by `NOTIFY` and a 60-second safety expiry. No personal data is cached on the server outside PostgreSQL.

### 16.8 Accessibility

Mantine components provide keyboard and screen-reader support; custom components follow WAI-ARIA patterns. Automated axe checks run in Playwright for every main screen in all three languages; manual checks use TalkBack with Arabic and Kurdish voices; touch targets ≥ 44 px and 200% zoom are part of visual regression tests (NFR-ACC-01/02).

### 16.9 Offline behaviour and the PWA

The service worker precaches the app shell and translation files. The patient's active reservations (pharmacy, lines, pickup code, QR) are persisted to IndexedDB on every successful fetch and shown when offline, with an "offline — last updated at …" banner (NFR-REL-07). Write actions are never queued silently: without a network the button is disabled with an explanation, and a failed request is reported as failed (IF-COM-02). Signing out clears IndexedDB and caches.

---

## 17. Development view

### 17.1 Repository layout

```text
dawa/
├── apps/
│   ├── api/                       # NestJS
│   │   ├── src/modules/           # identity, pharmacy, catalogue, discovery, reservation,
│   │   │                          # administration, audit, demo; planned: notification, trust,
│   │   │                          # research, redistribution
│   │   ├── src/app/               # settings, database, access, live updates, errors, commands
│   │   ├── src/shared-kernel/     # small plain types that all modules share
│   │   ├── src/cli/               # commands for the terminal
│   │   ├── src/__tests__/         # integration, invariant (INV-xx) and concurrency tests
│   │   └── dependency-fixtures/   # one broken example for every border rule
│   └── web/                       # patient, pharmacy, administrator and demo pages
├── packages/
│   ├── contracts/                 # zod schemas, shared by server and client
│   ├── database/                  # tables and reviewed SQL migrations
│   ├── i18n/                      # texts in ar / ckb / en
│   └── medicines/                 # the official medicine list, with its sources
├── analysis/, report/             # research material and the thesis
├── docs/                          # literature review, SRS, SAD, ADRs, standards
└── .github/                       # workflows, CODEOWNERS, issue and PR templates
```

`packages/abuse-policy` holds the rules for asking; the other three functions of §14.5 are planned. Not there yet: a second entry point for the worker, `packages/kernel`, `tools/leakage-sim` in TypeScript (§14.5), and `infra/`. Whether the web application is split into three (patient, staff, administrator) is decided with hosting (issue 60).

### 17.2 Conventions

TypeScript `strict` everywhere; oxlint and oxfmt with zero warnings (NFR-MNT-04); file and folder names in kebab-case; one command handler per use case named after it (`SubmitRequestHandler`); tests named after the requirement they verify (`INV-04 one holding reservation per line`, `FR-RES-010 lapses at confirm_by`) so that NFR-MNT-03 can be checked by a script; Conventional Commits with module scopes (NFR-ORG-04).

### 17.3 Testing strategy

| Level | Scope | Tools | Gate |
|---|---|---|---|
| Unit | Domain aggregates, state machines, abuse-policy, calendar, renderers | Vitest; fast-check property tests (e.g. random command sequences never violate a state machine; rendered channel messages never contain phone patterns) | Domain + application line coverage ≥ 80%, everything ≥ 60% (NFR-MNT-02); see below |
| Integration | Repositories, SQL, triggers, constraints, jobs, against real PostgreSQL + PostGIS | Testcontainers, Vitest | Every INV-xx has a named test |
| Concurrency | Races in §10.3 marked ⚡ | Parallel transactions on separate connections, repeated runs | NFR-REL-05 scenarios pass 1,000/1,000 |
| Contract | API responses match schemas; staff and channel schemas contain no forbidden fields; OpenAPI drift | zod, generated OpenAPI diff | No drift (NFR-MNT-05) |
| Component | React screens, RTL rendering, forms | Vitest + Testing Library | — |
| End-to-end | Patient, staff, bot (via fake Telegram) and admin journeys; screenshots in `ar`, `ckb`, `en` | Playwright | Smoke suite after each staging deploy |
| Performance | NFR-PERF-01…04 at design load with the peak profile | k6 against staging-sized infrastructure | Before pilot and before each release |
| Security | Authorisation matrix tests; ZAP baseline; dependency and image scans; secret scanning | Generated tests, ZAP, OSV, Trivy, gitleaks | No high findings (NFR-SEC-08/15) |
| Accessibility | WCAG 2.2 AA checks | axe-core in Playwright; manual audit | No serious violations |
| Restore | Backup restore + chain verification | Scheduled workflow | Monthly evidence (NFR-REL-02) |
| Usability | Patients and pharmacists | Moderated sessions, SUS | NFR-USE-01…03 |

**What CI measures today.** Only the server, `apps/api`. Unit tests alone must reach 85% of the lines and branches of `domain/`. Unit and API tests together must keep what they reached on 27 December 2026: 99% of the lines of `domain/` and `application/`, and 96% of all lines. Most of `application/` is reached by API tests: only the handlers of `discovery` have unit tests yet. The web app and the packages are not measured, so the 60% of NFR-MNT-02 is not shown for the whole project.

### 17.4 Architecture fitness functions

Fitness functions are automated checks that keep the code faithful to this architecture as it evolves. The last column says which of them exist.

| ID | Check | Protects | Today |
|---|---|---|---|
| FF-01 | dependency-cruiser: module boundaries and allowed directions (§7.3); `domain/` imports no framework or I/O; Notification imports no patient types (not checked yet: it can use the whole `index.ts` of Discovery and Reservation) | AP-04, AP-05, INV-20 | In CI (`pnpm deps`), and each rule has a file that breaks it |
| FF-02 | Lint: no `sql.raw()` with interpolated values; no `dangerouslySetInnerHTML` | T-14, T-20 | Planned |
| FF-03 | Test: every route has an authorisation policy or an explicit `@Public()` from an allow-list | QS-10 | In CI (`permissions.spec.ts`) |
| FF-04 | Script: every `INV-xx` and every Must FR in the SRS appears in at least one test name | NFR-MNT-03 | Planned |
| FF-05 | Migration lint: `timestamptz` only, no enums, `CREATE INDEX CONCURRENTLY` on large tables, `lock_timeout` set | INV-22, §10.10 | Planned |
| FF-06 | Bundle budget: patient initial JS ≤ 250 KB compressed (size-limit) | NFR-PERF-05 | Planned. The build only warns about a large file, before compression |
| FF-07 | i18n: no missing keys in any locale; no hard-coded user-facing strings (lint) | NFR-LOC-01 | Missing keys: in CI. The lint: planned |
| FF-08 | Contract: staff-facing and channel schemas contain none of `phone`, `name`, `patientId`, `lat`, `lng`, `cell` | INV-03, INV-20 | In another way: shapes refuse unknown fields, and `answers.spec.ts` proves that an answer with something about the patient does not leave the server. There is no list of forbidden names |

### 17.5 CI/CD pipeline

```mermaid
flowchart LR
    PR["Pull request<br/>feat/42-…"] --> L["Install (frozen lockfile)<br/>lint, format, typecheck,<br/>conventions"]
    L --> U["Unit tests<br/>+ coverage gates"]
    U --> I["Integration, invariant,<br/>concurrency tests<br/>(Testcontainers PostGIS)"]
    I --> F["Fitness functions<br/>FF-01…FF-08"]
    F --> S["Security: gitleaks,<br/>OSV, Trivy fs"]
    S --> B["Build images +<br/>SBOM + sign"]
    B --> R{"Review approved<br/>and all green?"}
    R -- "squash merge" --> DEV["develop"]
    DEV --> STG["Deploy to staging:<br/>migrate → roll api → roll workers"]
    STG --> E2E["E2E smoke, ZAP baseline,<br/>axe"]
    E2E --> REL["release/x.y.z → main<br/>tag vX.Y.Z"]
    REL --> APPROVE{"Manual approval"}
    APPROVE --> PROD["Deploy same digest<br/>to production"]
    PROD --> SMOKE["Smoke tests;<br/>auto-rollback on failure"]
```

Branching, protection rules, commit format, versioning and the Definition of Done are those of SRS §8.3 (NFR-ORG-02…10); this pipeline is their implementation.

---

## 18. Operations and observability

### 18.1 Service level objectives

| SLI | Source | SLO | Alert (NFR-OBS-03) |
|---|---|---|---|
| Availability of patient and staff APIs | External uptime checks + 5xx rate | ≥ 99.5% monthly | Error rate > 2% for 5 min |
| Broadcast dispatch latency (submit → dashboard; submit → send, per channel) | Histograms per priority | QS-01 / QS-02 targets | p95 > 10 s for 5 min |
| Alert send success, per channel | Delivery outcomes | ≥ 95% over 10 min | Failure rate > 5% over 10 min |
| Alert arrival, per channel | Push receipts; actions by linked staff in Telegram | Push: ≥ 95% of alerts have a receipt within 60 s | No receipts or actions for 60 min in opening hours while sends succeed (silent block, QS-21) |
| Scheduler lag | Oldest overdue deadline; job queue age | ≤ 60 s | Lag > 2 min |
| Queue depth per priority | pg-boss metrics | P0 empty within 10 s | P0 backlog > 0 for 1 min |
| OTP funnel, per channel | Sends, deliveries, verifications | Delivery ≥ 95% within 60 s (SRS G2-10) | Volume > 3× trailing median, or delivery < 70% (AC-02) |
| Backup and restore | Job outcomes | Daily success; monthly restore drill | Any failure |
| Audit chain | Verifier result | Valid | Any mismatch |
| Live-update path | `LISTEN` heartbeat age per API instance | ≤ 30 s | > 60 s → readiness fails (automatic); > 3 replacements in 1 h → page |
| Pharmacy response rate (pilot KPI) | Daily share of broadcasts answered (aggregate, no pharmacy identity) | ≥ 60% (SRS target) | < 35% on any day → daily digest, not a page (Chapter 4: below about 35% the platform is slower than phone search) |
| Telemetry pipeline | Export failures; dropped spans | No sustained loss | Any loss over 1 h → daily digest |

### 18.2 Telemetry (ADR-0019)

**Pipeline.** The OpenTelemetry Node SDK, loaded before the application, sends OTLP to an OpenTelemetry Collector container on each host. The Collector batches, applies a second redaction pass, samples and exports to one hosted OTLP backend (chosen under TBD-14: OTLP-native, EU region or as TBD-07 requires, processor agreement, retention ≤ `P-60`). Sentry receives errors only (`skipOpenTelemetrySetup: true`, tracing off), tagged with the trace ID. Exporters use bounded queues, so an unreachable Collector or backend drops data and never delays a request (NFR-OBS-08).

**Traces.** Every public request and Telegram webhook starts a new trace on our server. Context is carried across the asynchronous path:

| Boundary | Rule |
|---|---|
| HTTP → transaction → enqueue | Same trace; the W3C `traceparent` is written into the job's data in the same transaction |
| Job expected to start within 60 s (dispatch sends, digests) | Child span of the enqueuing span, so one trace shows submit → commit → every first-round send |
| Job scheduled later (deadline timers `P-22`, `P-03`, `P-04`; expansion rounds; long back-off retries; retention) | New trace with a span link to the originating trace |
| `NOTIFY` → SSE push | `traceparent` in the `NOTIFY` payload; push span linked |
| Telegram callback (pharmacist answer) | New trace linked to the dispatch trace stored on the broadcast row |
| Outbound Telegram call | Manual span (method, status, error code, `retry_after`, priority); the automatic HTTP span for `api.telegram.org` is suppressed, so the token-bearing URL is never recorded |

The `pg` instrumentation records parameterised SQL text, never parameter values.

**Content policy.** Spans, logs, metrics and error events may carry route templates, command and job names, priorities, outcomes, error codes, durations, counts and versions. They never carry personal data, secrets, URL query strings, headers, bodies, SQL parameter values, coordinates or H3 cells, medicine or product identifiers, pharmacy identifiers, or per-pharmacy response outcomes (NFR-OBS-06). Opaque request, broadcast and reservation IDs may appear on spans and logs, never as metric labels. Enforcement: instrumentation settings, an allowlist span processor and log serializer, Collector redaction, and a blocking CI test with a sentinel token, phone number and medicine name.

**Metrics.** OpenTelemetry semantic conventions where they exist, plus application metrics. Every label comes from a fixed set in code; the active-series budget is 5,000.

| Metric | Type, unit | Labels |
|---|---|---|
| `http.server.request.duration` | Histogram, s | `http.route`, method, status class |
| `dawa.dispatch.duration` (submit → dashboard; submit → send) | Histogram, s | priority, channel |
| `dawa.push.sends`, `dawa.push.receipts` | Counter | push service, priority, outcome |
| `dawa.telegram.calls` | Counter | method, outcome, error code |
| `dawa.telegram.bucket.wait` | Histogram, s | bucket (global, chat, group), priority |
| `dawa.jobs.queue.depth` / `dawa.jobs.queue.oldest_age` | Gauge / gauge, s | queue, priority |
| `dawa.scheduler.lag` | Gauge, s | timer type |
| `dawa.listen.heartbeat_age` | Gauge, s | instance |
| `dawa.sse.connections` | Up-down counter | audience |
| `db.client.connection.count` | Gauge | state |
| `dawa.ratelimit.hits`, `dawa.security.events` | Counter | limiter / event type |
| `dawa.otp.events` | Counter | channel, stage (sent, delivered, verified) |
| `dawa.discovery.funnel` | Counter | stage (opened, broadcast, answered, reserved, collected) |
| `dawa.telemetry.export_failures` | Counter | signal |

**Sampling and retention.** During the pilot (30–100 requests a day) all traces are kept. At design load the Collector keeps every trace with an error or slower than the QS-01 target, plus 10% of the rest. Logs, traces and Sentry events are kept `P-60` days (default 14); aggregate metrics up to 13 months (NFR-OBS-07).

**Clients.** The PWA and dashboards load no third-party telemetry script (as with the self-hosted tiles, ADR-0018). Uncaught errors, and optionally Core Web Vitals, go to our own rate-limited `POST /v1/client-reports` under the same content policy (NFR-OBS-09).

**Not a research source.** Operational telemetry includes non-consenting users and may be sampled, so no research result is computed from it. Research figures come only from the research store (ADR-0017, FR-RSH-013).

### 18.3 Dashboards and runbooks

Dashboards: *Overview* (availability, errors, latency), *Discovery funnel* (requests opened → broadcasts → answers → reservations → collections; an operational view only, since research results come from the research store), *Channels* (push, Telegram, codes), *Jobs and timers*, *Security*. Runbooks (in `docs/runbooks/`): alert channel outage or silent block; code channel outage or pumping attack; lost second factor and ownership recovery; medicine recall; suspected patient harm; service shutdown; database restore; region loss; secret rotation (bot token, keys, DB passwords); Cloudflare bypass; dispatcher stuck; audit chain mismatch; data subject request; incident response.

### 18.4 Operating with two people

Alerts go to e-mail and to a push-based on-call tool that does not depend on Telegram or on Dawa itself. Only symptoms that need action page anyone; everything else goes into a daily digest. During the pilot, one author is on call per week with a documented hand-over. The architecture's simplicity (two process types, one database, no broker) is itself the main operational mitigation.

---

## 19. Evolution path

Each step names the signal that would trigger it, so growth is driven by evidence rather than anticipation (AP-10).

| Trigger (measured) | Next step | Effort |
|---|---|---|
| Pilot passed, public launch planned | Add a managed hot standby with automatic failover (required by SRS G2-06) | Configuration |
| Push alerts prove unreliable on staff phones (QS-21, SRS G1-09) | Android app for staff with native push behind the same API, brought forward from R2 | Medium |
| Pool exhaustion or > 4 instances per role | PgBouncer (transaction mode) for the API pool; keep a direct connection for `LISTEN` | Small |
| Read load from dashboards and metrics > 40% of DB | Read replica for research aggregates and admin dashboards | Small |
| SSE fan-out across many instances | Redis pub/sub or a managed push service as the fan-out layer, keeping the event schema | Medium |
| Telegram budget regularly saturated | Smaller first ring with adaptive expansion; message batching per pharmacy; consider additional channels | Medium |
| Native apps (R2) | Same `/v1` API with opaque bearer tokens; FCM/APNs adapter behind the push port (INV-20 applies) | Medium |
| Additional staff alert channel (WhatsApp) | New adapter behind the channel port (QS-12) | Medium |
| POS / stock integration | An "auto-responder" client that answers broadcasts through the staff API with a responder credential; leakage controls unchanged because answers stay per request (SRS §11) | Medium |
| Several cities | Service-area partitioning in parameters and dashboards; same deployment. For federal Iraq also a new regulatory check, because the authorities differ | Small |
| Another country | Jurisdiction settings: currency, time zone, control schedule, regulator, price rules, languages, data residency. In R1 these are fixed to the pilot (SRS §11) | Medium |
| National scale or regulated data | Extract Notification as a service first (clean boundary, async already), then consider splitting core modules along existing schemas | Large |
| Stronger query privacy research | Private information retrieval or anonymous credentials evaluated against the simulator baseline | Research |
| Defence in depth for multi-tenant data | PostgreSQL row-level security on pharmacy-scoped tables using the existing `SET LOCAL` actor context | Medium |

---

## 20. Delivery roadmap

This document describes the architecture of the public launch (R1-L). It is reached in steps, and SRS Appendix F says which requirement belongs to which step. Each step uses the same modules, database and invariants, so later steps add to earlier ones and do not replace them.

**Since CR-35 the complete application is built before the pilot,** on the computers of the authors, and put online later. The phases below keep their dates and exit criteria for what the pilot needs. The other parts are built in this order, each as small pull requests:

1. foundations: module borders, parameters, safe repeats, separate database accounts;
2. search with names that people know, several medicines, better answers, typed names;
3. reservations: worker and deadlines, protected pickup codes, the counter, limits and notices;
4. alerts on a locked phone and complete screens for patients, counter staff and owners;
5. administration: registration, catalogue, settings, safety, audit search;
6. location and map;
7. sign-in with phone codes, and with a password and a second step;
8. study, deletion of old data, trading (switched off), hardening.

### 20.1 Phases until submission

The dates assume submission on 31 May 2027. The authors expect May or June; the exact date is not confirmed (TBD-20).

| Phase | Dates (weeks) | Content | Exit criteria |
|---|---|---|---|
| 0 Prototype (finished 26 Dec) | – 26 Dec | One flow with invented pharmacies: search a medicine, ask, answer live, reserve, confirm, pickup code; also close, cancel, decline, correct an answer and pause (CR-30); notices with sound on open pages (CR-31). Role picker, no real data, not public | Shown to the supervisor and 2–3 pharmacists; feedback written down |
| 1 Foundations | 26 Dec – 31 Jan (5) | Staging and CI, migrations, invitations and passkeys, catalogue import and search, pharmacy data and opening hours by script, push alerts with receipts | Push arrives on five phone brands, locked, overnight; a pharmacist can sign in on their own phone |
| 2 Ask and answer | 1 – 21 Feb (3) | Requests, eligibility without location, broadcasts, answers and corrections, live updates, pause, check alert, deadlines and sweeper | QS-01, QS-03, QS-05, QS-19, QS-21 demonstrated; tests of INV-01, 02, 05, 07, 25, 30 green |
| 3 Reserve and collect | 22 Feb – 14 Mar (3) | Reservations, confirmation, hold, pickup, cancellations, reopening, patient updates | QS-04, QS-09, QS-10, QS-22 demonstrated; NFR-REL-05 green |
| 4 Study and safety | 15 – 28 Mar (2) | Quotas and answer cap (`abuse-policy`), consent, export script, status page, scripts for suspension, recall and deletion | One full rehearsal of the pilot on staging gives a clean export; **the version for the pilot is frozen on 28 March** |
| 5 Hardening | 29 Mar – 18 Apr (3) | Security checks, load at twice the pilot peak, restore drill, usability tests, translations, runbooks, installation at pharmacies | SRS launch gate 1, except the soft start |
| 6a Soft start | 19 – 25 Apr (1) | 3–5 pharmacies; the others are installed | No open serious problem; gate 1 signed |
| 6b Pilot | 26 Apr – 9 May (2) | All pharmacies, at least 100 paired search tasks | SRS D-13 |
| 7 Analysis and writing | 10 – 30 May (3) | Frozen analysis scripts, results, discussion | Submission |

**Checkpoint on 29 March.** The pilot goes ahead only with the ethics approval, the authority's written answer, 15 pharmacies and a working flow on staging. If one is missing, the pilot waits. If it cannot finish by the deadline, the report rests on the pre-pilot results of Chapter 4 and on usability tests with the working system (R-16).

**Reserve.** If the deadline is the end of June, keep these dates and use June as reserve. Do not fill it with features. The plan assumes that both authors can work on it steadily; their own examinations are not included, because the dates are not known.

**If time runs out,** cut in this order: trading between pharmacies, the map, sign-in with phone codes; after them the status page and the third language of the interface (after asking the pilot pharmacies which two they need). Whatever is not finished on 28 March stays out of the pilot's version and waits until the pilot is over, so that the software does not change while it is measured. Do not cut the gates, the consent, the push receipts or the tests of the invariants.

**Work that does not wait for code.** Ethics approval, the written answer of the health authority and the recruitment of pharmacies depend on other people and can take weeks. They start before Phase 1.

**The code at the end of the prototype.** The code that Phase 1 starts from follows the module boundaries, the multi-line data model, the guarded transitions, the lock order and the live updates described here. The database enforces INV-01 (without the pause, the notification target and the radius), 02, 04, 05, 07, 08, 09, 15, 18 (for the licence only), 21, 25, 27 and 28 as in §10.3. It differs in the points below; each one must be closed in the phase named, before real people use the system.

| Element | In the prototype | Closed in phase |
|---|---|---|
| Identity | Closed by invitations, passkeys and roles (ADR-0025). Only the demo still has a random ID in the browser and the pharmacy in the address, and it cannot start in production. There is no way yet to suspend an administrator (FR-ADM-007) or a patient | 1 |
| Applications | One web application for all roles; one process with no worker | 1 |
| `Idempotency-Key` (§10.5) | Every command about requests, reservations and pauses needs one. Not used where the answer is a code or part of signing in, because the answer would be stored. If the answer to an invitation is lost, inviting again makes a second code, and the first one ends by itself | 2 |
| Audit records (INV-14) | Written by triggers (ADR-0016). The application still owns the tables, so separate database roles are missing (issue 60) | 1 |
| Pause (FR-PHA-021) | Compared with the clock whenever it is read. Nothing runs when it ends, so an open page has to count down by itself | 2 |
| Pharmacy details | The owner sets the opening hours, holidays and night duty on a page, at most `P-35` periods a day; administrators can do it with `pnpm pharmacy hours`. Each change counts at once, and reservations that wait go on. The owner changes the trade names, the address in three languages and the phone number on a page; nobody checks them again, the audit record has the old and the new ones, and open pages of patients who ask or have reserved there are told (FR-PHA-018). That a new name looks like the one of another pharmacy is not noticed there: the page of administrators and `pnpm pharmacy` warn | 1 |
| Registration of a pharmacy (FR-PHA-001, 008, FR-ADM-002) | Administrators see who waits, and accept, refuse, suspend, bring back, renew, correct and end on a page (`POST /v1/pharmacies/:id/decision`, permission `pharmacies.decide`, a passkey of the last 15 minutes). The page sends back what it has shown, so an old page cannot overrule a newer decision. The record then names the person who was signed in. They also register a pharmacy (`POST /v1/pharmacies`) and correct its papers there. It begins without opening hours, because wrong ones would send patients to a closed door. `pnpm pharmacy` does the same on the server for when nobody can sign in. It also records the trade names, the legal name, the responsible pharmacist, the number in the syndicate, the district and the place (issue 73); administrators compare them with the papers on a page. The place is two columns in degrees: PostGIS follows with the distance (issue 87). The audit record has every fact except the name of the pharmacist: it says only when that name or the number in the syndicate last changed (`owner_changed_at`), which is also so after a typing mistake. There is no `PENDING_CHANGE`: the command that changes a licence or one of the papers is itself the new check. A refused pharmacy registers again as a new one instead of going back to `PENDING`. The administrator who registered a pharmacy cannot approve it (FR-ADM-003), but the names are only typed, and whether an administrator also works there is not known | 1 |
| Overview for administrators (FR-ADM-008) | `GET /v1/overview/requests` and `/alerts` count, in the module that owns the tables, and the page puts them together. So no module has to know all others, and one part that fails hides nothing else. The page asks again only when somebody opens it, comes back to it or taps, or when the connection returns, but not by a clock, because every request counts as activity and would keep an administrator signed in (NFR-SEC-10). Nobody is told of a fault while no page is open, and nothing is stored (§18) | 2 |
| Suspension (FR-ADM-004) | Ends reservations and hides offers at once. Patients are told when a page is open or when they open one, not by push (issue 44). If ending the reservations keeps failing, only the log says so. Retries after a deadlock are logged, not counted (§10.5) | 2 |
| Catalogue (FR-CAT-001, 008) | National master list with search in the database (ADR-0024). Brands and Arabic and Kurdish names come from public registers and wait for a pharmacist (ADR-0027). Prescription status, cold-chain mark, pack size and many brands are missing, because no source has them | 1 |
| Logs (NFR-OBS-01, §16.5) | JSON with `time, level, service, actor, module, msg, err`, for an answered request also `method, route, status, durationMs`, and `correlationId`, which is a random number and becomes the trace ID with tracing. Missing: `span_id`, `event`, `role` and `version` (one process, no release), and deletion after `P-60`, which belongs to hosting. The key for the pseudonym is new with each start and is not stored. Commands for the terminal write plain text | 5 |
| Security headers (§13.8) | Every answer of the application has the content policy, `nosniff`, `no-referrer` and `no-store`, also a refusal and a live stream; only the files of the web app may be kept. Two answers come from Fastify itself and have none of them: a request that is not valid HTTP (400, 408, 431), and one that arrives while the server closes (503). Both are fixed texts. Missing: `Permissions-Policy`, `Cross-Origin-Opener-Policy`, trusted types and HSTS (issue 60), and a test that fails when the policy is violated. `style-src` still has `'unsafe-inline'`, because Mantine writes three `<style>` elements: the values of the theme, its responsive classes, and a scroll lock when a sheet opens. The lock contains the width of the scroll bar, so no fixed hash fits it. Without it we need the values of the theme in a file, `withGlobalClasses={false}` and our own scroll lock. Scripts must always come from a file | 5 |
| Parameters (FR-ADM-020…022, §10.7) | Changed on a page of the administrators, or with `pnpm parameters`. Who changes one sends the version they have seen, and is refused if somebody else was faster. `P-29`, `P-36` and the limits of NFR-SEC-10 are constants until the sign-in steps, `P-42` until pickup codes change. Values that are not whole numbers and feature flags (FR-ADM-030) are missing | 2 |
| Limits against misuse (FR-ABU-*) | The limits for asking and reserving are built, and the pause after `P-10a` reservations that nobody collected. It is computed, not stored, so nobody can lift it for one patient (FR-ABU-040). No reports, flags or `P-06s`, no `P-54`, because no place is known. The refusal of a controlled name comes before the limits and is not counted | 4 |
| Typed names (FR-REQ-017, FR-RSP-014) | The clock of the requests removes the text after `P-69` days, because there is no worker yet. Administrators see them, block one or say that nothing is to do. They cannot add or connect a medicine yet (FR-CAT-021, issue 84) | 4 |
| Recalls (FR-ADM-040, 042, 044) | `catalogue.recall` names a medicine, and a brand or a batch if only some packs are recalled. Triggers keep the state of the medicine in step with it. Recording one adds a job, which finds the pharmacies that hold the medicine and rings there once each. Patients read it in the app and get no alert yet (issue 44). Who has collected a pack of a recalled batch is not told: nobody writes down which batch was handed over, and whether that is enough is a question for the authors. Instead of `collected_qty` a line says only whether it stayed at the pharmacy, because nobody collects a part of the packs. Listings follow with trading (issue 93) | 4 |
| Installing (ADR-0013) | The web app can be installed, and the settings say how. The service worker shows alerts for staff: tests, requests, reservations, recalls and the daily check, which makes no sound (issues 44, 228, 258). Nothing works offline yet (issue 81) | 1 |
| Jobs (ADR-0005) | pg-boss is there, behind the port `Jobs`: a job is written in the transaction of the change. It runs inside the server, and makes its tables itself when it starts. The worker as a process of its own, and a separate account for making tables, come with issue 60 | 3 |
| Deadlines (ADR-0006) | Requests and reservations end on time: triggers refuse what is late, and a sweep in the server ends what is over every 10 seconds. The worker and the delayed jobs are missing | 3 |
| Reservations that end at the pharmacy (FR-RES-020, 022, 023) | Built, with who ended it and why. A cancelled hold counts as broken in the numbers of the pharmacy (FR-PHA-040), which are switched off during the study. The reason of a refusal stands in the reservation and not in the audit record. The patient reads that it was not handed over, but not why | 3 |
| Pickup code (INV-15) | Stored as plain text. Wrong codes are limited (`P-27`), but counted in the memory of the server, so a restart forgets them | 3 |

### 20.2 What the pilot can do without

These parts are not a condition for the pilot. CR-35 has most of them built before it all the same; Telegram is not built. The pilot runs with the replacement below, even if the part is built. Switching on what collects more personal data or changes the study needs the agreement of both authors, and the privacy assessment and the ethics approval must cover it (SRS Appendix F). Administration screens only replace the scripts, so they are used as soon as they are ready.

| Element | In the pilot | Why |
|---|---|---|
| Code gateway (WhatsApp, SMS) | Not used; invitations instead (FR-ACC-025) | Removes registration, cost and a data processor |
| Telegram and its dispatcher | Not used | Optional (ADR-0020) |
| Map, tiles, H3 cells, PostGIS queries | Not used; every open pilot pharmacy is asked | At most 30 pharmacies in one city, so distance does not decide who is asked. No patient location is collected |
| Object storage for uploads, malware scanner | Not used | No uploads; licences are checked on paper |
| Administration and research consoles | Scripts and one status page, until the screens are ready | Two users, who are the authors |
| Research store | Export files, encrypted and access-limited to the authors (NFR-ETH-03) | One export at the end |
| Audit hash chain and patient key destruction | Append-only audit records only; everything is deleted after the pilot | Short life of the data |
| Tracing backend | Logs, metrics, alerts and error reports | Low volume |
| Redistribution module (B2B) | Switched off, even if it is built | D-11 |

What the pilot cannot do without is the patient PWA, the staff PWA, one image with the `api` and `worker` roles, PostgreSQL, the edge, and Web Push. The multi-line data model, guarded transitions, lock order, deadline timers and channel port are built as described here from Phase 1, because adding them later would mean rewriting the core.

### 20.3 After the pilot: towards the public launch

The features are built earlier (§20.1). What follows is what has to be true before the public can use them. No dates are given, because they depend on the pilot result and on who continues the project.

1. **Decide** from the pilot whether to continue (SRS G2-01). Change the design where the pilot showed it wrong.
2. **Work without the authors:** a contract with a code provider for phone sign-in and recovery; self-registration and administration screens tried by people who did not write them.
3. **Work across the whole city:** location cells, radius, expansion and distance bands tested with the real density of pharmacies.
4. **Serve real prescriptions:** what the pilot shows is missing from requests with several medicines, partial quantities and alternatives, which CR-32 moved into the pilot.
5. **Protect at scale:** limits adjusted to pilot data, tracing, load at design volume.
6. **SRS launch gate 2,** including legal entity, funding, support, standby database and external security test. Then the public launch in Sulaymaniyah.
7. **Separately, when their conditions are met:** B2B (written confirmation of the authority), Telegram (if pharmacies ask for it), other cities, native apps.

---

## 21. Architecture evaluation

### 21.1 Method

A lightweight ATAM was carried out by the authors: the business drivers (§2.1) and utility tree (§15.1) were used to select scenarios; for each (H, H) and (H, M) scenario the architectural approach was traced, and its risks, sensitivity points and trade-offs were recorded. The evaluation should be repeated with the supervisor as an independent reviewer before implementation begins, and again before the pilot. The outputs below are inputs to that review.

### 21.2 Risks

| ID | Risk | Scenario | Likelihood / impact | Mitigation | Owner |
|---|---|---|---|---|---|
| R-01 | If Telegram is enabled, its free-tier limits delay sends at the design peak | QS-02 | M / L | Priorities, caps before enqueue, best-effort edits, dashboard channel; CR-02, CR-05; measure in load test with the fake Telegram's rate limiter | Authors |
| R-02 | Single database instance is a single point of failure | QS-08 | M / H | Managed service, cross-region WAL, rehearsed restore, standby required before the public launch (SRS G2-06) | Authors |
| R-03 | In-house authentication has a flaw | QS-10 | L / H | Standard primitives only, ASVS V6/V7 checklist, dual review, ZAP, authorisation tests | Authors |
| R-04 | pg-boss maintenance stalls or a defect blocks progress | QS-01 | L / M | Jobs behind a `Jobs` port; Graphile Worker is a drop-in alternative on the same database | Authors |
| R-05 | Hosting region becomes unavailable (conflict, provider failure) or violates residency rules | QS-08 | M / H | Cross-region backups, IaC, portable images; decision criteria in §12.4 | Authors + supervisor |
| R-06 | Residency rules force a local data centre without managed PostgreSQL | — | L / M | Self-managed PostgreSQL with pgBackRest and streaming replica; more ops time | Authors |
| R-07 | Sybil accounts defeat quotas and leakage is higher than acceptable | QS-11 | M / M | Simulator quantifies; staff-linked controls; device signals (FR-ABU-006); results reported honestly in the thesis | Researchers |
| R-08 | Web Push unavailable on older iOS or uninstalled PWAs | QS-03 | H / L | SSE on open page; in-app notices; install prompts; CR-10 | Authors |
| R-09 | Patient bundle exceeds 250 KB (map library) | QS-15 | M / M | Lazy-load map route; FF-06 budget | Authors |
| R-10 | Codes to +964 are unreliable, costly or not approved: SMS sender names must be registered per operator, and WhatsApp may require a registered business | — | M / H | Two channels behind one port, passkeys, delivery test per operator before the public launch (SRS G2-10), not needed for the pilot (SRS D-14); registration started early (TBD-05) | Authors |
| R-11 | DPIA rejects TLS termination at Cloudflare | — | L / M | Provider load balancer fallback path already designed (§12.2) | Authors |
| R-12 | Two-person team cannot sustain on-call during the pilot | — | M / M | Simple architecture, actionable alerts only, runbooks, weekly rotation | Authors |
| R-13 | The operator's response table links answers to pharmacies, so over time it forms a partial stock map. That weakens the claim that pharmacies need not publish stock | QS-11 | M / M | Telemetry is kept out of this risk by design: no pharmacy identifiers or per-pharmacy outcomes in logs, traces or metrics (ADR-0019). Retention and access limits on the pharmacy link (SRS TBD-13); study codes in exports; no "who holds X" query (INV-11); stated in the threat model and thesis | Authors + supervisor |
| R-14 | No telemetry backend meets the criteria (OTLP, EU region or TBD-07 residency, processor agreement, retention ≤ `P-60`, pilot volume in a free or low tier) | — | L / M | The Collector keeps the backend swappable; fallback is Collector → local Prometheus for metrics, with logs kept on the host for `P-60` days (TBD-14) | Authors |
| R-15 | Telegram is blocked in the Kurdistan Region, as it is in federal Iraq since November 2026 | QS-21 | H / L | Not needed: Web Push is primary and Telegram optional (ADR-0020). Impact was high before this change | Authors |
| R-16 | The pilot does not fit before submission, because the complete application is built first (CR-35), by two people who also study | — | M / H | What the pilot needs works after every step; fixed cut order (§20.1); the version for the pilot is frozen on 28 March, checkpoint on 29 March, June as reserve; the pre-pilot results of Chapter 4 stand on their own if the pilot moves | Authors + supervisor |
| R-17 | The health authority refuses or does not answer. The Kurdistan health ministry has publicly warned against buying medicines online | — | M / H | Ask early and in writing, explain that nothing is sold or delivered (DR-02); no pilot without an answer (SRS G1-03) | Authors + supervisor |
| R-18 | Too few pharmacies take part or answer, so requests fail and patients leave | — | M / H | Recruit in clusters so that one area is well covered; training; response-rate monitoring; coverage target before the public launch (TBD-19) | Authors |
| R-19 | Web Push is delayed or suppressed by battery saving on some Android phones, or staff do not install the app | QS-21 | M / H | Receipts, check alert, repeated reservation alerts, device test at every pharmacy (SRS G1-09); staff Android app as fallback (§19) | Authors |
| R-20 | No legal entity, funding or support after the pilot | — | M / H | Public launch blocked until solved (SRS G2-03…05); otherwise a planned shutdown (NFR-OPR-05) | Authors |
| R-21 | The two-week pilot overstates success, because pharmacists are still curious, and invited patients are friendlier than the public | — | M / M | Soft-start data left out; daily trend reported; optional extension (SRS D-13); limitation stated in the report; no claim about long-term use | Authors |

### 21.3 Sensitivity points

| ID | Parameter or decision | Affects | Note |
|---|---|---|---|
| SP-01 | `P-24` (pharmacies per round) × targets per pharmacy | Telegram load (QS-02), discovery success (SQ1) | Load is linear in both |
| SP-02 | H3 resolution (`P-21`, CR-01) | Location privacy (L-02) vs matching precision | One step changes cell area about 7× |
| SP-03 | `P-11`, `P-06`, `P-53`, `P-54` | Leakage (QS-11) vs patient choice and convenience | The simulator maps this trade-off |
| SP-04 | pg-boss pickup interval / low-latency delivery | Dispatch latency vs database load | Tune in load test |
| SP-05 | Sealer interval | Freshness of the audit chain vs load | 10 s is ample |
| SP-06 | Session idle timeouts | Security vs staff convenience | Staff 12 h matches a shift |
| SP-07 | `P-61` (evidence window of a target) | Missed requests vs pharmacies wrongly left out | Too short excludes quiet pharmacies, too long hides a block |
| SP-08 | `P-63`, `P-66` (reopening) | Patient recovery after a failed hold vs length of a request | Chosen by judgement; review with pilot data |

### 21.4 Trade-offs

| ID | Trade-off | Decision |
|---|---|---|
| TO-01 | Privacy vs one-tap usability for Telegram content | Standard mode shows products and distance band, no patient data; minimal mode per pharmacy (D-03, TBD-02) |
| TO-02 | Strong consistency vs availability | One database, strong consistency; a DB outage is a service outage, mitigated by managed HA later (R-02) |
| TO-03 | Simplicity vs headroom | No Redis/broker; known next steps (§19) |
| TO-04 | Security vs friction | Second factor for all staff, but remembered per device for 30 days (`P-65`); patients may use a phone code alone (deviation in §13.12); Turnstile only on codes and after failed logins |
| TO-05 | Latency vs resilience in hosting | European primary with cross-region backups recommended over Gulf regions (§12.4) |
| TO-06 | Exact matching vs location privacy | Cell-centre distance; ≤ ~0.5 km error at the radius edge (§14.4) |
| TO-07 | Asynchronous audit sealing vs immediate chain | Async sealing avoids global serialisation; integrity gap of ≤ 10 s before a row is chained |
| TO-08 | Alert reach vs independence | Telegram was easier for pharmacists to start with, but a third party or a government can switch it off. Web Push needs an install step and is less reliable on some phones, but is ours to measure and fix (ADR-0020) |
| TO-09 | Patient history vs privacy | 90 days, so a patient cannot look up older requests, and the operator cannot either (D-12) |

### 21.5 Non-risks

| ID | Statement |
|---|---|
| NR-01 | Database and API capacity at design load have > 10× headroom (§15.4.1) |
| NR-02 | Catalogue search meets NFR-PERF-03 with `pg_trgm`; no search engine needed |
| NR-03 | 2,300 concurrent SSE connections are well within two Node processes |
| NR-04 | Patient-perceived latency for live responses (QS-03) is far inside its budget |
| NR-05 | Every invariant has a database-level or by-construction guarantee (§10.3) |

### 21.6 Change requests to the SRS

These proposals keep the SRS and the architecture consistent. **Status:** CR-01…CR-11 were applied in SRS v0.2.0 (2026-12-23), CR-12 in SRS v0.2.1 (2026-12-24), CR-13…CR-24 in SRS v0.3.0 and CR-25…CR-27 in SRS v0.4.0 (both 2026-12-25), CR-28 in SRS v0.4.1, CR-29 in SRS v0.4.2, CR-30 in SRS v0.4.3 CR-31 in SRS v0.4.4, CR-32 in SRS v0.5.0, CR-33 in SRS v0.5.1 and CR-34 in SRS v0.5.2 (all 2026-12-26), CR-35 and CR-36 in SRS v0.6.0 (2026-12-27), CR-37…CR-39 in SRS v0.7.0 (2027-01-01), CR-40 in SRS v0.7.8 (2027-01-02). CR-25, CR-27 and CR-30…CR-32 choose the features of the first version, which the supervisor has left to the authors. Both authors agreed on CR-30, CR-31 and CR-32 on 2026-12-26; for CR-34…CR-40, A. E. Tariq reports that L. B. Taha agrees. The authors also choose the pilot length (CR-26), but the matching change to objective O2 is agreed with the supervisor (SRS TBD-15). Supervisor approval is still required for CR-01…CR-24; a rejected CR is reverted by PR with a further SRS version bump (NFR-ORG-08).

| ID | SRS item | Proposed change | Reason |
|---|---|---|---|
| CR-01 | `P-21`, FR-REQ-006 | Replace "cell size 500 m (250–1000)" with "H3 resolution 8 (allowed 7–9)"; state that snapping happens on the client and the server never receives coordinates | Hexagonal grid; stronger privacy (§14.4) |
| CR-02 | NFR-PERF-01 | Split into: (a) submit → broadcasts committed and visible on dashboards p95 ≤ 5 s at design load; (b) reservation alerts sent p95 ≤ 5 s at design load; (c) first-ring Telegram sends p95 ≤ 5 s while offered Telegram load ≤ 20 messages/s, and ≤ 60 s at the design peak | External rate limit (§15.4.2) |
| CR-03 | NFR-SEC-01 | Pin "OWASP ASVS **5.0.0** Level 2"; cite requirements as `v5.0.0-x.y.z` | Version ambiguity |
| CR-04 | IF-SW-06 | "Live updates via Server-Sent Events" (drop "or WebSocket") | ADR-0012 |
| CR-05 | FR-NOT-001, Appendix B | New parameter `P-59` maximum personal-chat targets per pharmacy (default 2); recommend a group target for pharmacies with several staff | Telegram load multiplies with targets (AA-2) |
| CR-06 | TBD-08, NFR-PRIV-07 | Resolve TBD-08: self-hosted OpenStreetMap vector tiles (PMTiles); tile requests also stay first-party | ADR-0018 |
| CR-07 | NFR-SEC-10 | Specify idle/absolute session timeouts per audience (table in §13.6) | ASVS V7 asks for documented timeouts |
| CR-08 | TBD-04, NFR-REL-02 | Record the hosting criteria; require backups and WAL archive in a second region and account | Regional risk (§12.4) |
| CR-09 | §9.2 data dictionary | Pickup code stored as HMAC (lookup) + encrypted (re-display); OTP stored as HMAC | Short codes are brute-forceable if only hashed (§13.7) |
| CR-10 | OE-01, FR-NOT-020 | Note that Web Push on iOS needs iOS 16.4+ and a Home Screen install; otherwise in-app and SSE only | Platform limit (R-08) |
| CR-11 | NFR-PERF-07, FR-REQ-043 | Make closure edits best-effort under load (correctness is guaranteed by the server rejecting stale buttons); keep response edits at p95 ≤ 5 s under normal load | Telegram budget priority |
| CR-12 | NFR-OBS-01, §9.4, Appendix B, §5.2, TBD-07, TBD-13 | Trace ID as correlation ID; new NFR-OBS-05…09 (tracing across asynchronous boundaries, telemetry content, retention, non-blocking export, first-party client reports); new parameter `P-60` (telemetry retention, default 14 days); new IF-SW-07 and TBD-14 (telemetry backend) | ADR-0019 |
| CR-13 | D-02, C-03, A-03, §5.7, FR-PHA-034…038, FR-NOT-014…016, NFR-PERF-01, NFR-USE-01, NFR-REL-04, `P-61`, `P-67` | Staff web app with Web Push becomes the primary channel; Telegram optional behind a flag; a target counts as working only on evidence of arrival; Telegram peak target 60 → 90 s | Telegram block (R-15); a blocked app accepts sends silently; the 60 s target contradicted §15.4.2 |
| CR-14 | D-05, A-08, FR-ACC-002, INV-20, IF-SW-02, TBD-05, `P-62` | Codes by WhatsApp or SMS through one gateway | SMS alone is hard to set up in Iraq (R-10) |
| CR-15 | FR-ACC-010, 011, 016…019, FR-PHA-039, NFR-SEC-13, `P-65` | Second factor or passkey for all staff; no reset by phone code alone; recovery codes; recovery with identity check; ownership recovery; passkeys for patients | ASVS v5.0.0-6.3.3, 6.4.3, 6.4.4, 6.6.1; INV-16 had no answer to a lost owner |
| CR-16 | FR-ACC-015, `P-64` | Unlink history when a number returns after long inactivity | Reassigned numbers exposed medicine history (T-24) |
| CR-17 | FR-REQ-040…045, FR-RSP-022, INV-06, INV-07, INV-29, §7.3.1, `P-63`, `P-66` | New state `HOLDING`; request reopens after a pharmacy fails a hold; FR-RSP-022 raised to Must | A hold (120 min) outlasts its request (60 min), so the promised fallback to other pharmacies was impossible |
| CR-18 | INV-12, FR-B2B-029, FR-ADM-041, 042, 044, §7.3.5 | Quantity always returns to available, also on ended listings; `RESOLVED` counted; recalls reach active and recent reservations | Cancelling an offer on an ended listing violated INV-12 and would have been rejected by the database |
| CR-19 | INV-21, FR-ADM-004, FR-PHA-010, §7.3.3 | Suspension, licence expiry and deactivation cancel pending and confirmed reservations and reopen the requests | INV-21 and §7.3.3 contradicted each other |
| CR-20 | `P-18a`, D-12, FR-AUD-002, 003, 007, INV-31, §9.4 | Patient history 90 days (was 365); audit pseudonym keys destroyed after `P-19`; separate deletion role for audit | History outlived the patient link by 275 days; audit records could re-link patients for two years; no role could delete audit records |
| CR-21 | D-10, FR-ACC-009, DR-21 | Adults only; requests for others allowed without collecting details | Consent of minors |
| CR-22 | §6.1, NFR-SAF-01…03 | Hazard analysis, incident assessment, pharmacist check of the catalogue | No safety analysis existed |
| CR-23 | §1.2, §12.5, D-11, NFR-OPR-01…06, TBD-15…20 | Release stages, launch gates, operation requirements; B2B off during the pilot | Needed to go live |
| CR-24 | FR-RES-024, FR-NOT-016, DR-14 | Show packs already promised; repeat unanswered reservation alerts; price display off until price rules are confirmed | One pack could be promised twice; official price stickers |
| CR-25 | §1.2, §1.3, Appendix F, §12.5 | Every functional requirement assigned to a stage; "Must" means the public launch; gates 1 and 2 refer to the assignment | The pilot was the whole of R1 without B2B, about 21 weeks of work |
| CR-26 | D-13, NFR-CAP-01, TBD-15 | One soft-start week and two measured weeks instead of four weeks | Two weeks give nearly the same precision for the response rate; the number of paired tasks decides SQ1. Needs changes to objective O2 (Chapter 1) and Chapter 3 |
| CR-27 | D-14, FR-ACC-025, TBD-05 | Pilot accounts by personal invitation, without patient phone numbers | Removes the code provider from the critical path and reduces personal data |
| CR-28 | NFR-ORG-03, NFR-ORG-04 | One author may merge a pull request without the second approval; more commit scopes; commit messages checked in CI only | Two people, one of whom may be away; scopes for code that belongs to no single module; ADR-0022 |
| CR-29 | SRS F.2, F.3 (FR-REQ-040, FR-RES-007) | Closing and cancelling a request moves from the prototype to the pilot; reduced forms of the prototype listed | The authors confirmed the exact prototype flow on 2026-12-26 |
| CR-30 | SRS F.1, F.2, F.3 (FR-CAT-010, FR-REQ-024, 040, 041, FR-RSP-011…013, 021, FR-RES-009, 017, FR-PHA-020…023) | 14 requirements move from the pilot to the prototype, in reduced forms: search, close, cancel, decline, change an answer, pause, pharmacy details. Partly reverses CR-29 | A demo without a way back ends at the first mistake, and pharmacists can comment on these steps before the pilot is built. No new table is needed: `holds_line` and `superseded_at` were already there for this |
| CR-31 | SRS F.1, F.2, F.3 (FR-NOT-016, FR-NOT-020) | Both move from the pilot to the prototype, on open pages only | The screens gave no sign of a reservation unless the right page was open (A. E. Tariq, 2026-12-26). Push alerts stay in the pilot, because they need HTTPS and a service worker |
| CR-32 | SRS F.1, F.2, F.3 (FR-CAT-002, 014, FR-REQ-003, 015, FR-RSP-003, 026, FR-RES-003, 014) | The prototype stage is finished. Eight requirements move from the public launch to the pilot | Both authors decided on 2026-12-26 to build the full application now. A prescription often names several medicines, and pharmacies often have another brand or fewer packs. The data model has lines, so no table is rebuilt. The launch gates stay as they are |
| CR-33 | SRS TBD-09, F.3 (FR-REQ-002, FR-CAT-010) | The source of the catalogue is the national master list of the Kurdistan Medicines Control Agency; controlled medicines are blocked by the UK list and two national code groups until a pharmacist confirms the national list | Medicines written by hand had no source. The authors asked on 2026-12-26 for an official list that stays up to date (ADR-0024) |
| CR-34 | SRS §5.13, F.1, F.2, F.3 (FR-ACC-013, FR-ACC-019, FR-ACC-025, FR-PHA-030, FR-PHA-032) | The pilot has five roles instead of three: Patient, Assistant, Pharmacist, Owner and Administrator. Owners invite and remove their own staff and replace lost devices on a screen; administrators can do the same for every pharmacy | Issues 41 and 42, and the request of 2026-12-26 for role-based access. The matrix of §5.13 is the same one that the public launch needs, so nothing is built twice. A. E. Tariq reports that L. B. Taha agrees |
| CR-35 | SRS Appendix F (F.1, F.2), SAD §20 | The complete application is built now: pilot, public launch, and eight features from "later" (FR-ACC-007, FR-ADM-025, FR-CAT-020…022, FR-REQ-013, 014, FR-RES-013). Trading (FR-B2B, FR-ADM-041, 043) is built last and stays switched off (D-11). Reliability tiers (FR-PHA-042) come with trading, which needs them. Telegram, barcode search and device limits stay "later" | Both authors agreed on 2026-12-26, as A. E. Tariq reports. The limits existed so that two people could finish a small pilot in time; the authors chose them and can change them. The launch gates stay: they decide when real people use the system, not what is built |
| CR-36 | SRS FR-REQ-002, 004, 017 (new), FR-RSP-014 (new), INV-09, INV-25, DR-04, DR-13, NFR-SAF-03, UC-10, H-11 (new), §9.2, §9.4, `P-68`…`P-70` (new), and FR-REQ-003, 010, 015, FR-ABU-003, 004, FR-CAT-021, FR-RES-003, FR-RSP-002, BR-01, INV-03 adjusted; SAD §10.3, §10.8, §13.8, §14.1 | A patient can ask for a medicine that is not in the list by typing its name. It can be reserved only after the pharmacist has chosen a listed product for it and the patient has accepted that (ADR-0026) | The national list has almost no brand names, so a real search often ends with nothing. A. E. Tariq decided it on 2026-12-26. L. B. Taha agrees, as A. E. Tariq reported on 2026-12-27 |
| CR-37 | SRS FR-NOT-014, FR-PHA-032, §9.2; SAD §7.1, §11.4 | A device that gets alerts belongs to the account of the person. It gets the alerts of every pharmacy at which they work | A browser has one push subscription for each address. With one for each membership, a second pharmacy would take it away from the first, and a person would set up the same phone twice. Agreed by both authors on 2027-01-01, as A. E. Tariq reports |
| CR-38 | SRS FR-RSP-015 (new), `P-71` (new), §5.13, Appendix F (F.2) | Staff can search the closed requests of their pharmacy for 30 days, by medicine or reference | A patient who comes back names a medicine or a reference, and the board then showed only the 50 newest closed requests. 30 days are as long as typed names are kept. Agreed by both authors on 2027-01-01, as A. E. Tariq reports |
| CR-39 | SRS FR-PHA-041, Appendix F | Pharmacies do not see their own numbers while the study runs | SQ2 measures how fast pharmacies answer and how well they keep reservations. Seeing the numbers may change both. Agreed by both authors on 2027-01-01, as A. E. Tariq reports |
| CR-40 | SRS FR-ADM-044 | While all packs of a medicine are recalled, none is handed over. The other medicines of the reservation are | Before, staff could hand it over after confirming that they had checked the packs, although no pack was safe to give (H-05). Refusing the whole reservation would also take the other medicines from a patient who stands at the counter. Agreed by both authors on 2027-01-02, as A. E. Tariq reports |

### 21.7 Review record

| Check | Result |
|---|---|
| Every ASR in §2.4 has at least one scenario and an approach | Yes — §15.2 |
| Every invariant has a named mechanism | Yes — §10.3 (31/31) |
| Every external interface in SRS §10.2 has a design | Yes — §11, §18.2 (IF-SW-01…07) |
| Every constraint C-01…C-08 respected | Yes — §2.5 |
| Security covers ASVS 5.0 chapters V1–V17 | Yes — §13.12 (V9, V10, V17 not applicable or limited; one documented deviation for patient sign-in) |
| Privacy threats analysed (LINDDUN) and visibility documented | Yes — §14 |
| Decisions recorded as ADRs | Yes — §22 (28 ADRs) |
| IDs resolve against the SRS | Checked by script for this version |
| Database rules tried on a real PostgreSQL instance | **No.** The DDL and lock order were reviewed by reading only; they are proven in Phases 1–4 |
| Open items needing the supervisor | Approval of CR-01…CR-24 (applied in the SRS); wording of objective O2 for the two-week pilot (CR-26); TBD-01 regulation; TBD-15 research scope; TBD-20 dates; TBD-04/07 hosting and residency; TBD-13 operator-side leakage; TBD-14 telemetry backend; independent ATAM review |

---

## 22. Architecture decision log

Full records are in [`adr/`](adr/README.md), in MADR format.

| ADR | Title | Status |
|---|---|---|
| [0001](adr/0001-record-architecture-decisions.md) | Record architecture decisions in MADR format | Accepted |
| [0002](adr/0002-modular-monolith-hexagonal-modules.md) | Modular monolith with hexagonal modules, one image in two roles | Proposed |
| [0003](adr/0003-typescript-node-nestjs.md) | TypeScript on Node.js 26 LTS with NestJS (Fastify adapter) | Proposed |
| [0004](adr/0004-postgresql-postgis-single-system-of-record.md) | PostgreSQL 18 + PostGIS 3.6 as the single system of record | Proposed |
| [0005](adr/0005-transactional-job-queue-pg-boss.md) | Transactional job enqueue with pg-boss instead of a broker | Proposed |
| [0006](adr/0006-deadline-driven-timers.md) | Deadline-driven timers: stored deadline, delayed job, sweeper, guarded transitions | Proposed |
| [0007](adr/0007-enforce-invariants-in-database.md) | Enforce invariants in the database | Proposed |
| [0008](adr/0008-drizzle-orm-sql-migrations.md) | Drizzle ORM with reviewed SQL migrations (expand/contract) | Proposed |
| [0009](adr/0009-opaque-sessions-per-audience-origins.md) | Opaque server-side sessions in host-only cookies, one origin per audience | Proposed |
| [0010](adr/0010-client-side-h3-location-snapping.md) | Client-side H3 location snapping | Proposed |
| [0011](adr/0011-telegram-paced-priority-dispatcher.md) | Telegram behind a channel port with a paced, prioritised, leader-elected dispatcher | Proposed |
| [0012](adr/0012-sse-with-listen-notify.md) | Server-Sent Events fed by PostgreSQL LISTEN/NOTIFY | Proposed |
| [0013](adr/0013-react-vite-pwa-mantine.md) | React 19 + Vite PWA with Mantine for RTL | Proposed |
| [0014](adr/0014-rest-openapi-zod-contracts.md) | REST + OpenAPI 3.1 generated from shared zod contracts; RFC 9457 errors | Proposed |
| [0015](adr/0015-field-encryption-blind-index.md) | Field-level envelope encryption with a blind index for phone numbers | Proposed |
| [0016](adr/0016-hash-chained-audit-async-sealing.md) | Trigger-written audit with asynchronous hash-chain sealing and external anchors | Proposed |
| [0017](adr/0017-research-store-shared-abuse-policy.md) | Separate research store and a shared abuse-policy package for the simulator | Proposed |
| [0018](adr/0018-edge-hosting-self-hosted-tiles.md) | Cloudflare edge with tunnel, self-hosted map tiles, and hosting criteria | Proposed |
| [0019](adr/0019-observability-opentelemetry-privacy-bounded.md) | Privacy-bounded observability: OpenTelemetry through a Collector, Sentry for errors only | Proposed |
| [0020](adr/0020-staff-web-push-primary-channel.md) | Staff web app with Web Push as the primary alert channel; Telegram optional | Proposed |
| [0021](adr/0021-sign-in-codes-passkeys-recovery.md) | Sign-in codes by WhatsApp or SMS, passkeys, and account recovery | Proposed |
| [0022](adr/0022-toolchain-oxlint-dependabot.md) | oxlint, oxfmt, Dependabot and CI-side commit checks | Proposed |
| [0023](adr/0023-prototype-folder-embedded-postgresql.md) | Prototype in its own folder, with embedded PostgreSQL | Proposed |
| [0024](adr/0024-official-medicine-list.md) | The national master list as the source of the catalogue | Proposed |
| [0025](adr/0025-nestjs-authentication-and-roles.md) | Sign-in and roles with the official NestJS packages | Proposed |
| [0026](adr/0026-asking-for-an-unlisted-medicine.md) | Asking for a medicine that is not in the list | Proposed |
| [0027](adr/0027-names-people-know.md) | Brands and Arabic and Kurdish names from public registers | Proposed |
| [0028](adr/0028-one-set-of-rules-for-ai-tools.md) | One set of rules for every AI tool, loaded and checked | Proposed |

ADR-0001 is accepted; the others are *Proposed* until the supervisor review in §21.1, after which each becomes *Accepted* (or is revised) by PR.

---

## Appendix A. Glossary of architecture terms

| Term | Meaning |
|---|---|
| ADR | Architecture Decision Record: a short document recording one decision, its context, the options considered and the consequences |
| ASR | Architecturally significant requirement: a requirement that shapes the structure |
| ATAM | Architecture Tradeoff Analysis Method (SEI): evaluates an architecture against quality scenarios, producing risks, sensitivity points and trade-offs |
| Blind index | A keyed hash (HMAC) of a value stored next to its ciphertext so that equality lookups work without decrypting |
| Bounded context | A part of the domain with its own model and language; here, one module with one schema |
| C4 model | Context, Container, Component, Code: a hierarchy of architecture diagrams |
| Envelope encryption | Data encrypted with a data key, which is itself encrypted ("wrapped") by a key-encryption key held elsewhere |
| Expand/contract | A migration technique that changes schemas in backward-compatible steps so old and new code can run together |
| Fitness function | An automated check that an architectural property still holds |
| Guarded transition | A state change written as a conditional update that succeeds only if the expected state and deadline still hold |
| H3 | A hierarchical hexagonal grid system for the Earth, with 16 resolutions |
| Hexagonal architecture | Ports and adapters: domain and application code depend on interfaces (ports); technologies plug in as adapters |
| Idempotency key | A client-chosen unique key that lets the server recognise and safely ignore a repeated request |
| LINDDUN | Privacy threat modelling framework: Linking, Identifying, Non-repudiation, Detecting, Data disclosure, Unawareness, Non-compliance |
| Modular monolith | One deployable unit internally divided into modules with enforced boundaries |
| Outbox (transactional) | Writing a message to be sent in the same transaction as the state change, so they commit together |
| PITR | Point-in-time recovery: restoring a database to any moment using a base backup plus write-ahead logs |
| RPO / RTO | Recovery point objective (maximum data loss) / recovery time objective (maximum downtime) |
| SSE | Server-Sent Events: a one-way HTTP stream from server to browser |
| STRIDE | Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege |
| Sybil attack | One adversary controlling many identities to evade per-identity limits |
| WAL | Write-ahead log: PostgreSQL's change log, used for recovery and replication |

## Appendix B. References

1. `SRS-DAWA` v0.7.15, *Software Requirements Specification — Dawa*, [`SRS.md`](SRS.md), 2026.
2. ISO/IEC/IEEE 42010:2022, *Software, systems and enterprise — Architecture description*.
3. G. Starke, P. Hruschka, *arc42 template*, https://arc42.org.
4. S. Brown, *The C4 model for visualising software architecture*, https://c4model.com.
5. L. Bass, P. Clements, R. Kazman, *Software Architecture in Practice*, 4th ed., Addison-Wesley, 2021 (quality attribute scenarios, tactics, ATAM).
6. H. Cervantes, R. Kazman, *Designing Software Architectures: A Practical Approach* (ADD 3.0), Addison-Wesley, 2016.
7. MADR — Markdown Architectural Decision Records, https://adr.github.io/madr/.
8. OWASP, *Application Security Verification Standard 5.0.0*, May 2025, https://github.com/OWASP/ASVS.
9. OWASP Cheat Sheet Series (Password Storage, Session Management, CSRF Prevention, File Upload), https://cheatsheetseries.owasp.org.
10. LINDDUN privacy threat modeling, https://linddun.org.
11. J.-H. Hoepman, "Privacy Design Strategies," in *ICT Systems Security and Privacy Protection (IFIP SEC 2014)*, Springer, 2014.
12. A. Shostack, *Threat Modeling: Designing for Security*, Wiley, 2014 (STRIDE).
13. RFC 9457, *Problem Details for HTTP APIs*, 2023.
14. RFC 8291, *Message Encryption for Web Push*, 2017; RFC 8292, *VAPID*, 2017.
15. RFC 6238, *TOTP: Time-Based One-Time Password Algorithm*, 2011.
16. Telegram, *Bots FAQ* (rate limits, paid broadcasts), https://core.telegram.org/bots/faq; *Bot API*, https://core.telegram.org/bots/api.
17. pg-boss documentation (jobs, ORM transaction adapters), https://timgit.github.io/pg-boss/.
18. PostgreSQL Global Development Group, *PostgreSQL 18 Released*, https://www.postgresql.org/about/news/postgresql-18-released-3142/.
19. PostGIS 3.6.0 release notes, https://postgis.net/2025/09/PostGIS-3.6.0/.
20. Node.js release schedule, https://nodejs.org/en/about/previous-releases and *Evolving the Node.js Release Schedule*, https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule.
21. Uber H3, *Tables of Cell Statistics Across Resolutions*, https://h3geo.org/docs/core-library/restable/.
22. DatacenterDynamics, "AWS UAE outage after objects struck the data center," March 2026; Cybersecurity News, "AWS Middle East (UAE) Region Hit by Drone Strikes," 2026.
23. Cloudflare, *Cloudflare Tunnel* and *Turnstile* documentation, https://developers.cloudflare.com.
24. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, 2023.
25. W3C, *Trace Context*, W3C Recommendation, https://www.w3.org/TR/trace-context/.
26. OpenTelemetry, *Documentation* (specification, semantic conventions, JavaScript SDK, Collector), https://opentelemetry.io/docs/.
27. Sentry, *JavaScript SDK for Node.js* documentation (OpenTelemetry support), https://docs.sentry.io/platforms/javascript/guides/node/.
