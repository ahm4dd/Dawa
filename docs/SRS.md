# Software Requirements Specification

## Dawa — Privacy-Aware Medicine Discovery and Near-Expiry Redistribution Platform

> **Dawa** (Arabic *دواء*, "medicine") is a working name and may change.

| Field | Value |
|---|---|
| Document ID | `SRS-DAWA` |
| Version | 0.7.15 (draft for supervisor review) |
| Status | Draft |
| Date | 2027-01-02 |
| Authors | Ahmed Emad Tariq · Lawand Bestoon Taha |
| Supervisor | Dr. Bestoon Hussien |
| Standards followed | I. Sommerville, *Software Engineering* (10th ed.), Ch. 4 — SRS structure; ISO/IEC/IEEE 29148:2018 — SRS content and requirement quality; ISO/IEC 25010 — quality model for non-functional requirements |
| Out of scope for this version | Detailed software architecture and design: see the Software Architecture Document `SAD-DAWA` ([SAD.md](SAD.md)) and its ADRs |

### Revision history

| Version | Date | Author(s) | Change |
|---|---|---|---|
| 0.1.0 | 2026-12-03 | A. E. Tariq, L. B. Taha | Initial complete draft |
| 0.2.0 | 2026-12-23 | A. E. Tariq, L. B. Taha | Applied SAD change requests CR-01…CR-11 (pending supervisor approval); pilot city set to Sulaymaniyah; RQ→SQ mapping; fixed the response-visibility contradiction between FR-REQ-043 and FR-REQ-044 and stopped closure messages revealing whether a request was reserved; fixed FR-ABU-020 (no "lapsed-by-patient" state), BR-04, UC-13 and UC-16 inconsistencies; corrected the regulator in §6; added P-59 and TBD-13; repaired document links |
| 0.2.1 | 2026-12-24 | A. E. Tariq, L. B. Taha | Applied SAD CR-12 (ADR-0019, pending supervisor approval): trace ID as correlation ID (NFR-OBS-01); heartbeat and pipeline metrics (NFR-OBS-02, -03); new NFR-OBS-05…09 (tracing across asynchronous boundaries, telemetry content, retention, non-blocking export, first-party client reports); parameter `P-60`; telemetry retention in §9.4; IF-SW-07; TBD-07 and TBD-13 extended to telemetry; new TBD-14 |
| 0.3.0 | 2026-12-25 | A. E. Tariq, L. B. Taha | Design review (change requests CR-13…CR-24 in SAD §21.6, pending supervisor approval). **Channels:** staff web app with its own push alerts is the primary staff channel, Telegram is optional (D-02). **Sign-in:** codes by WhatsApp or SMS, passkeys, second factor for all staff, account recovery, protection against recycled numbers. **Corrections:** failed holds after the request closes (`HOLDING` state), quantity balance on ended listings (INV-12), suspension rules (INV-21), history and pseudonymisation period aligned at 90 days, audit records no longer re-link patients. **Launch:** release stages, adult-only use, hazard analysis (§6.1), operations requirements (§8.1.10), launch gates (§12.5), new TBD-15…20 |
| 0.4.0 | 2026-12-25 | A. E. Tariq, L. B. Taha | Release plan (CR-25…CR-27; the supervisor has left the choice of features to the authors): Appendix F assigns every functional requirement to the prototype, the pilot, the public launch or later. Pilot shortened from four weeks to one soft-start week plus two measured weeks (D-13). Pilot patients and staff join by personal invitation, without phone numbers (D-14, FR-ACC-025). "Must" now means required for the public launch |
| 0.4.1 | 2026-12-26 | A. E. Tariq, L. B. Taha | Development process matched to the repository (CR-28): merge without the second approval in NFR-ORG-03, more commit scopes and checks in CI only in NFR-ORG-04 |
| 0.4.2 | 2026-12-26 | A. E. Tariq, L. B. Taha | Prototype scope as the authors confirmed it (CR-29): closing and cancelling a request (FR-REQ-040) moves to the pilot; reduced forms of the prototype listed in F.3 |
| 0.4.3 | 2026-12-26 | A. E. Tariq | Larger prototype (CR-30): 14 requirements move from the pilot to the prototype (search, close a request, cancel, decline, change an answer, pause, pharmacy details), with their reduced forms in F.3. Both authors agreed on 2026-12-26 |
| 0.4.4 | 2026-12-26 | A. E. Tariq | Notices in the prototype (CR-31): FR-NOT-016 and FR-NOT-020 move from the pilot to the prototype, on open pages only, with their reduced forms in F.3; the patient sees when each step of a request happened. Agreed by both authors |
| 0.5.0 | 2026-12-26 | A. E. Tariq, L. B. Taha | The prototype stage is finished and the full application is built from now on (CR-32). Eight requirements move from the public launch to the pilot: several medicines in one request, partial quantities, alternative brands, asking again and the reminder before a hold ends. The launch gates do not change |
| 0.5.1 | 2026-12-26 | A. E. Tariq, L. B. Taha | The catalogue comes from the national master list of the Kurdistan Medicines Control Agency (CR-33): TBD-09 answered for the source, open for the controlled list; F.3 updated |
| 0.5.2 | 2026-12-26 | A. E. Tariq | Five roles in the pilot instead of three, and screens for the staff of a pharmacy (CR-34): FR-ACC-019, FR-PHA-030 and FR-PHA-032 are built instead of done by script; administrators in the matrix of §5.13. A. E. Tariq decided to merge before both authors had read it. L. B. Taha has not confirmed it yet, and both still have to read the code before anybody real uses it (NFR-ORG-12) |
| 0.5.3 | 2026-12-26 | A. E. Tariq | A. E. Tariq reports that L. B. Taha agrees to the five roles (CR-34). No requirement changes. Both still have to read the code of sign-in and audit before anybody real uses it (NFR-ORG-12) |
| 0.5.4 | 2026-12-27 | A. E. Tariq | Opening hours, holidays and night duty decide who is asked and where a patient can reserve (FR-PHA-015…017, INV-01, INV-28). No requirement changes; F.3 updated |
| 0.6.0 | 2026-12-27 | A. E. Tariq | Two decisions of 2026-12-26. **Scope (CR-35), agreed by both authors as A. E. Tariq reports:** everything for the public launch is built now, with eight small features from "later"; trading between pharmacies is built last and stays switched off (Appendix F). **Typed names (CR-36, ADR-0026), decided by A. E. Tariq, not yet confirmed by L. B. Taha:** a patient can ask for a medicine that is not in the list (FR-REQ-002, 004, 017, FR-RSP-014, INV-09, DR-04, DR-13, NFR-SAF-03, H-11, `P-68`…`P-70`). The launch gates do not change |
| 0.6.1 | 2026-12-27 | A. E. Tariq | Search by brands and by Arabic and Kurdish names (FR-CAT-010, 011, ADR-0027). No requirement changes; F.3 and TBD-09 updated |
| 0.6.2 | 2026-12-27 | A. E. Tariq | Search results in groups, a page for each medicine and a page of sources (FR-CAT-012, ADR-0027). No requirement changes; F.3 updated |
| 0.6.3 | 2026-12-27 | A. E. Tariq | Up to `P-05` medicines in one request, answered and reserved one by one, and a request reference (FR-REQ-001, 003, 011, 040, 041, FR-RSP-003, 022, 026). A. E. Tariq reports that L. B. Taha agrees to CR-36. No requirement changes; F.3 updated |
| 0.6.4 | 2026-12-27 | A. E. Tariq | Typed names are built (FR-REQ-017, FR-RSP-014, FR-RES-003, CR-36). No requirement changes; F.3 updated |
| 0.6.5 | 2026-12-27 | A. E. Tariq | A pharmacy can answer with only some of the packs (`PARTIAL`, FR-RSP-002). No requirement changes; F.3 updated |
| 0.6.6 | 2026-12-27 | A. E. Tariq | A pharmacy can cancel what it has set aside, and record that it was not handed over (FR-RES-020, FR-RES-022, FR-RES-023). No requirement changes; F.3 updated |
| 0.6.7 | 2026-12-28 | A. E. Tariq | Reservations end on time, and the patient is reminded (FR-RES-010, 011, 014, 015, FR-REQ-041, 042, 045). No requirement changes; F.3 updated |
| 0.6.8 | 2026-12-31 | A. E. Tariq | The limits against misuse, and the notices before asking (FR-ABU-001, FR-ABU-003, FR-ABU-020, FR-RES-016, FR-REQ-016, DR-03, DR-12), and the limit of wrong pickup codes (FR-RES-021). No requirement changes; F.3 updated |
| 0.6.9 | 2027-01-01 | A. E. Tariq | The pickup code is also a QR code, which staff scan with the camera of their device (FR-RES-005, FR-RES-011, FR-RES-018, IF-HW-02). No requirement changes; the prototype table of F.3 updated |
| 0.7.0 | 2027-01-01 | A. E. Tariq | Three decisions of 2027-01-01, agreed by both authors as A. E. Tariq reports. **Alert devices (CR-37):** a device that gets alerts belongs to the account of the person, not to one pharmacy (FR-NOT-014, FR-PHA-032, §9.2). **Earlier requests (CR-38):** staff can search them for `P-71` days (FR-RSP-015, new). **Numbers of a pharmacy (CR-39):** pharmacies do not see them while the study runs (FR-PHA-041, Appendix F). L. B. Taha also agreed to typed names (CR-36) after version 0.6.0 was written |
| 0.7.1 | 2027-01-01 | A. E. Tariq | No requirement changed. Appendix F.3 says in which reduced form alerts on a locked phone exist (FR-NOT-001, FR-NOT-011…015, FR-PHA-032) |
| 0.7.2 | 2027-01-01 | A. E. Tariq | No requirement changed. Appendix F.3 says that requests and reservations now alert the devices of the staff, and what an alert does not do yet (FR-NOT-001, 004, 005, 016, FR-PHA-032) |
| 0.7.3 | 2027-01-01 | A. E. Tariq | No requirement changed. The numbers of a pharmacy are built and switched off (FR-PHA-040, FR-PHA-041, CR-39). Appendix F.3 does not say any more that there are none |
| 0.7.4 | 2027-01-01 | A. E. Tariq | No requirement changed. Administrators change limits and times on a page (FR-ADM-020, FR-ADM-022). Appendix F.3 says what is still missing |
| 0.7.5 | 2027-01-01 | A. E. Tariq | No requirement changed. Administrators see the numbers of every pharmacy on a page (FR-PHA-041), and Appendix F.3 says so |
| 0.7.6 | 2027-01-01 | A. E. Tariq | No requirement changed. Administrators look at typed names on a page and can block them (FR-CAT-021), and Appendix F.3 says what is still missing |
| 0.7.7 | 2027-01-01 | A. E. Tariq | No requirement changed. Administrators record recalls on a page (FR-ADM-040, FR-ADM-042), and Appendix F.3 says what a recall of one brand does, because the list names no brands |
| 0.7.8 | 2027-01-02 | A. E. Tariq | **Recalled medicines at the counter (CR-40):** while all packs of a medicine are recalled, none of them is handed over, also not after a confirmation (FR-ADM-044). Agreed by both authors on 2027-01-02, as A. E. Tariq reports. A recall reaches the counter and the patients, and Appendix F.3 says how each of them hears of it |
| 0.7.9 | 2027-01-02 | A. E. Tariq | No requirement changed. A pharmacy has its trade name in three languages, its legal name, the responsible pharmacist with the number in the syndicate, its district and its place (FR-PHA-001, FR-RSP-021). Appendix F.3 says how they get into Dawa, and F.4 that the authors now write them down from the papers |
| 0.7.10 | 2027-01-02 | A. E. Tariq | No requirement changed. Owners change the trade names, the address and the phone number of their pharmacy themselves (FR-PHA-018), so Appendix F.3 does not reduce it any more |
| 0.7.11 | 2027-01-02 | A. E. Tariq | No requirement changed. Owners set the opening hours, holidays and night duty of their pharmacy on a page (FR-PHA-015 and 016). The command stays for administrators |
| 0.7.12 | 2027-01-02 | A. E. Tariq | No requirement changed. Administrators see the queue of new pharmacies and decide about every pharmacy on a page (FR-ADM-001 to 004). Appendix F.3 says what is still a command |
| 0.7.13 | 2027-01-02 | A. E. Tariq | No requirement changed. Administrators register a pharmacy and correct its papers on a page (FR-PHA-001, FR-PHA-008), and Appendix F.3 says so |
| 0.7.14 | 2027-01-02 | A. E. Tariq | No requirement changed. Administrators have an overview of what happens now (FR-ADM-008), and Appendix F.3 says what it does not show yet |
| 0.7.15 | 2027-01-02 | A. E. Tariq | No requirement changed. Open pharmacies get a check alert each day (FR-NOT-015), and Appendix F.3 says what does not follow from its result yet |

### Approval

| Role | Name | Signature / date |
|---|---|---|
| Author | Ahmed Emad Tariq | |
| Author | Lawand Bestoon Taha | |
| Supervisor | Dr. Bestoon Hussien | |

---

## Table of contents

- [1. Introduction](#1-introduction)
- [2. Overall description](#2-overall-description)
- [3. User requirements](#3-user-requirements)
- [4. Use case model](#4-use-case-model)
- [5. Functional system requirements](#5-functional-system-requirements)
- [6. Domain requirements](#6-domain-requirements)
- [7. Business rules, invariants and state models](#7-business-rules-invariants-and-state-models)
- [8. Non-functional requirements](#8-non-functional-requirements)
- [9. Data requirements](#9-data-requirements)
- [10. External interface requirements](#10-external-interface-requirements)
- [11. System evolution](#11-system-evolution)
- [12. Verification and traceability](#12-verification-and-traceability)
- [Appendix A. Glossary](#appendix-a-glossary)
- [Appendix B. Configuration parameters](#appendix-b-configuration-parameters)
- [Appendix C. Notification content rules and templates](#appendix-c-notification-content-rules-and-templates)
- [Appendix D. Open issues and to-be-determined items](#appendix-d-open-issues-and-to-be-determined-items)
- [Appendix E. References](#appendix-e-references)

---

## 1. Introduction

### 1.1 Purpose

This document specifies the requirements for **Dawa**, a software platform that:

1. lets patients find a scarce medicine by sending one request to the nearby pharmacies that are open, without those pharmacies publishing their stock in advance; and
2. lets independent pharmacies list and buy near-expiry stock from each other, with the seller anonymous until both sides agree.

The SRS is the agreed basis for design, implementation, testing and the pilot evaluation in the accompanying research paper. It is written for:

| Reader | Uses this document to |
|---|---|
| Supervisor / examiners | Approve scope and judge completeness |
| Developers (the authors) | Design, implement and estimate |
| Testers | Derive acceptance and system tests (every requirement has a verification method) |
| Research team | Trace system behaviour to research questions RQ1–RQ5 / SQ1–SQ3 (§12.2) |
| Pilot partner pharmacists | Validate that domain rules match practice (§6, §7) |

### 1.2 Scope

**Release stages.** A prototype comes first. Release R1 then goes live in two stages, each with its own gate (§12.5).

| Stage | Purpose | Users | What it contains |
|---|---|---|---|
| **Prototype** | Show the idea and get feedback | None; invented pharmacies and data | One flow: ask, answer, reserve, confirm, pickup code; with search, cancelling and pausing |
| **R1-P, pilot** | Learn whether pharmacists answer, and whether it beats phoning | At least 15 pharmacies in Sulaymaniyah and 20–30 invited adults; one soft-start week, then two measured weeks (D-13) | The same flow with several medicines per request, made safe for real use |
| **R1-L, public launch** | Serve the public without the authors' help | Any adult and any verified pharmacy in Sulaymaniyah | Everything marked Must, including phone sign-in, location search, several medicines per request, alternatives, self-registration and administration screens |
| **Later** | Extend | — | B2B (only after the authority's written confirmation, TBD-01), Telegram, native apps |

All of it except what Appendix F lists as "Later or optional", and native apps, is built before the pilot (CR-35); a stage says what must work, and which gate must be passed, before those users come. Appendix F gives the exact list. The rest of this document describes R1-L unless it says otherwise.

Other cities and countries are later releases (§11).

**In scope (release R1):**

- Patient web app (PWA): sign-in with a one-time code sent to the phone (OTP) or a passkey, medicine requests of 1–5 items, comparing responses, reservations with a pickup code.
- Pharmacy staff interfaces: an installable web app (the *staff dashboard*) with push alerts for quick responses, reservation handling and pickup verification, and an optional Telegram bot.
- Pharmacy onboarding and verification by a platform administrator.
- A curated medicine catalogue, with controlled substances excluded from requests and listings.
- Near-expiry B2B listings and deals between verified pharmacies (feature-flagged and off during the pilot; see A-07 and D-11).
- Abuse controls that limit inventory inference (quotas, cooldowns, a cap on how many responses a patient can see).
- Audit logging, configuration, and pseudonymised export of research data.

**Out of scope (R1):** payments; delivery; uploading or verifying prescriptions; medical advice; integration with pharmacy point-of-sale or stock systems; native mobile apps (R2, see §11); patient-facing ratings of pharmacies; cryptographic private information retrieval.

**Benefits and objectives** (traced to research questions RQ1–RQ5 in [`literature-review.md`](literature-review.md) §7.2, which Chapter 1 consolidates into SQ1–SQ3):

| Objective | Measure | RQ | SQ |
|---|---|---|---|
| Shorten the time to locate a medicine | Median time from submitting a request to the first positive response (BR-06) | RQ1 | SQ1 |
| Keep pharmacists responding | Response rate ≥ 60% of broadcasts during the pilot (target, not a requirement) | RQ2 | SQ2 |
| Make reservations reliable | Share of confirmed reservations collected or cancelled by the patient rather than broken by the pharmacy | RQ3 | SQ2 |
| Limit inventory exposure | Fraction of a pharmacy's stock a probing adversary can infer under the configured limits, beyond a popularity-only guess | RQ4 | SQ3 |
| Reduce expiry waste | Near-expiry units transferred and their value, measured only once the B2B module is enabled (D-11, TBD-15) | RQ5 | SQ2 |

### 1.3 Document conventions

**Keywords.** "shall" means mandatory, "should" means recommended, and "may" means optional (ISO/IEC/IEEE 29148). Each requirement statement contains one "shall".

**Identifiers.** IDs are stable and are never reused after deletion.

| Prefix | Meaning | Example |
|---|---|---|
| `UR-<ACTOR>-nn` | User requirement (natural language, Sommerville §4.3) | `UR-PAT-03` |
| `UC-nn` | Use case | `UC-20` |
| `FR-<MOD>-nnn` | Functional system requirement | `FR-REQ-012` |
| `DR-nn` | Domain requirement | `DR-07` |
| `INV-nn` | Invariant / business rule that must always hold | `INV-04` |
| `NFR-<CAT>-nn` | Non-functional requirement | `NFR-SEC-05` |
| `IF-<TYPE>-nn` | External interface requirement | `IF-SW-02` |
| `P-nn` | Configuration parameter (Appendix B) | `P-04` |
| `D-nn` | Recorded decision | `D-03` |
| `A-nn` / `C-nn` | Assumption / constraint | `A-05` |
| `TBD-nn` | Open issue | `TBD-02` |

**Priority (MoSCoW).** **M** — Must, required for the public launch (R1-L). **S** — Should, high value, R1 if time allows. **C** — Could, desirable, likely R2. The smaller set required for the pilot is listed in Appendix F, not by priority. **W** — Won't (this release), recorded for completeness.

**Verification method.** **T** — test (automated or manual, with an expected result); **D** — demonstration; **I** — inspection of code, configuration or documents; **A** — analysis (calculation, simulation, review of logs).

**Parameters.** Values written as `P-nn` are configurable. Their defaults and ranges are in Appendix B, so requirements stay valid if a default changes.

### 1.4 References

See [Appendix E](#appendix-e-references).

### 1.5 Document overview

§2 describes the product's context, its users and the constraints on it. §3 states user requirements in natural language. §4 gives the use case model from which the UML use case diagrams will be drawn. §5 specifies functional system requirements. §6 specifies requirements from the pharmacy domain. §7 lists invariants and the state models of the core entities. §8 gives non-functional requirements. §9 and §10 cover data and external interfaces. §11 covers foreseeable change. §12 covers verification and traceability.

---

## 2. Overall description

### 2.1 Product perspective

Dawa is a new, self-contained system. It does not replace an existing one; it replaces an informal practice in which patients phone or visit pharmacies one by one. The context diagram below shows only the system boundary, not internal architecture.

```mermaid
flowchart LR
    PAT([Patient]) -- requests, reservations --> SYS[[Dawa platform]]
    SYS -- responses, pickup codes --> PAT
    STAFF([Pharmacy staff]) -- responses, confirmations, listings --> SYS
    SYS -- broadcasts, reservation alerts --> STAFF
    ADM([Platform administrator]) -- verification, catalogue, config --> SYS
    RES([Researcher]) -- export requests --> SYS
    SYS -- pseudonymised datasets --> RES
    SYS -. "Bot API / webhooks (optional)" .-> TG[(Telegram)]
    SYS -- sign-in codes --> SMS[(Code gateway: WhatsApp, SMS)]
    SYS -- map tiles (self-hosted OSM data) --> MAP[(Map tile service)]
    SYS -- push messages --> WP[(Web Push services)]
    WP --> STAFF
    WP --> PAT
    TG <-.-> STAFF
```

### 2.2 Product functions (summary)

| # | Function | Main actors |
|---|---|---|
| F1 | Account and identity management (OTP for patients, credentials for staff) | Patient, Staff, Admin |
| F2 | Pharmacy onboarding, verification, profile, opening hours and duty status | Owner, Admin |
| F3 | Medicine catalogue search and maintenance | All / Admin |
| F4 | Medicine request creation and **reverse broadcast** to eligible pharmacies | Patient, System |
| F5 | Pharmacy responses (available, partial, alternative, unavailable) via the staff web app or, optionally, Telegram | Staff |
| F6 | Comparing responses, reserving, holding stock and verifying pickup | Patient, Staff |
| F7 | Near-expiry listings, offers, deals and handover confirmation (B2B) | Staff |
| F8 | Abuse and leakage controls, reporting and sanctions | System, Admin |
| F9 | Notifications across channels with delivery tracking | System |
| F10 | Administration, configuration, recalls, audit | Admin |
| F11 | Research support: consent, metrics, pseudonymised export, leakage evaluation | Researcher |

### 2.3 User classes and characteristics

| User class | Description | Frequency | Technical skill | Key needs | Importance |
|---|---|---|---|---|---|
| **Patient** (or caregiver) | Adult member of the public (D-10) looking for a medicine for themselves or a dependant. May be elderly, stressed or searching at night. | Occasional; bursts during shortages | Low–medium; smartphone user | Speed, simple language (Arabic, Kurdish, English), privacy, certainty that the item is held | Primary |
| **Pharmacist** (staff) | Licensed pharmacist working at the counter. Interrupted constantly; answers while serving customers. | Many times a day | Medium; smartphone and messaging-app user (devices and apps to be confirmed by the formative survey, D-02) | One-tap responses, no typing, few notifications, nothing to keep in sync | Primary |
| **Pharmacy assistant** (staff) | Non-pharmacist counter staff. In R1 may respond to requests and verify pickups but not sell to other pharmacies or manage staff. | Many times a day | Low–medium | As pharmacist | Secondary |
| **Pharmacy owner / manager** | Licence holder. Manages the profile, staff and B2B trading. | Daily–weekly | Medium | Control over who acts for the pharmacy; stock confidentiality; recovering value from expiring stock | Primary |
| **Platform administrator** | Member of the project team who operates the service. | Daily | High | Verification queue, catalogue tools, abuse visibility, safe configuration | Secondary |
| **Researcher** | Project team member who analyses pilot data. | Weekly | High | Pseudonymised, consented, reproducible datasets | Secondary |

### 2.4 Operating environment

| ID | Environment requirement |
|---|---|
| OE-01 | Patient and staff web clients run in the two latest major versions of Chrome, Safari, Firefox and Edge, and in Chrome on Android 9+ and Safari on iOS 15+. Web Push on iOS requires iOS 16.4+ and the PWA installed to the Home Screen; otherwise users receive in-app and live-screen updates only (FR-NOT-014, FR-NOT-020). |
| OE-02 | Clients must work on 3G-class mobile connections and survive intermittent connectivity (see NFR-PERF, NFR-REL). |
| OE-03 | If the Telegram channel is enabled, the bot works with the official Telegram clients on any platform. |
| OE-04 | Server components are deployed as containers on a cloud or VPS provider. The region is chosen against the criteria in SAD §12.4: physical and geopolitical resilience, data residency (TBD-07), managed PostgreSQL with PostGIS and point-in-time recovery, and latency to Iraq (TBD-04). |
| OE-05 | The system's reference time zone for display is `Asia/Baghdad` (UTC+3, no daylight saving). All stored timestamps are UTC. |

### 2.5 Design and implementation constraints

| ID | Constraint | Source |
|---|---|---|
| C-01 | The back end shall be implemented in TypeScript on Node.js (NestJS is the candidate framework). The web front end shall use a mainstream framework (React or Angular; decided in the design document). | Team skills, D-01 |
| C-02 | Data shall be stored in a relational database with geospatial support (PostgreSQL + PostGIS is the candidate). | Geo queries, transactional invariants (§7) |
| C-03 | The only third-party messaging channel for staff in R1 is the Telegram Bot API, and it is optional. Its message-size, rate and formatting limits apply. | D-02 |
| C-04 | The system shall not process payments or hold funds. | Scope, regulation |
| C-05 | The UI shall support right-to-left (RTL) scripts. | Arabic, Kurdish (Sorani) |
| C-06 | The project is developed by a team of two within an academic year. Scope is prioritised with MoSCoW. | Resources |
| C-07 | Source code and documents are maintained in Git on GitHub following the process in §8.3. | Organisational |
| C-08 | Personal data handling must be acceptable to the research ethics committee approving the pilot. | Ethics (NFR-ETH) |

### 2.6 Assumptions and dependencies

These carry over from the literature review (§7.3 there) and restrict the validity of results.

| ID | Assumption / dependency | If false |
|---|---|---|
| A-01 | On-duty staff see alerts and respond accurately with one tap. | Lower fill rate; mitigated by digests and reminders (FR-NOT) |
| A-02 | A pharmacy that confirms a reservation physically sets the item aside. | Broken reservations; measured (FR-RES-020) |
| A-03 | Mobile internet works at participating pharmacies, and staff devices can receive Web Push. **Telegram availability is not assumed:** federal Iraq blocked it in November 2026 and extended the block in December, and the Kurdistan Region has passed the order to internet providers. | An open dashboard still receives requests live (FR-NOT-010). A pharmacy whose alerts do not arrive stops receiving broadcasts and its owner is told (FR-NOT-015, FR-PHA-038) |
| A-04 | Enough participating pharmacies lie within the broadcast radius in the pilot area. In dense central districts the cap `P-24`, not the radius, limits reach. | Radius expansion (FR-REQ-030); results do not generalise to sparse areas |
| A-05 | Pilot participants do not deliberately probe competitors. Leakage under probing is evaluated offline. | Controls in FR-ABU apply; real leakage may be higher |
| A-06 | The platform operator and the messaging providers (Telegram, WhatsApp) are honest-but-curious. Third-party channels carry no patient-identifying data beyond the phone number needed to deliver a sign-in code (INV-20). | Privacy reduces to policy |
| A-07 | (a) Answering availability queries through the platform is permitted in the pilot jurisdiction. (b) Transferring near-expiry stock between licensed pharmacies is permitted there. | (a) No pilot: this is a condition of the pilot gate (§12.5). (b) B2B module stays off (FR-ADM-030) |
| A-08 | A provider can deliver one-time codes to Iraqi mobile numbers (+964) by WhatsApp, SMS or both. | Patients cannot sign in after the public launch; the pilot does not depend on it (D-14). Two channels and passkeys reduce the risk (FR-ACC-002, FR-ACC-016, TBD-05) |
| A-09 | A usable medicine master list (brands, generics, strengths) can be assembled for the pilot area. | Manual catalogue curation effort grows |

### 2.7 Recorded decisions

These decisions resolve choices the stakeholders had left open. They can be changed through the change process in §8.3.

| ID | Decision | Rationale | Alternatives considered |
|---|---|---|---|
| D-01 | R1 clients are web-based. The patient app is a PWA; staff use an installable web app (the staff dashboard). Native apps are deferred to R2. | One code base, no app-store delay, installable PWA | React Native / Flutter now |
| D-02 | **The staff web app with Web Push is the primary channel for pharmacist alerts.** Telegram is an optional extra behind a feature flag. Channels are behind an abstraction so others can be added. *(Changed in v0.3.0; Telegram was primary before.)* | Telegram is blocked in federal Iraq and may be blocked in the Kurdistan Region (A-03). A first-party channel cannot be switched off by a third party, has no per-message cost and shows pharmacists' data to no messaging company | Telegram first (blocked); WhatsApp Business API for alerts (cost per message, template approval); SMS (cost, no buttons) |
| D-03 | Telegram broadcast messages contain the product, quantity and distance band but **no patient data**. A pharmacy may switch to *minimal mode* (opaque reference plus link only). | Balances one-tap usability against exposure to Telegram (review §4.4). The patient is not identifiable from the message. | Opaque-only for everyone (hurts A-01) |
| D-04 | Discovery is the primary function. B2B redistribution is a secondary module behind a feature flag. | Scope risk; regulatory uncertainty (A-07); see D-11 | Equal priority |
| D-05 | Patients authenticate with a one-time code sent to their phone number by WhatsApp or SMS, and may add a passkey. No passwords for patients. Staff use a password plus a second factor, or a passkey. | Low friction; a phone number is a scarce resource for abuse control; a passkey gives patients a stronger option than codes (ASVS v5.0.0-6.6.1) | Email, social login; SMS only |
| D-06 | Patient location is converted to an H3 cell (resolution `P-21`) on the patient's device; the server never receives coordinates. Pharmacies see only a distance band. | Privacy by design (location privacy, cf. CANOE in the review) | Exact coordinates |
| D-07 | Showing a price in a response is optional per response and off by default. | Price is commercially sensitive | Mandatory price |
| D-08 | An "alternative" may only be a **therapeutic equivalent**: same active ingredient(s), strength, dosage form and route (DR-06). | Patient safety; no clinical judgement by the system | Free-text alternatives |
| D-09 | A reservation becomes binding only when pharmacy staff confirm they have set the item aside. The hold timer starts at confirmation. | Makes A-02 observable and gives the patient the full hold time | Auto-confirm |
| D-10 | Users must be 18 or over. An adult may request a medicine for a child or another person, and the system collects nothing about that person. | Avoids collecting children's data and obtaining consent from minors, while parents and carers can still use the service | Adults for themselves only; no age rule |
| D-11 | The B2B module stays off during the pilot. It is enabled only with written confirmation from the competent authority. | Legality is unconfirmed (A-07b); the pilot does not have to wait for the answer | B2B in the pilot; removing it from R1 |
| D-12 | Patients see 90 days of history, the same period after which requests are unlinked from them (`P-18a`, `P-19`). | The least health data held; one simple rule to explain | 365 days for both; opt-in to 365 days |
| D-13 | The pilot has one soft-start week with 3–5 pharmacies, whose data are not analysed, and then two measured weeks with all pharmacies. If the pharmacies and the ethics approval allow it, the service may stay on for up to two more weeks, reported separately. | The result depends on the number of paired tasks and pharmacies, not on the number of weeks: with 15 pharmacies, two weeks measure the response rate almost as precisely as four (about ±12 percentage points in both cases, under the planning assumptions in `analysis/pilot_duration.py`). What is lost is evidence on whether pharmacists tire of it: under the same assumptions, a decline from 60% to about 49% in two weeks would be detected with 70% power, against 98% if it went on for four | Four weeks (previous plan); one week |
| D-14 | In the pilot, patients and staff join by a personal invitation given by the authors. No patient phone number is collected. Each person gets one invitation, which takes over the role of the phone number in limiting accounts. Decided by the authors on 2026-12-25 (CR-27). | Removes the code provider, its cost and its registration from the pilot, and collects less personal data. Cost: the pilot does not test phone sign-in, so this is tested separately before the public launch (G2-10) | Phone codes in the pilot |

---

## 3. User requirements

User requirements are written in natural language for non-technical readers (Sommerville §4.3). Each one is refined into system requirements in §5. The "Refined by" column gives the trace.

### 3.1 Patient

| ID | User requirement | Refined by |
|---|---|---|
| UR-PAT-01 | I can sign in with just my mobile number and a code sent by WhatsApp or SMS, without creating a password, and I can add a passkey (fingerprint or face) for stronger protection. | FR-ACC-001…009, FR-ACC-015…017 |
| UR-PAT-02 | I can search for a medicine by brand or generic name, in Arabic, Kurdish or English, even if I misspell it slightly. | FR-CAT-010…014 |
| UR-PAT-03 | I can ask nearby pharmacies at once whether they have up to five medicines from my prescription, choosing the quantity of each. | FR-REQ-001…015 |
| UR-PAT-04 | I can choose the area to search from (my current position or a point on the map), without the pharmacies learning my exact location. | FR-REQ-005…008, INV-03 |
| UR-PAT-05 | I can see, as they arrive, which pharmacies have my medicines, how far away they are, whether they are open, and any equivalent alternative they offer. | FR-RSP-020…026 |
| UR-PAT-06 | If no pharmacy answers quickly, I can widen the search area without retyping my request. | FR-REQ-030…033 |
| UR-PAT-07 | I can reserve the medicines at one pharmacy and get a pickup code, and I am told when the pharmacy confirms it has set them aside. If the pharmacy lets me down, I can reserve at another without starting again. | FR-RES-001…012, FR-REQ-045 |
| UR-PAT-08 | I can see how long my reservation will be held and get a reminder before it expires. | FR-RES-013…016, FR-NOT-020 |
| UR-PAT-09 | I can cancel a reservation or a request at any time before pickup. | FR-RES-017, FR-REQ-040 |
| UR-PAT-10 | I am warned clearly when a medicine needs a prescription at pickup, and told that the service is not for emergencies. | FR-REQ-016, DR-03, DR-12 |
| UR-PAT-11 | I can report a pharmacy that said it had a medicine but did not. | FR-ABU-030 |
| UR-PAT-12 | I can use the service in Arabic, Kurdish (Sorani) or English. | NFR-LOC-01…05 |
| UR-PAT-13 | I can see my past requests and reservations, and delete my account and data. | FR-ACC-020…024 |
| UR-PAT-14 | I can choose whether to take part in the research study, and decline without losing access to the service. | FR-RSH-001…004 |

### 3.2 Pharmacy staff (pharmacist and assistant)

| ID | User requirement | Refined by |
|---|---|---|
| UR-STF-01 | I receive new medicine requests as alerts on my phone or the pharmacy computer and can answer "available", "partly available", "alternative" or "not available" in at most two taps. | FR-NOT-001, FR-NOT-010, FR-NOT-014…016, FR-RSP-001…010 |
| UR-STF-02 | If my pharmacy uses Telegram and it is available, I can also receive and answer requests there. | FR-NOT-002…008, FR-PHA-034…037 |
| UR-STF-03 | I can correct a wrong answer as long as the patient has not reserved yet. | FR-RSP-011…013 |
| UR-STF-04 | I am told immediately when a patient reserves at my pharmacy, I can see how many of that medicine I have already promised, and I can confirm that I have set the items aside. | FR-RES-005…009, FR-RES-024 |
| UR-STF-05 | When the patient arrives, I can check their pickup code and mark the reservation collected, including a smaller quantity if they buy less. | FR-RES-018…021 |
| UR-STF-06 | I can pause incoming requests when the pharmacy is too busy, and resume later. | FR-PHA-020…023 |
| UR-STF-07 | I do not want to be flooded: requests should be limited and grouped when there are many. | FR-NOT-030…033 |
| UR-STF-08 | I never see who the patient is, only what they need and roughly how far away they are. | INV-03, FR-RSP-004 |
| UR-STF-09 | I can report a request that looks suspicious (for example a competitor probing or drug-seeking). | FR-ABU-031 |
| UR-STF-10 | If I lose my phone, I can get back into my account without weakening its security. | FR-ACC-018, FR-ACC-019 |

### 3.3 Pharmacy owner / manager

| ID | User requirement | Refined by |
|---|---|---|
| UR-OWN-01 | I can register my pharmacy with its licence details and location, and start receiving requests once the platform has verified it. | FR-PHA-001…010 |
| UR-OWN-02 | I can set my opening hours, mark night-duty days and holidays, and update the pharmacy's public contact details. | FR-PHA-015…019 |
| UR-OWN-03 | I can invite staff, give them roles, manage the devices that receive alerts (and Telegram, if used), and remove them. | FR-PHA-030…038 |
| UR-OWN-04 | I can list near-expiry stock for other pharmacies to buy without revealing my pharmacy's identity until I accept a buyer. | FR-B2B-001…012 |
| UR-OWN-05 | I can browse other pharmacies' near-expiry listings, request to buy, and complete the handover. | FR-B2B-020…034 |
| UR-OWN-06 | I can ask other pharmacies whether they can supply an item I am missing. | FR-B2B-040…044 |
| UR-OWN-07 | I can see my own performance: response rate, response time, reservations kept, items redistributed. | FR-PHA-040…042 |
| UR-OWN-08 | My stock information is not exposed to competitors or published anywhere. | INV-11, FR-ABU-001…012, NFR-PRIV |
| UR-OWN-09 | I can suggest a missing product for the catalogue. | FR-CAT-020…022 |

### 3.4 Platform administrator

| ID | User requirement | Refined by |
|---|---|---|
| UR-ADM-01 | I can review pharmacy registrations with their documents and approve, reject or suspend them with a reason. | FR-ADM-001…008 |
| UR-ADM-02 | I can maintain the medicine catalogue, including bulk import, and mark items as prescription-only, controlled or cold-chain. | FR-CAT-001…009, FR-CAT-020…022 |
| UR-ADM-03 | I can change operating parameters (radius, timeouts, quotas) safely, within allowed ranges, with every change recorded. | FR-ADM-020…025 |
| UR-ADM-04 | I can see abuse reports and automatic flags and restrict or suspend accounts. | FR-ABU-030…040 |
| UR-ADM-05 | I can record a product or batch recall so that affected listings are withdrawn and the item cannot be requested. | FR-ADM-040…043 |
| UR-ADM-06 | I can search an audit trail of who did what and when. | FR-AUD-001…006 |
| UR-ADM-07 | I can switch the B2B module on or off. | FR-ADM-030 |

### 3.5 Researcher

| ID | User requirement | Refined by |
|---|---|---|
| UR-RSH-01 | I can export pseudonymised event data from consenting participants to measure latency, response rates, reservation outcomes and redistribution. | FR-RSH-010…015 |
| UR-RSH-02 | I can run a leakage evaluation that estimates how much stock a probing adversary could infer under current settings. | FR-RSH-020…023 |
| UR-RSH-03 | I can see live aggregate pilot metrics without seeing personal data. | FR-RSH-030 |

---

## 4. Use case model

This section is the input for the UML use case diagrams. Drawing conventions: primary actors on the left, secondary (supporting) actors on the right, one system boundary per subsystem (S1–S6).

### 4.1 Actors

| Actor | Type | Description | Generalisation |
|---|---|---|---|
| Patient | Primary, human | Searches, reserves, collects | — |
| Pharmacy Staff | Primary, human (abstract) | Any person acting for a verified pharmacy | Parent of Assistant, Pharmacist |
| Assistant | Primary, human | Counter staff without B2B or management rights | Pharmacy Staff |
| Pharmacist | Primary, human | Licensed pharmacist; may trade B2B | Pharmacy Staff |
| Owner | Primary, human | Licence holder / manager | Pharmacist |
| Administrator | Primary, human | Platform operator | — |
| Researcher | Primary, human | Pilot analyst | — |
| Scheduler (time) | Primary, system | Triggers time-based transitions (expiry, reminders) | — |
| Telegram | Secondary, external system, **optional** (D-02) | Delivers bot messages and button callbacks while the Telegram channel is enabled | — |
| Code Gateway | Secondary, external system | Delivers one-time codes by WhatsApp or SMS | — |
| Map Provider | Secondary, system | Map tiles from self-hosted OpenStreetMap data (no third-party geocoding, NFR-PRIV-07) | — |
| Web Push Service | Secondary, external system | Delivers push alerts to patients and pharmacy staff | — |

Generalisation chain for staff: **Owner → Pharmacist → Assistant → Pharmacy Staff**. Each child inherits every use case of its parent. Pharmacist adds the B2B use cases; Owner adds the management use cases.

### 4.2 Use case catalogue

In the tables below, *Telegram* as a secondary actor applies only while that channel is enabled; staff are always alerted through the staff dashboard and Web Push (D-02).

`«include»` means always performed as part of the base use case. `«extend»` means optionally inserted at an extension point.

#### S1 — Identity and accounts

| ID | Use case | Primary actor | Secondary | Relationships | Priority |
|---|---|---|---|---|---|
| UC-01 | Sign in with a one-time code or passkey | Patient | Code Gateway | — | M |
| UC-02 | Manage profile and preferences | Patient | — | — | M |
| UC-03 | Give or withdraw study consent | Patient | — | «extend» UC-01 (ext. point: *first sign-in*) | M |
| UC-04 | Export or delete my data | Patient | — | — | M |
| UC-05 | Sign in as staff | Pharmacy Staff | — | — | M |

#### S2 — Medicine discovery (reverse broadcast)

| ID | Use case | Primary actor | Secondary | Relationships | Priority |
|---|---|---|---|---|---|
| UC-10 | Create medicine request | Patient | Telegram, Web Push | «include» UC-11, «include» UC-12 | M |
| UC-11 | Search medicine catalogue | Patient / Staff | — | — | M |
| UC-12 | Set search location | Patient | Map Provider | — | M |
| UC-13 | View and compare responses | Patient | Map Provider | — | M |
| UC-14 | Expand search radius | Patient | Telegram | «extend» UC-13 (ext. point: *no or insufficient responses*) | M |
| UC-15 | Close or cancel request | Patient | — | — | M |
| UC-16 | Respond to request | Pharmacy Staff | Telegram | «include» UC-11 (only when proposing an alternative) | M |
| UC-17 | Amend response | Pharmacy Staff | Telegram | «extend» UC-16 (ext. point: *before reservation*) | S |
| UC-18 | Report a request or pharmacy | Patient / Pharmacy Staff | — | — | S |

#### S3 — Reservation and pickup

| ID | Use case | Primary actor | Secondary | Relationships | Priority |
|---|---|---|---|---|---|
| UC-20 | Reserve medicines | Patient | Telegram | «extend» UC-13 (ext. point: *pharmacy selected*) | M |
| UC-21 | Confirm reservation (set aside) | Pharmacy Staff | Telegram | — | M |
| UC-22 | Present pickup code | Patient | — | — | M |
| UC-23 | Verify pickup and mark collected | Pharmacy Staff | — | — | M |
| UC-24 | Cancel reservation (patient) | Patient | Telegram | — | M |
| UC-25 | Cancel reservation (pharmacy) | Pharmacy Staff | Web Push | — | M |
| UC-26 | Expire requests, reservations, listings, offers | Scheduler | Telegram, Web Push | — | M |
| UC-27 | Send reminders | Scheduler | Telegram, Web Push | — | S |

#### S4 — Pharmacy management

| ID | Use case | Primary actor | Secondary | Relationships | Priority |
|---|---|---|---|---|---|
| UC-30 | Register pharmacy | Owner | Map Provider | — | M |
| UC-31 | Manage pharmacy profile, hours and duty | Owner | — | — | M |
| UC-32 | Manage staff and roles | Owner | — | — | M |
| UC-33 | Link Telegram account or group | Pharmacy Staff | Telegram | — | S |
| UC-34 | Pause / resume requests | Pharmacy Staff | — | — | M |
| UC-35 | View performance metrics | Owner | — | — | S |
| UC-36 | Suggest catalogue product | Pharmacy Staff | — | — | C |

#### S5 — Near-expiry redistribution (B2B, feature-flagged)

| ID | Use case | Primary actor | Secondary | Relationships | Priority |
|---|---|---|---|---|---|
| UC-40 | Create near-expiry listing | Pharmacist | — | «include» UC-11 | S |
| UC-41 | Browse and search listings | Pharmacist | — | — | S |
| UC-42 | Make offer on listing | Pharmacist | Telegram | «extend» UC-41 (ext. point: *listing selected*) | S |
| UC-43 | Accept or decline offer | Pharmacist | Telegram | — | S |
| UC-44 | Confirm handover | Pharmacist | — | — | S |
| UC-45 | Withdraw or edit listing | Pharmacist | — | — | S |
| UC-46 | Post wanted item to peers | Pharmacist | Telegram | «include» UC-11 | C |
| UC-47 | Raise deal dispute | Pharmacist | — | «extend» UC-44 (ext. point: *handover not confirmed by counterpart*) | C |

#### S6 — Administration and research

| ID | Use case | Primary actor | Secondary | Relationships | Priority |
|---|---|---|---|---|---|
| UC-50 | Review pharmacy registration | Administrator | — | — | M |
| UC-51 | Suspend / reinstate account | Administrator | Telegram | — | M |
| UC-52 | Manage catalogue | Administrator | — | — | M |
| UC-53 | Manage configuration parameters and feature flags | Administrator | — | — | M |
| UC-54 | Handle abuse reports and flags | Administrator | — | «include» UC-51 (when a sanction is applied) | S |
| UC-55 | Record recall | Administrator | Telegram | — | S |
| UC-56 | Search audit log | Administrator | — | — | M |
| UC-60 | Export study dataset | Researcher | — | — | M |
| UC-61 | Run leakage evaluation | Researcher | — | — | S |
| UC-62 | View aggregate metrics | Researcher / Administrator | — | — | S |

### 4.3 Fully dressed use case specifications

The core use cases are specified below using a Cockburn-style template. The others are adequately specified by their functional requirements in §5.

---

#### UC-10 Create medicine request

| Field | Content |
|---|---|
| **Goal** | The patient asks all eligible nearby pharmacies whether they can supply 1–5 medicines. |
| **Primary actor** | Patient |
| **Stakeholders and interests** | *Patient:* fast answers, privacy. *Pharmacies:* relevant requests only, not flooded. *Platform:* no probing or drug-seeking misuse. |
| **Preconditions** | Patient is signed in (UC-01) and not restricted. The patient is under the open-request (`P-07`) and daily quotas (`P-06`). |
| **Trigger** | Patient selects "Find medicine". |
| **Postconditions (success)** | The request is in state `OPEN` with 1–5 lines. An eligible pharmacy set E is computed and stored. Each pharmacy in E has exactly one broadcast record. Notifications are queued. The TTL timer is set to `P-03`. |
| **Postconditions (failure)** | No request is stored, or it stays `DRAFT`. No pharmacy is notified. |

**Main success scenario**

1. Patient selects "Find medicine".
2. System shows the catalogue search (**include UC-11**).
3. Patient selects a product (brand, strength, form, pack) and enters a quantity in units of that product's pack.
4. Patient repeats steps 2–3 for up to `P-05` lines.
5. Patient sets the search location (**include UC-12**). The device converts it to an H3 cell (D-06) and the system shows that cell and the default radius `P-01`.
6. System shows a summary with warnings: the prescription-required notice for Rx items (DR-03), the not-for-emergencies notice (DR-12), and which details pharmacies will see.
7. Patient submits.
8. System validates the request (FR-REQ-010) and the quotas (FR-ABU-001…005).
9. System computes E: pharmacies that are verified, active, open or on duty now, not paused, and within the radius (INV-01).
10. System sets the request to `OPEN`, creates the broadcast records and queues notifications (FR-NOT-001).
11. System shows the live response screen (UC-13) with the number of pharmacies notified (a count only, no names).

**Extensions**

- 3a. *The product is not found:* the patient may search by generic name, or (staff only) suggest a product (UC-36). If it is not in the list at all, the patient may type its name, strength and form (FR-REQ-017). Other free text cannot be entered.
- 3b. *The product is flagged controlled:* it does not appear in results (INV-09). If it is reached by deep link, the system rejects it with a neutral message.
- 3c. *The quantity is outside the allowed range* (`P-23`): the system rejects it and shows the allowed range.
- 4a. *The same product is entered twice:* the system merges the lines and asks the patient to confirm the quantity.
- 8a. *A quota is exceeded:* the system rejects the request and shows when the patient may submit again. Nothing is broadcast.
- 8b. *An identical request (same products and location cell) was submitted within the cooldown `P-08`:* the system offers to reopen or expand the existing request instead.
- 9a. *E is empty:* the system tells the patient that no pharmacy is open in range, offers radius expansion (UC-14), and keeps the request in `DRAFT` (not counted against the quota).
- 9b. *E is larger than `P-24`:* the system keeps the `P-24` nearest pharmacies.
- 10a. *A notification channel is unavailable:* broadcasts remain visible on the staff dashboard, and delivery is retried (FR-NOT-012). A pharmacy that no alert can reach is not eligible (FR-PHA-038).

**Business rules:** INV-01, INV-02, INV-03, INV-09, DR-03, DR-12. **Frequency:** tens to hundreds per day in the pilot. **Special requirements:** NFR-PERF-01 (dispatch latency).

---

#### UC-16 Respond to request

| Field | Content |
|---|---|
| **Goal** | Staff tell the patient whether their pharmacy can supply each line. |
| **Primary actor** | Pharmacy Staff (any role) |
| **Preconditions** | The request is `OPEN` or `SATISFIED` and its broadcast to this pharmacy is not closed (FR-REQ-044). The staff member's pharmacy is in E for this request. The staff member is active in that pharmacy. |
| **Trigger** | A push alert or dashboard entry, or a Telegram message if that channel is used. |
| **Postconditions (success)** | One response per line from this pharmacy is stored with a status from {`AVAILABLE`, `PARTIAL`, `ALTERNATIVE`, `UNAVAILABLE`}, or for a typed name one of the answers of FR-RSP-014. While the request is `OPEN`, the patient is notified of any status other than `UNAVAILABLE` and `NOT_ASKABLE`. The response time is recorded. |

**Main success scenario (staff dashboard, single-line request)**

1. The alert opens the request card (tap 1). It shows product, strength, form, quantity, distance band, and the time left before the request expires. Buttons: **Available**, **Partial**, **Alternative**, **Not available**. In Telegram, the message itself shows the same content and buttons.
2. Staff tap **Available** (tap 2).
3. System checks the preconditions, records the response with the staff member's identity, and replaces the buttons on every device and channel of the pharmacy with a confirmation ("Answered *Available* by <staff first name> at 14:32").
4. System notifies the patient (FR-NOT-020) and updates their live screen.

**Extensions**

- 1a. *Telegram minimal mode (D-03):* the message carries only a reference and a link. Staff open the link to the dashboard and continue from step 2 there.
- 1b. *Multi-line request:* the message lists the lines. "All available" and "None available" buttons answer every line at once. "Answer per item" opens the per-line controls (a per-line keyboard in Telegram).
- 2a. *Partial:* the system asks for the available quantity (1 to requested − 1) using quick buttons or a typed number.
- 2b. *Alternative:* the system shows the therapeutic equivalents in the catalogue (DR-06; **include UC-11** filtered). Staff choose one and its quantity.
- 2b′. *Typed name (FR-RSP-014):* the card says that the patient typed this name and that it is not in the list. Staff choose the matching product and quantity, or answer "we have it, but it is not in the list", "not available" or "cannot be asked for here".
- 2c. *Optional price (D-07):* if the pharmacy enabled price sharing, the system asks for a unit price in IQD, which may be skipped.
- 3a. *The broadcast is closed (the request has expired, ended, or is only being held, FR-REQ-043):* the system rejects the response, shows "Request closed" (C.5), and records nothing.
- 3a′. *The request is `SATISFIED`:* the response is stored but the patient is not notified (FR-REQ-044). It becomes visible if the request returns to `OPEN`.
- 3b. *Another staff member from the same pharmacy already answered:* the system rejects the response, shows the existing answer, and offers amend (UC-17) if allowed.
- 3c. *Not available:* the response is stored; the patient is not notified (it only counts toward "pharmacies answered").
- *Any step: no response before TTL:* treated as no answer (not as "not available") for metrics.

**Business rules:** INV-05, INV-06, INV-07, DR-06, INV-20.

---

#### UC-13 View and compare responses

**Main success scenario**

1. System shows a live list of pharmacies that responded with anything other than `UNAVAILABLE` or `NOT_ASKABLE`, sorted by number of lines covered and then by distance from the patient's cell centre (FR-RSP-022). Each entry shows: pharmacy name, address, distance, open-now status and closing time, per-line status, any alternative product, and any price.
2. System shows aggregate progress: "N pharmacies notified · M answered · K have something".
3. Patient opens a pharmacy to see its map location, phone number and opening hours.
4. Patient selects a pharmacy and continues with UC-20.

**Extensions**

- 1a. *More than `P-11` positive responses:* only the best `P-11` by the FR-RSP-022 ordering are shown (leakage control, FR-ABU-010). The others count in the totals only.
- 1b. *A pharmacy closes while its response is displayed:* the entry is marked "closed now" and cannot be reserved.
- 2a. *No positive response after `P-25` minutes:* the system suggests radius expansion (**extend UC-14**).
- 2b. *TTL reached with no reservation:* the request becomes `EXPIRED`. Received responses stay visible but cannot be reserved; the patient may create a new request with one tap (pre-filled).

---

#### UC-14 Expand search radius

**Preconditions:** request `OPEN`, number of expansions so far < `P-02b`.
**Main scenario:** (1) Patient taps "Search wider". (2) System increases the radius by `P-02a`. (3) System computes E′ = eligible pharmacies in the new ring that are not already in E. (4) System broadcasts to E′ only (INV-02), extends the TTL by `P-03b`, and updates the counters.
**Extensions:** 3a. *E′ empty:* the system says so, and if expansions remain, offers another step.

---

#### UC-20 Reserve medicines

| Field | Content |
|---|---|
| **Goal** | The patient asks one pharmacy to hold specific lines. |
| **Preconditions** | Request `OPEN`. The selected pharmacy has a positive response for at least one line. Those lines have no active reservation (INV-04). The patient is under `P-09` active reservations and not restricted. |
| **Postconditions (success)** | Reservation in state `PENDING_CONFIRMATION`, with lines, quantities ≤ the confirmed quantities (INV-05), a unique pickup code (INV-15), and a confirmation deadline `P-22`. The pharmacy is notified. |

**Main success scenario**

1. Patient selects lines (pre-selected: all lines this pharmacy can supply that are not reserved elsewhere) and adjusts quantities.
2. For `ALTERNATIVE` lines, the patient explicitly accepts the alternative product.
3. System validates and creates the reservation, generating the pickup code and QR.
4. System alerts the pharmacy (FR-NOT-005) with the lines, quantities, the number of packs already promised (FR-RES-024) and the code's last 2 characters (the full code is shown only at pickup).
5. Patient sees "Waiting for pharmacy to confirm (up to `P-22` min)".

**Extensions**

- 3a. *Concurrent reservation of the same line at another pharmacy* (two tabs): the system admits exactly one (INV-04) and the other attempt fails with "already reserved".
- 3b. *The pharmacy closes within less than `P-26` minutes:* the system warns the patient; the patient may continue.
- 5a. *No confirmation by the deadline:* the reservation becomes `LAPSED`, the patient is notified, and the lines are released for reservation elsewhere, even if the request's own time has run out (FR-REQ-045). Counted in pharmacy metrics (FR-PHA-040).
- 5b. *The pharmacy declines* (stock no longer available): the reservation becomes `DECLINED`, the response for those lines is set to `UNAVAILABLE`, and the patient may choose another pharmacy.

---

#### UC-21 Confirm reservation / UC-23 Verify pickup and mark collected

**UC-21 main scenario:** (1) Staff receive the alert with **Set aside ✓** and **Can't hold ✗** buttons. (2) Staff physically set the item aside and tap **Set aside ✓**. (3) System sets the reservation to `CONFIRMED`, sets `expires_at = confirmed_at + P-04` (INV-06), and notifies the patient with the hold expiry time.

**UC-23 main scenario:** (1) Patient shows the code or QR (UC-22). (2) Staff enter the code or scan it on the dashboard, or send `/pickup <code>` to the bot. (3) System finds the `CONFIRMED` reservation with that code at this pharmacy and shows the lines and quantities. (4) Staff confirm the collected quantity per line (≤ reserved quantity; default = reserved). (5) System sets the reservation to `COLLECTED`, closes the related request lines, and records the times.

**Extensions:**
- 3a. *Code not found, already used, or belonging to another pharmacy:* rejected. After `P-27` failed attempts within 15 min, code entry is throttled for this staff member (brute-force protection).
- 3b. *Reservation expired:* the system shows "expired at hh:mm". Staff may still sell the item over the counter, but the reservation stays `EXPIRED`.
- 4a. *Patient takes nothing:* staff choose "patient took nothing"; the reservation becomes `CANCELLED_BY_PATIENT` (FR-RES-023).
- 4b. *Pharmacist refuses to dispense on professional grounds (e.g., no valid prescription):* staff choose "not dispensed" with a reason; the reservation becomes `NOT_DISPENSED` (DR-17, FR-RES-022).

---

#### UC-40 Create near-expiry listing

| Field | Content |
|---|---|
| **Preconditions** | B2B module enabled (FR-ADM-030). User is a Pharmacist or Owner at a verified, non-suspended pharmacy. |
| **Postconditions** | Listing `ACTIVE`, visible anonymously to eligible pharmacies (FR-B2B-020). Auto-withdraw date = expiry − `P-14`. |

**Main scenario:** (1) Pharmacist selects the product (UC-11). (2) Enters batch/lot number, expiry month/year, quantity (packs), asking price per pack in IQD (or "negotiable"), storage condition (auto-filled from catalogue; cold-chain requires confirming that the cold chain has been maintained), and an optional note (no contact details allowed, FR-B2B-008). (3) System validates against DR-08/DR-09 and INV-10. (4) Listing is published.

**Extensions:** 3a. *Remaining shelf life < `P-14`, or > `P-13`:* rejected with explanation. 3b. *Product or batch recalled:* rejected (INV-19). 3c. *Note contains a phone number, URL or @handle:* rejected (anonymity rule).

---

#### UC-42 Make offer / UC-43 Accept or decline offer / UC-44 Confirm handover

**Main scenario:**
1. Buyer opens an anonymous listing ("Verified pharmacy · <district> · reliability tier").
2. Buyer requests a quantity ≤ available quantity, with an optional counter-price.
3. System creates the offer `PROPOSED`, notifies the seller, and starts timeout `P-15`.
4. Seller accepts.
5. System atomically moves the quantity from available to committed (INV-12), sets the offer to `ACCEPTED`, reveals the pharmacy name, address and nominated contact to both parties (INV-13), and starts handover window `P-16`.
6. After physical handover, each party confirms in the system.
7. When both have confirmed, the deal is `COMPLETED` and redistribution metrics are recorded.

**Extensions:**
- 4a. *Seller declines:* offer `DECLINED`; buyer notified; quantity unaffected.
- 4b. *Timeout:* offer `LAPSED`.
- 5a. *Insufficient available quantity, because a concurrent acceptance won the race:* acceptance fails and the seller is told to adjust.
- 6a. *Either party cancels before handover:* deal `CANCELLED` with a reason; the committed quantity returns to the listing's available quantity. If the listing has already ended, it cannot be offered again.
- 6b. *Only one party confirms by the end of the window:* deal `DISPUTED`; admin notified (UC-47).
- *Any step: the product is recalled:* `PROPOSED` and `ACCEPTED` offers `CANCELLED` and the listing `WITHDRAWN` (FR-ADM-041).

---

#### UC-50 Review pharmacy registration

**Main scenario:** (1) Admin opens the verification queue (oldest first). (2) Reviews the licence number, syndicate registration, uploaded licence image, owner identity, address and map pin. (3) Optionally contacts the pharmacy outside the system to verify. (4) Approves. (5) System sets the pharmacy to `VERIFIED`, notifies the owner, and makes the pharmacy eligible for broadcasts once it is open and has at least one working notification target (FR-NOT-015).
**Extensions:** 4a. *Reject with a mandatory reason:* `REJECTED`; the owner may resubmit once corrected. 4b. *Request more information:* stays `PENDING` with a note visible to the owner.

### 4.4 Realistic scenarios

These scenarios are used to validate requirements with pilot pharmacists and as acceptance-test narratives.

**SC-1 Night-time insulin.** At 23:40 Hana's father has run out of insulin glargine pens. She requests "insulin glargine 100 U/mL, pre-filled pen, 1 box". Only the three duty pharmacies within 5 km are open; two are notified (the third has paused). One replies *Alternative* (a different brand with the same ingredient, strength and form) within 4 minutes. Hana accepts the alternative and reserves. The pharmacist confirms "Set aside" at 23:47. The hold runs to 01:47. Hana collects at 00:15 with code `K7Q-4P2`. *Exercises:* INV-01 (open/duty only), DR-06, D-09, FR-RES.

**SC-2 Multi-item prescription split across pharmacies.** Omar needs three items. Pharmacy A has items 1 and 2; Pharmacy B has item 3. He reserves 1+2 at A and 3 at B. When he later tries to reserve item 2 at B as well, it is blocked because it is already reserved (INV-04). *Exercises:* per-line reservation, concurrency.

**SC-3 Busy pharmacy.** During evening rush a pharmacy receives 40 requests in an hour. After `P-12` individual alerts, the system switches it to a 10-minute digest. The pharmacist pauses for 30 minutes, after which the pause is lifted automatically. *Exercises:* FR-NOT-030…033, FR-PHA-020…023.

**SC-4 Probing competitor.** Staff at Pharmacy X create a patient account and try to request 15 different products in one day from a point next to Pharmacy Y. Their phone number matches a staff account, so the account is staff-linked from its first sign-in (INV-17) and the stricter quota `P-06s` stops them after two requests. The account is flagged (FR-ABU-021). With an unlinked SIM, the ordinary quota `P-06` and the distinct-product limit `P-53` apply instead. A responding pharmacy reports the pattern; the admin restricts the account. *Exercises:* FR-ABU, INV-17.

**SC-5 Broken hold.** A pharmacy confirms a hold and then sells the last box to a walk-in customer. It cancels the reservation with reason "sold out". The request's own hour has already passed, so it reopens for `P-63` minutes (FR-REQ-045). The patient is notified immediately, sees the other positive responses and reserves at the next pharmacy. The pharmacy's "reservations kept" metric drops. *Exercises:* UC-25, FR-RES-020, FR-REQ-045, RQ3.

**SC-6 Near-expiry amoxicillin.** A pharmacy has 40 packs of amoxicillin suspension expiring in four months. It lists them at 50% of trade price. Another pharmacy 6 km away offers to take 25. The seller accepts, both see each other's details, the transfer happens the next morning, and both confirm. *Exercises:* FR-B2B, INV-10, INV-12, INV-13.

**SC-7 Recall.** The ministry recalls a batch of a product. The admin records the recall by product and batch. Two active listings of that batch are withdrawn and their sellers notified. If the recall covers the whole product, it is hidden from request search. *Exercises:* FR-ADM-040…043.

---

## 5. Functional system requirements

Each requirement is atomic, uniquely identified, prioritised (Pri) and has a verification method (Ver). State names refer to the state models in §7.3.

### 5.1 Accounts and authentication (ACC)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-ACC-001 | The system shall let a patient start sign-in by entering a mobile number, normalised to E.164 format. In R1 only Iraqi numbers (+964) are accepted (`P-28`). | M | T |
| FR-ACC-002 | The system shall send a numeric OTP of `P-17a` digits to the number through the code gateway, by WhatsApp or SMS, and accept it for `P-17b` minutes. The channels are tried in the order set in `P-62`, and the patient can choose the other channel when requesting a new code. | M | T |
| FR-ACC-003 | The system shall invalidate an OTP after successful use, after `P-17c` failed attempts, or when a newer OTP is issued. | M | T |
| FR-ACC-004 | The system shall allow OTP resend no sooner than `P-17d` seconds after the previous send and at most `P-17e` times per number per hour. | M | T |
| FR-ACC-005 | The system shall create a patient account on the first successful OTP verification. The only data collected is the phone number and the preferred language. | M | T |
| FR-ACC-006 | The system shall issue a session that expires after `P-29` days of inactivity and allow the patient to sign out on the current device or on all devices. | M | T |
| FR-ACC-007 | The system shall let a patient optionally record a display first name, used only on pickup screens. | C | T |
| FR-ACC-008 | The system shall show the privacy notice and terms on first sign-in and record the accepted version and timestamp. | M | T |
| FR-ACC-009 | On first sign-in the system shall require the patient to confirm that they are 18 or over, and refuse to create the account otherwise. It records the confirmation only, never a date of birth (D-10). | M | T |
| FR-ACC-010 | The system shall authenticate every staff member, administrator and researcher with either (a) a username or phone number and password (policy NFR-SEC-04) plus a TOTP code, or (b) a passkey with user verification. For Assistants, Pharmacists and Owners, the second factor may be remembered on a device for `P-65` days; for administrators and researchers it is never remembered. | M | T |
| FR-ACC-011 | The system shall let a staff member reset a forgotten password with an OTP to their verified phone **and** their second factor or a recovery code. A reset revokes all their sessions and notifies them. A phone OTP alone never resets a password. | M | T |
| FR-ACC-012 | The system shall lock a staff account for `P-30` minutes after `P-31` consecutive failed sign-ins and notify the account holder. | M | T |
| FR-ACC-013 | The system shall enforce role-based access control with roles Patient, Assistant, Pharmacist, Owner, Administrator, Researcher, according to the permission matrix in §5.13. | M | T |
| FR-ACC-014 | The system shall prevent one person account from holding both Patient and staff roles. If a patient's verified phone number matches a staff account, the system shall flag the patient account as *staff-linked* (INV-17). | M | T |
| FR-ACC-015 | When a patient signs in by OTP and the account has had no signed-in activity for `P-64` days, the system shall not show or export requests, responses and reservations from before that sign-in, and shall permanently unlink them from the account. Sign-in with a passkey is exempt. This protects the previous holder of a reassigned phone number. | M | T |
| FR-ACC-016 | The system shall let a patient add, name and remove passkeys, and sign in with one instead of an OTP. | M | T |
| FR-ACC-017 | The system shall explain, where a patient manages sign-in, that codes sent by WhatsApp or SMS can be intercepted or go to whoever holds the number, and that a passkey is safer. A sign-in from a new device is notified to the account's other active sessions. | M | T |
| FR-ACC-018 | The system shall issue staff, administrators and researchers single-use recovery codes when they enrol a second factor. | M | T |
| FR-ACC-019 | A staff member who has lost the second factor and the recovery codes shall regain access only after identity checks as strict as at enrolment: the Owner confirms an Assistant or Pharmacist in person and starts re-enrolment; an administrator repeats the registration identity check for an Owner; another administrator does so for an administrator or researcher. Every recovery is audited and notified to the account holder. | M | T, I |
| FR-ACC-020 | The system shall show a patient their requests, responses and reservations from the last `P-18a` days. | M | T |
| FR-ACC-021 | The system shall let a patient download their personal data in a machine-readable format (JSON). | S | T |
| FR-ACC-022 | The system shall let a patient delete their account. Personal data is erased or irreversibly pseudonymised within `P-18b` days, except records that must be kept for audit (pseudonymised, §9.4). | M | T |
| FR-ACC-023 | The system shall cancel the patient's active reservations and open requests when the account is deleted, notifying affected pharmacies. | M | T |
| FR-ACC-024 | The system shall let a patient change the language and default search location. | M | T |
| FR-ACC-025 | During the pilot, the system shall create patient and staff accounts only from a personal invitation issued by an administrator or, for Assistants and Pharmacists, by the owner of their pharmacy: a single-use code, typed or opened as a link, valid for `P-36` hours and bound to a role and, for staff, a pharmacy. It records no phone number for patients. Everybody uses it once to create a passkey. A lost device is replaced with a new invitation, given in person. | M | T |

### 5.2 Pharmacy onboarding and management (PHA)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-PHA-001 | The system shall let a prospective owner register a pharmacy with: legal name, trade name (Arabic, Kurdish, English), licence number, issuing authority, licence expiry date, owner pharmacist name and syndicate registration number, address, district, public phone number, and a map pin. | M | T |
| FR-PHA-002 | The system shall require an image or PDF of the pharmacy licence (≤ `P-32` MB; JPEG, PNG or PDF). | M | T |
| FR-PHA-003 | The system shall reject a registration whose licence number is already registered to a non-rejected pharmacy (INV-18). | M | T |
| FR-PHA-004 | The system shall create the pharmacy in state `PENDING` and the registrant as its Owner. | M | T |
| FR-PHA-005 | The system shall prevent a `PENDING`, `REJECTED`, `SUSPENDED` or `DEACTIVATED` pharmacy from receiving broadcasts, responding, creating listings or making offers (INV-01, INV-21). | M | T |
| FR-PHA-006 | The system shall notify the owner of every verification decision together with the administrator's reason. | M | T |
| FR-PHA-007 | The system shall let the owner correct and resubmit a `REJECTED` registration, which returns it to `PENDING`. | M | T |
| FR-PHA-008 | The system shall require re-verification (`PENDING_CHANGE`, while the pharmacy stays operational with its old data) when the licence number, legal name or map pin changes by more than `P-33` metres (INV-18). | M | T |
| FR-PHA-009 | The system shall warn the owner `P-34` days before the recorded licence expiry and set the pharmacy to `SUSPENDED` when the licence has expired and no renewal has been verified. | S | T |
| FR-PHA-010 | The system shall let the owner deactivate the pharmacy. Its open listings are withdrawn, and its pending and confirmed reservations are cancelled with notification. | M | T |
| FR-PHA-015 | The system shall let the owner define weekly opening hours with up to `P-35` intervals per day, including intervals that cross midnight. | M | T |
| FR-PHA-016 | The system shall let the owner define exception dates (closed or special hours) and night-duty shifts (date + interval). | M | T |
| FR-PHA-017 | The system shall evaluate "open now" from the regular hours, exceptions and duty shifts in `Asia/Baghdad` time. A duty shift overrides "closed". | M | T |
| FR-PHA-018 | The system shall let the owner edit the public contact details and trade names without re-verification. | M | T |
| FR-PHA-019 | The system shall let the owner choose notification content mode (*standard* or *minimal*, D-03) and whether price sharing is enabled (D-07). | M | T |
| FR-PHA-020 | The system shall let any staff member pause incoming broadcasts for 15 min, 30 min, 1 h, or until resumed. | M | T |
| FR-PHA-021 | The system shall resume broadcasts automatically when a timed pause ends. | M | T |
| FR-PHA-022 | The system shall exclude paused pharmacies from new broadcasts and from radius expansions. Reservation alerts are still delivered during a pause. | M | T |
| FR-PHA-023 | The system shall show the pause state and remaining time on the dashboard, and through the bot `/status` command if Telegram is used. | S | T |
| FR-PHA-030 | The system shall let the owner invite staff by phone number with role Assistant or Pharmacist. The invitation is valid for `P-36` hours. | M | T |
| FR-PHA-031 | The system shall let one staff person belong to more than one pharmacy, and require them to select the acting pharmacy for each action on the dashboard. | S | T |
| FR-PHA-032 | The system shall let the owner change a staff member's role or remove them. Removal revokes their sessions and Telegram links for that pharmacy immediately, and from that moment none of their devices gets an alert of that pharmacy. Their push subscriptions are deleted when they work at no other pharmacy. | M | T |
| FR-PHA-033 | The system shall require every pharmacy to have exactly one Owner at all times. Ownership transfer requires the new owner's acceptance (INV-16). | M | T |
| FR-PHA-034 | The system shall let a staff member link a personal Telegram account by opening a one-time deep link (`/start <token>`). The token is valid for `P-37` minutes and is single use. | S | T |
| FR-PHA-035 | The system shall let the owner link a Telegram group as a pharmacy notification target by adding the bot to the group and entering a one-time code. Only messages from members who are linked staff are accepted as actions. | S | T |
| FR-PHA-036 | The system shall attribute every action, on the dashboard or through Telegram, to the individual staff member who performed it, never to a shared device or group. | M | T |
| FR-PHA-037 | The system shall let a staff member remove their push subscriptions and unlink Telegram at any time. If a pharmacy loses its last working notification target, the dashboard shows a warning and the owner is notified. | M | T |
| FR-PHA-038 | The system shall treat a verified pharmacy without any working notification target (FR-NOT-015) as ineligible for broadcasts. If the owner has opted in to dashboard-only mode, the pharmacy is eligible only while one of its dashboards is connected. | M | T |
| FR-PHA-039 | If an Owner has died, left or cannot be reached, the system shall let an administrator transfer ownership to a new Owner on documentary evidence from the licence holder or the issuing authority. A second administrator must approve, and the transfer is audited and notified to all staff of the pharmacy. | M | T, I |
| FR-PHA-040 | The system shall compute per pharmacy, over 7 and 30 days: broadcasts received, response rate, median response time, positive response share, reservations confirmed / lapsed / declined / broken / collected, and near-expiry units sold or bought. | S | T |
| FR-PHA-041 | The system shall show these metrics only to that pharmacy's Owner and Pharmacists and to Administrators. They are never shown to other pharmacies or to patients, except the coarse reliability tier on anonymous listings (FR-B2B-021). While the study of research question SQ2 runs, pharmacies do not see them at all (CR-39). | S | T |
| FR-PHA-042 | The system shall derive a reliability tier (A/B/C/New) from the reservation honour rate and response rate using thresholds `P-38`. | C | T |

### 5.3 Medicine catalogue (CAT)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-CAT-001 | The system shall maintain catalogue products with: active ingredient(s) (INN) and strength per ingredient, dosage form, route, brand name, manufacturer, pack description and pack size, prescription status (OTC / Rx), controlled flag, cold-chain flag, optional GTIN barcode(s), optional ATC code, names and synonyms in Arabic, Kurdish and English, and status (active / hidden / recalled). | M | I |
| FR-CAT-002 | The system shall group products sharing the same ingredient set, strengths, dosage form and route into an equivalence group, used for alternatives (DR-06). | M | T |
| FR-CAT-003 | The system shall let administrators create, edit and hide products. Products referenced by historical records cannot be deleted. | M | T |
| FR-CAT-004 | The system shall let administrators bulk-import products from CSV with validation, a dry-run report and row-level errors. Nothing is written if any row fails, unless "import valid rows" is chosen. | S | T |
| FR-CAT-005 | The system shall exclude products flagged controlled from patient search, requests, alternatives, listings and wanted posts (INV-09). | M | T |
| FR-CAT-006 | The system shall keep a version history of product changes (who, when, before/after). | S | T |
| FR-CAT-007 | The system shall let administrators mark a product as recalled (all batches) or record batch-level recalls (FR-ADM-040). | S | T |
| FR-CAT-008 | The system shall show prescription status on every product display (DR-03). | M | T |
| FR-CAT-009 | The system shall treat quantities as integer counts of the product's pack unit (e.g., boxes, bottles, pens), never as loose dosage units. | M | I |
| FR-CAT-010 | The system shall provide search by brand, generic name and synonyms across Arabic, Kurdish and English, tolerating at least one character edit per word for terms of 5 or more characters and ignoring diacritics, Arabic letter variants (أ/إ/آ/ا, ى/ي, ة/ه) and case. | M | T |
| FR-CAT-011 | The system shall return search results within NFR-PERF-03 and rank exact brand matches first, then generic matches, then fuzzy matches. | M | T |
| FR-CAT-012 | The system shall show results grouped by brand, then by strength / form / pack, so the patient can select the exact variant. | M | D |
| FR-CAT-013 | The system shall support searching by GTIN barcode for staff (typed or scanned with a device camera where supported). | C | T |
| FR-CAT-014 | The system shall let the patient search by generic name and choose "any brand" for a line. The line is then matched by equivalence group, and pharmacies may answer with any product in the group. | S | T |
| FR-CAT-020 | The system shall let staff suggest a missing product, with name, strength, form and an optional pack photo. | C | T |
| FR-CAT-021 | The system shall queue suggestions and typed names (FR-REQ-017) for administrator review: approve as a new product, connect with an existing product, reject, or put on the blocked list. Typed names are shown without the patient, the request or the pharmacy. | C | T |
| FR-CAT-022 | The system shall notify the suggester of the outcome. | C | T |

### 5.4 Medicine requests and broadcast (REQ)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-REQ-001 | The system shall let a signed-in, unrestricted patient create a request containing 1 to `P-05` lines. | M | T |
| FR-REQ-002 | Each line shall reference exactly one of these: a catalogue product, an equivalence group (FR-CAT-014), or a typed name (FR-REQ-017); plus an integer quantity within `P-23`. | M | T |
| FR-REQ-003 | The system shall reject a request in which the same product, equivalence group or typed name (compared after normalising) appears on more than one line. | M | T |
| FR-REQ-004 | The system shall prevent free-text medicine entry by patients, except a typed name under FR-REQ-017. | M | T |
| FR-REQ-005 | The system shall let the patient set the search location from device geolocation (with permission) or by placing a pin on the map. | M | T |
| FR-REQ-006 | The patient client shall convert the chosen location to an H3 cell index at resolution `P-21` and send only that index. The server never receives coordinates: it rejects any payload that contains them and derives the cell centre for matching (D-06). | M | T, I |
| FR-REQ-007 | The system shall show the patient the approximate area that will be used (the cell) and the broadcast radius on the map before submission. | S | D |
| FR-REQ-008 | The system shall reject locations outside the configured service area polygon (`P-39`). | M | T |
| FR-REQ-010 | The system shall validate on submission: line count, product status (active, not controlled, not recalled), typed names (FR-REQ-017), quantities, location, quotas (§5.9), and the patient's restriction status. Any failure aborts the request with a specific message. | M | T |
| FR-REQ-011 | The system shall assign each request an opaque public reference (e.g., `R-7KQ2M`) that reveals neither a sequence number nor the time. | M | T |
| FR-REQ-012 | The system shall set an expiry time `expires_at = opened_at + P-03` when the request is opened. | M | T |
| FR-REQ-013 | The system shall let the patient add an optional note to pharmacies of up to `P-40` characters, rejecting phone numbers, URLs, e-mail addresses and handles (INV-03). | C | T |
| FR-REQ-014 | The system shall let the patient mark a request as *urgent*. Urgent requests are ordered first in staff digests and dashboards but are not broadcast any wider. | C | T |
| FR-REQ-015 | The system shall let the patient duplicate a past request into a new draft. A line whose typed name has been deleted (`P-69`) is left out. | S | T |
| FR-REQ-016 | The system shall show, before submission, the prescription-required notice for Rx lines and the not-for-emergencies notice with the configured emergency number (`P-41`). | M | T |
| FR-REQ-017 | When a medicine is not in the catalogue, the system shall let the patient enter its name, and its strength and form if known, as text in separate fields (`P-70`), up to `P-68` times per rolling 24 h. The system shall ask the patient not to enter anything personal. It shall reject text that, after normalising, contains a name on the blocked list (controlled medicines and their known brands, in Latin, Arabic and Kurdish script), a phone number, URL, e-mail address or handle. If the name equals a name in the catalogue, it shall offer those products instead. Typed text shall not be written to audit records, logs, notifications or research exports. | M | T |
| FR-REQ-020 | On opening a request, the system shall compute the eligible set E = pharmacies that, at that instant, are `VERIFIED`, open or on duty (FR-PHA-017), not paused, have a working notification target (or are in dashboard-only mode with a dashboard connected, FR-PHA-038), and whose location lies within the radius of the patient's cell centre (INV-01). | M | T |
| FR-REQ-021 | The system shall cap E at the `P-24` nearest pharmacies. | M | T |
| FR-REQ-022 | The system shall create one broadcast record per pharmacy in E, storing the distance band (`P-20`) shown to that pharmacy and the time the broadcast was sent. | M | T |
| FR-REQ-023 | The system shall never broadcast a request to a pharmacy at which any staff member's phone number equals the requesting patient's phone number. | S | T |
| FR-REQ-024 | When E is empty at submission, the system shall keep the request in `DRAFT`, not count it against quotas, and offer radius expansion. | M | T |
| FR-REQ-030 | The system shall let the patient expand the radius of an `OPEN` request by `P-02a`, up to `P-02b` times. | M | T |
| FR-REQ-031 | On expansion, the system shall broadcast only to newly eligible pharmacies that were not in E for the same request (INV-02). | M | T |
| FR-REQ-032 | On each expansion, the system shall extend `expires_at` by `P-03b`, capped at `opened_at + P-03max`. | M | T |
| FR-REQ-033 | The system shall suggest expansion to the patient when no positive response has arrived `P-25` minutes after opening. | S | T |
| FR-REQ-040 | The system shall let the patient close an `OPEN`, `SATISFIED` or `HOLDING` request (no new responses or reservations; active reservations unaffected) or cancel it (active reservations also cancelled, after confirmation). | M | T |
| FR-REQ-041 | The system shall move a request to `SATISFIED` when every line has an active or collected reservation, and back to `OPEN` when a reservation for a line ends without collection before `expires_at`. | M | T |
| FR-REQ-042 | At `expires_at`, the system shall move an `OPEN` or `SATISFIED` request to `HOLDING` if it has a reservation in `PENDING_CONFIRMATION` or `CONFIRMED`; otherwise to `CLOSED` if at least one reservation was ever created for it, and to `EXPIRED` if none was. A `HOLDING` request moves to `CLOSED` when its last active reservation ends, unless FR-REQ-045 reopens it. | M | T |
| FR-REQ-043 | At `expires_at`, or when a request is closed or cancelled earlier, the system shall close its broadcasts: every pharmacy sees the same "request closed" text (Appendix C.5) on the dashboard and in any Telegram message. The text is identical whether the request ended, was cancelled or is `HOLDING`, so pharmacies cannot tell whether it was reserved elsewhere. Neither a move to `SATISFIED` nor a reopening (FR-REQ-045) changes what pharmacies see. Telegram closure edits are best-effort under load (NFR-PERF-07). | M | T |
| FR-REQ-044 | The system shall accept reservations only for `OPEN` requests, and responses only for `OPEN` or `SATISFIED` requests whose broadcast to that pharmacy is not closed. Responses to a `SATISFIED` request are stored but not notified to the patient. | M | T |
| FR-REQ-045 | When a reservation of a `HOLDING` request ends as `DECLINED`, `LAPSED` or `CANCELLED_BY_PHARMACY`, the system shall move the request back to `OPEN`, set `expires_at` to `P-63` minutes from then, and show the patient the remaining positive responses of pharmacies that are open. The patient may reserve or expand the radius. If the request is still `OPEN` or `SATISFIED` when this happens, `expires_at` is extended to at least `P-63` minutes from then. This applies at most `P-66` times per request and is not limited by `P-03max`. Broadcasts already sent still close at the time they would have closed without it. | M | T |

### 5.5 Pharmacy responses (RSP)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-RSP-001 | The system shall let any active staff member of a pharmacy in E respond to each line of an open request through the Telegram bot or the dashboard. | M | T |
| FR-RSP-002 | The system shall accept, per line, exactly one of: `AVAILABLE` (full quantity), `PARTIAL` (with quantity 1 … requested − 1), `ALTERNATIVE` (with product from the line's equivalence group, excluding the requested product, and quantity 1 … requested), `UNAVAILABLE`. For a typed name, FR-RSP-014 applies instead. | M | T |
| FR-RSP-003 | The system shall offer "all available" and "none available" actions that set every line at once. | M | T |
| FR-RSP-004 | The system shall show staff only: line products and quantities, the distance band, the urgent flag, any note, the request reference and the time remaining. No patient identity, phone number or exact location is shown (INV-03). | M | T, I |
| FR-RSP-005 | The system shall record for each response: the staff member, channel (Telegram / web), time, and latency since broadcast. | M | T |
| FR-RSP-006 | The system shall accept an optional unit price in IQD per positive line only if price sharing is enabled for the pharmacy (D-07). | S | T |
| FR-RSP-007 | The system shall store at most one current response per (request line, pharmacy) (INV-05). A concurrent second submission is rejected and the first answer is shown. | M | T |
| FR-RSP-008 | The system shall treat Telegram callbacks idempotently: replaying the same callback does not create or change a response. | M | T |
| FR-RSP-009 | The system shall notify the patient of each positive response (FR-NOT-020). Negative responses are counted but not notified. | M | T |
| FR-RSP-010 | The system shall reject responses from staff whose pharmacy is not in E for the request. | M | T |
| FR-RSP-011 | The system shall let staff amend their pharmacy's response to a line while the request is `OPEN`, its broadcast to them is not closed, and the line has no active reservation at that pharmacy (INV-07). | S | T |
| FR-RSP-012 | The system shall keep amended responses as history (superseded versions with timestamps). | S | T |
| FR-RSP-013 | The system shall notify the patient when a positive or `UNLISTED` response is amended to negative, and remove it from the list. | S | T |
| FR-RSP-014 | The system shall show staff a typed name marked as typed by the patient and not in the catalogue, and accept for it exactly one of: `ALTERNATIVE`, with a catalogue product that the staff member chooses (active, not controlled, not recalled) and a quantity from 1 to the requested one; `UNLISTED` ("we have it, but it is not in the list"), which asks the patient to phone or visit and cannot be reserved; `UNAVAILABLE`; `NOT_ASKABLE` ("cannot be asked for here"), which counts as not available for this pharmacy, is not shown to the patient as a reason, and is reported to the administrator (FR-CAT-021). `ALTERNATIVE` and `UNLISTED` notify the patient and count towards `P-11`. | M | T |
| FR-RSP-015 | The system shall let any active staff member search the requests that were sent to their pharmacy in the last `P-71` days and are closed on its dashboard (FR-REQ-043), by the whole request reference or by medicine: a medicine of the list as in FR-CAT-010, whether the patient asked for it or the pharmacy offered it, or a typed name while its text is kept (`P-69`). They can filter by the pharmacy's own answer: had it, did not have it, or not answered. When they search for a medicine, the filter applies to that medicine. Each result shows the medicines, the quantities, the reference, the time it was sent and that answer, and nothing about the patient (INV-03). No total is shown. A reference that is unknown, too old, still open or was not sent to this pharmacy gives the same result: nothing found. The result depends only on the pharmacy's own answers and on what its dashboard calls closed, never on the state of the request or on a reservation. | S | T |
| FR-RSP-020 | The system shall show the patient live updates of positive responses without a manual refresh (push or polling ≤ 5 s). | M | T |
| FR-RSP-021 | The system shall show per pharmacy: trade name, address, distance from cell centre, open-now status and closing time, public phone number, map link, per-line status, alternative product details including prescription status, and price if shared. | M | D |
| FR-RSP-022 | The system shall sort positive responses by number of lines covered (descending), then by distance (ascending). | M | T |
| FR-RSP-023 | The system shall show aggregate progress: pharmacies notified, answered, positive. | M | T |
| FR-RSP-024 | The system shall show at most `P-11` positive responses to the patient (the best by FR-RSP-022) (FR-ABU-010). | M | T |
| FR-RSP-025 | The system shall mark a response "closed now" when the pharmacy closes, and disallow reservations there. | M | T |
| FR-RSP-026 | The system shall indicate lines already reserved elsewhere as non-selectable in other pharmacies' entries. | M | T |

### 5.6 Reservations and pickup (RES)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-RES-001 | The system shall let the patient create a reservation at one pharmacy for a selection of lines with positive responses from that pharmacy. | M | T |
| FR-RES-002 | The system shall require reserved quantity per line ≥ 1 and ≤ the quantity in the pharmacy's current response (INV-05). | M | T |
| FR-RES-003 | The system shall require explicit patient acceptance for lines answered `ALTERNATIVE` (for a typed name, that is the product the pharmacist has chosen, shown with its prescription status), and record the accepted product on the reservation line. | M | T |
| FR-RES-004 | The system shall guarantee that each request line has at most one reservation in an active state (`PENDING_CONFIRMATION` or `CONFIRMED`) or `COLLECTED` (INV-04), using an atomic check-and-set. | M | T |
| FR-RES-005 | The system shall generate a pickup code of `P-42` characters from an unambiguous alphabet (no 0/O, 1/I/L), unique among the pharmacy's active reservations, plus a QR encoding of it (INV-15). | M | T |
| FR-RES-006 | The system shall create the reservation in `PENDING_CONFIRMATION`, set `confirm_by = created_at + P-22`, and alert the pharmacy. | M | T |
| FR-RES-007 | The system shall let staff confirm (`CONFIRMED`) or decline (`DECLINED`, with reason: out of stock / cannot hold / other) a pending reservation. | M | T |
| FR-RES-008 | On confirmation, the system shall set `expires_at = confirmed_at + P-04`. This value is never recomputed if `P-04` changes later (INV-06). | M | T |
| FR-RES-009 | On decline, the system shall set the pharmacy's response for those lines to `UNAVAILABLE`, release the lines, and notify the patient with remaining alternatives. | M | T |
| FR-RES-010 | At `confirm_by` without action, the system shall set the reservation to `LAPSED`, release the lines, and notify both parties (see FR-REQ-045). | M | T |
| FR-RES-011 | The system shall show the patient the reservation status, pharmacy details, the pickup code and QR, and a countdown to `confirm_by` or `expires_at`. | M | T |
| FR-RES-012 | The system shall prevent a patient from holding more than `P-09` active reservations across all requests. | M | T |
| FR-RES-013 | The system shall let staff extend a confirmed reservation once by up to `P-43` minutes, on patient request by phone or at their own initiative. | C | T |
| FR-RES-014 | The system shall remind the patient `P-44` minutes before `expires_at`. | S | T |
| FR-RES-015 | At `expires_at`, the system shall set a `CONFIRMED` reservation to `EXPIRED`, release the lines (FR-REQ-041), and notify both parties. | M | T |
| FR-RES-016 | The system shall count expired reservations against the patient's no-show record (FR-ABU-020). | M | T |
| FR-RES-017 | The system shall let the patient cancel a `PENDING_CONFIRMATION` or `CONFIRMED` reservation at any time before collection (`CANCELLED_BY_PATIENT`), notifying the pharmacy immediately. | M | T |
| FR-RES-018 | The system shall let staff of the reserving pharmacy look up a `CONFIRMED` reservation by pickup code (typed, QR scan, or bot command `/pickup <code>`). | M | T |
| FR-RES-019 | The system shall let staff record collection with a collected quantity per line between 0 and the reserved quantity, at least one line > 0. The reservation becomes `COLLECTED` and its pickup code is invalidated (INV-15). | M | T |
| FR-RES-020 | The system shall let staff cancel a `CONFIRMED` reservation (`CANCELLED_BY_PHARMACY`) with a mandatory reason, notify the patient immediately with the remaining positive responses, reopening the request if needed (FR-REQ-045), and count it as a *broken* reservation in pharmacy metrics. | M | T |
| FR-RES-021 | The system shall throttle pickup-code lookups to `P-27` failed attempts per staff member per 15 minutes. | M | T |
| FR-RES-022 | The system shall let staff record that a confirmed reservation was not dispensed on professional grounds (DR-17), with a reason category (prescription missing/invalid, clinical concern, other), setting it to `NOT_DISPENSED`, releasing the lines, and excluding it from reliability metrics. | M | T |
| FR-RES-023 | The system shall let staff record "patient took nothing" at pickup, setting the reservation to `CANCELLED_BY_PATIENT`. | M | T |
| FR-RES-024 | Before staff confirm a reservation, the system shall show them how many packs of the same product their pharmacy already holds in other `CONFIRMED` reservations, so that one pack is not promised twice. Only that pharmacy sees the number, and it is not stored as stock. | M | T |

### 5.7 Notifications (NOT)

The staff dashboard with Web Push is always on. Requirements that name Telegram apply only while the Telegram channel is enabled (FR-ADM-030) and the pharmacy has linked it (D-02).

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-NOT-001 | The system shall deliver each broadcast to every pharmacy in E on its staff dashboard and by Web Push to the devices its staff have subscribed. If Telegram is enabled and linked, it also delivers to the linked group, if any, and to at most `P-59` linked staff personal chats chosen by the owner. An answer given in any channel counts for all. | M | T |
| FR-NOT-002 | The system shall render Telegram broadcast messages following Appendix C. Standard mode: product, strength, form, quantity per line, distance band, urgent flag, time remaining, response buttons. Minimal mode: reference, line count, distance band and a dashboard link. | S | T, I |
| FR-NOT-003 | The system shall never include patient phone number, name, account ID or exact coordinates in any third-party channel message (INV-20). | M | T, I |
| FR-NOT-004 | When one staff member responds, the system shall update the request on every dashboard, alert and Telegram message of that pharmacy to show the response and remove the buttons. | M | T |
| FR-NOT-005 | The system shall send reservation alerts, on every channel of the pharmacy, with **Set aside** / **Can't hold** controls and the last 2 characters of the pickup code. | M | T |
| FR-NOT-006 | While Telegram is enabled, the system shall support bot commands: `/start <token>`, `/status`, `/pause <minutes>`, `/resume`, `/pickup <code>`, `/pending` (list open broadcasts and pending reservations), `/help`, `/lang`. | S | T |
| FR-NOT-007 | The system shall reject bot commands and callbacks from Telegram users who are not linked active staff, replying with linking instructions only. | M | T |
| FR-NOT-008 | The system shall send bot messages in the staff member's chosen language, or the pharmacy default for groups. | S | T |
| FR-NOT-010 | The system shall make every broadcast and reservation alert available on the staff dashboard, updated live, regardless of the delivery outcome in any other channel. | M | T |
| FR-NOT-011 | The system shall record the delivery outcome per message (queued, sent, failed with error, edited). | M | T |
| FR-NOT-012 | The system shall retry failed Web Push and Telegram sends with exponential back-off, up to `P-45` attempts and only within the request's lifetime, honouring rate-limit responses. | M | T |
| FR-NOT-013 | The system shall detect a target that permanently fails (push subscription expired, bot blocked, chat deleted), mark it broken, and notify the owner on the dashboard. | M | T |
| FR-NOT-014 | The system shall let each staff member subscribe any of their devices to push alerts after installing or opening the staff dashboard, send a test alert at once, and show per device whether it arrived. A device belongs to the account of the person and gets the alerts of every pharmacy at which they work at that moment (CR-37). The subscription outlives the sign-in session, but an alert to a device without a valid session names no medicine. On iOS this requires iOS 16.4+ and a Home Screen install (OE-01). | M | T |
| FR-NOT-015 | The system shall treat a notification target as *working* only on evidence that alerts arrive: a push device that returned a delivery receipt, or a Telegram target in which linked staff acted, within the last `P-61` hours. At each opening time it shall send a check alert, which a push device confirms by itself and a Telegram target confirms with one tap. A successful send is not evidence, because a blocked app accepts messages that nobody sees. | M | T |
| FR-NOT-016 | Until a reservation alert is confirmed, declined or lapses, the system shall repeat it every `P-67` minutes, with sound on connected dashboards where the browser permits it. | M | T |
| FR-NOT-020 | The system shall notify patients by Web Push (if subscribed) and in-app of: first and subsequent positive responses (coalesced to at most one push per `P-46` seconds per request), reservation confirmed/declined/lapsed/cancelled by pharmacy, expiry reminders and expiry. On iOS, Web Push requires iOS 16.4+ and a Home Screen install (OE-01). | M | T |
| FR-NOT-021 | Patient push notification text shall not include medicine names on the lock screen when the patient enables "discreet notifications". | S | T |
| FR-NOT-022 | The system shall send patients nothing by SMS or WhatsApp except OTPs in R1. | M | I |
| FR-NOT-030 | The system shall cap individual broadcast alerts per pharmacy, counted once per request across channels, at `P-12` per rolling hour. Beyond the cap, it shall deliver a digest every `P-47` minutes listing the new open requests with one-tap response links. | S | T |
| FR-NOT-031 | The system shall exempt reservation alerts and reservation-related messages from caps and digests. | M | T |
| FR-NOT-032 | The system shall discard a pending broadcast send or retry if, at send time, the request is no longer `OPEN` or the pharmacy is no longer open or is paused. | M | T |
| FR-NOT-033 | The system should let each staff member mute broadcast alerts on their own devices and chats while still receiving reservation alerts. | S | T |

### 5.8 Near-expiry redistribution (B2B)

All B2B requirements apply only while the B2B feature flag is on (FR-ADM-030). Only Pharmacist and Owner roles of `VERIFIED` pharmacies may use them.

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-B2B-001 | The system shall let a pharmacist create a listing with: product, batch/lot number, expiry month and year, quantity (packs, integer ≥ 1), unit price in IQD or "negotiable", storage condition, and an optional note ≤ `P-40` characters. | S | T |
| FR-B2B-002 | The system shall interpret an expiry given as month/year as the last day of that month (DR-07). | S | T |
| FR-B2B-003 | The system shall accept a listing only if the remaining shelf life at creation is ≥ `P-14` days and ≤ `P-13` days (INV-10). | S | T |
| FR-B2B-004 | The system shall reject listings of controlled or recalled products or recalled batches (INV-09, INV-19). | S | T |
| FR-B2B-005 | For cold-chain products, the system shall require the seller to confirm that storage at 2–8 °C has been continuous, and shall display a cold-chain badge. | S | T |
| FR-B2B-006 | The system shall let the seller edit price, quantity (not below committed quantity) and note of an `ACTIVE` listing, and withdraw it. Product, batch and expiry are immutable after publication. | S | T |
| FR-B2B-007 | The system shall automatically move a listing to `EXPIRED` when the remaining shelf life drops below `P-14` days, cancelling open `PROPOSED` offers. | S | T |
| FR-B2B-008 | The system shall reject notes containing phone numbers, URLs, e-mail addresses, Telegram handles or the pharmacy's own names (anonymity rule, INV-13). | S | T |
| FR-B2B-009 | The system shall limit each pharmacy to `P-48` active listings. | C | T |
| FR-B2B-010 | The system shall let the seller see the offers on their listing, with buyer shown anonymously (district, reliability tier) until acceptance. | S | T |
| FR-B2B-011 | The system shall let the seller attach up to `P-49` photos showing the pack and expiry, with EXIF metadata stripped. | C | T |
| FR-B2B-012 | The system shall prevent a pharmacy from viewing its own listings in the marketplace view or making offers on them. | S | T |
| FR-B2B-020 | The system shall show listings to verified pharmacies whose location is within `P-50` km of the seller. Each listing shows: product, expiry, quantity available, price, storage badge, seller district, reliability tier, and days left. | S | T |
| FR-B2B-021 | The system shall not reveal the seller's name, address, phone number, exact location or staff names before an offer is accepted (INV-13). | S | T, I |
| FR-B2B-022 | The system shall let buyers filter listings by product or equivalence group, distance band, and minimum remaining shelf life, and sort by expiry, price or distance. | S | T |
| FR-B2B-023 | The system shall let a buyer make an offer for a quantity between 1 and the available quantity, with an optional counter-price, creating an offer in `PROPOSED` with `respond_by = now + P-15`. | S | T |
| FR-B2B-024 | The system shall allow at most one `PROPOSED` offer per (listing, buyer pharmacy). | S | T |
| FR-B2B-025 | The system shall let the seller accept or decline a `PROPOSED` offer. Acceptance atomically decrements available quantity and increments committed quantity, and fails if available quantity is insufficient (INV-12). | S | T |
| FR-B2B-026 | On acceptance, the system shall reveal to both parties the counterpart's trade name, address, map location and nominated contact phone, and set `handover_by = accepted_at + P-16`. | S | T |
| FR-B2B-027 | The system shall let the buyer withdraw a `PROPOSED` offer. | S | T |
| FR-B2B-028 | The system shall set unanswered offers to `LAPSED` at `respond_by`. | S | T |
| FR-B2B-029 | The system shall let either party cancel an `ACCEPTED` offer before handover with a reason. The committed quantity always returns to the listing's available quantity (INV-12). If the listing has ended (`WITHDRAWN`, `EXPIRED`), that quantity cannot be offered again. | S | T |
| FR-B2B-030 | The system shall let each party confirm handover of an `ACCEPTED` offer, with the actually transferred quantity (≤ committed). When both have confirmed, the offer becomes `COMPLETED`. Any shortfall returns to available. | S | T |
| FR-B2B-031 | If only one party has confirmed at `handover_by`, the system shall set the offer to `DISPUTED` and notify administrators. | S | T |
| FR-B2B-032 | The system shall record redistribution metrics per completed offer: product, quantity, remaining shelf life at transfer, agreed price, and the distance band between parties. | S | T |
| FR-B2B-033 | The system shall show a disclaimer on acceptance that payment, invoicing and legal compliance of the transfer are the parties' responsibility (C-04, DR-10). | S | I |
| FR-B2B-034 | The system shall let parties rate a completed deal (on time / as described: yes/no). These feed the reliability tier. | C | T |
| FR-B2B-035 | The system shall let administrators resolve a `DISPUTED` offer by setting the transferred quantity (0 … committed) with a recorded reason, moving it to `RESOLVED` and updating listing quantities (INV-12). | S | T |
| FR-B2B-040 | The system shall let a pharmacist post a *wanted* request for a product and quantity to verified pharmacies within `P-50` km, valid for `P-51` hours. | C | T |
| FR-B2B-041 | The system shall deliver wanted posts to recipients through the same channels and caps as patient broadcasts, labelled "Pharmacy request". | C | T |
| FR-B2B-042 | The system shall let recipients answer "can supply" with quantity and optional price. Both identities stay hidden until the requester accepts an answer. | C | T |
| FR-B2B-043 | The system shall apply the offer lifecycle (accept, handover, complete) to accepted wanted answers. | C | T |
| FR-B2B-044 | The system shall limit wanted posts to `P-52` per pharmacy per day. | C | T |

### 5.9 Abuse and leakage controls (ABU)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-ABU-001 | The system shall limit each patient to `P-06` submitted requests per rolling 24 h (`P-06s` for staff-linked accounts). | M | T |
| FR-ABU-002 | The system shall limit each patient to `P-07` requests in `OPEN` or `SATISFIED` state at once. A request reopened after a failed hold (FR-REQ-045) does not count. | M | T |
| FR-ABU-003 | The system shall reject a new request whose products, typed names and location cell duplicate one submitted by the same patient within `P-08` minutes, offering the existing request instead. | M | T |
| FR-ABU-004 | The system shall limit distinct products and typed names requested per patient to `P-53` per rolling 7 days. | S | T |
| FR-ABU-005 | The system shall limit the number of distinct location cells a patient uses to `P-54` per rolling 24 h. | S | T |
| FR-ABU-006 | The system shall apply all limits per device fingerprint as well as per account where available, without storing the fingerprint beyond `P-18c` days. | C | T |
| FR-ABU-010 | The system shall cap positive responses visible to a patient per request at `P-11` (FR-RSP-024). | M | T |
| FR-ABU-011 | The system shall never expose pharmacy responses to anyone other than the requesting patient and the responding pharmacy, and shall never expose any pharmacy's quantity on hand (only "available / partial n / alternative / unavailable" relative to the request). | M | T, I |
| FR-ABU-012 | The system shall not provide any API, export or view that lists which pharmacies hold a given product, except the per-request response list to its own patient and pseudonymised research exports (FR-RSH-012). | M | I |
| FR-ABU-020 | The system shall restrict a patient from creating requests for `P-10b` days after `P-10a` expired reservations (confirmed holds the patient did not collect, FR-RES-016) within 30 days, with an explanation and the restriction end date. | S | T |
| FR-ABU-021 | The system shall automatically flag accounts for review on: hitting quotas on `P-55` consecutive days, staff-linked status with more than `P-56` requests per week, or `P-57` reports from distinct pharmacies within 7 days. | S | T |
| FR-ABU-030 | The system shall let a patient report a pharmacy for a reservation or response (categories: said available but was not, refused to honour reservation, rude/other) with optional text. | S | T |
| FR-ABU-031 | The system shall let staff report a request (categories: suspected probing, suspected drug-seeking, other) without seeing the patient's identity. | S | T |
| FR-ABU-032 | The system shall present reports and flags to administrators in a queue showing the reported entity's history (pseudonymous for patients). | S | T |
| FR-ABU-033 | The system shall let administrators warn, restrict (time-boxed) or suspend patients, and warn or suspend pharmacies, with a mandatory reason recorded in the audit log. | S | T |
| FR-ABU-034 | The system shall notify the sanctioned party of the sanction, its reason category and its end date. | S | T |
| FR-ABU-040 | The system shall let administrators lift sanctions early with a recorded reason. | S | T |

### 5.10 Administration (ADM)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-ADM-001 | The system shall provide administrators a verification queue of `PENDING` and `PENDING_CHANGE` pharmacies ordered by submission time. | M | T |
| FR-ADM-002 | The system shall let administrators view registration data and documents and approve, reject (reason mandatory) or request more information. | M | T |
| FR-ADM-003 | The system shall prevent an administrator from approving a pharmacy that they registered or in which they hold a staff role (separation of duties). | S | T |
| FR-ADM-004 | The system shall let administrators suspend and reinstate pharmacies (reason mandatory). Suspension, by an administrator or because the licence expired (FR-PHA-009), immediately removes the pharmacy from eligibility, withdraws its listings, cancels its `PROPOSED` offers, and cancels its pending and confirmed reservations, telling each patient not to go to that pharmacy and reopening the request (FR-REQ-045). | M | T |
| FR-ADM-005 | The system shall let administrators view any pharmacy's profile, staff list and metrics. | M | T |
| FR-ADM-006 | The system shall let administrators search patients only by phone number or pseudonymous ID. Request contents shown to administrators are limited to the 30 days needed for abuse handling. | S | T |
| FR-ADM-007 | The system shall let administrators manage administrator and researcher accounts. Creating an administrator requires an existing administrator plus TOTP re-authentication. | M | T |
| FR-ADM-008 | The system shall show administrators an operations dashboard: open requests, broadcasts in the last hour, notification failures, verification queue length, open reports. | S | D |
| FR-ADM-020 | The system shall let administrators view and change configuration parameters (Appendix B). Each change must be within the parameter's allowed range. | M | T |
| FR-ADM-021 | The system shall apply parameter changes only to entities created after the change, except where Appendix B marks the parameter as *live* (INV-06). | M | T |
| FR-ADM-022 | The system shall record every parameter change with old value, new value, administrator, reason and timestamp. | M | T |
| FR-ADM-023 | The system shall let administrators edit the service area polygon (`P-39`) on a map. | S | T |
| FR-ADM-024 | The system shall let administrators set the emergency contact text and number shown to patients (`P-41`) per language. | M | T |
| FR-ADM-025 | The system shall let administrators publish a short announcement banner to patients and/or staff with start and end times. | C | T |
| FR-ADM-030 | The system shall provide feature flags at least for: the Telegram channel, B2B listings, wanted posts, price sharing, "any brand" lines, and study mode. Turning B2B off hides B2B functions and freezes (not deletes) existing listings and offers. | M | T |
| FR-ADM-040 | The system shall let administrators record a recall for a product (all batches) or a product + batch number, with authority, reference and date. | S | T |
| FR-ADM-041 | On recording a recall, the system shall withdraw affected listings, cancel their `PROPOSED` and `ACCEPTED` offers, and notify affected sellers and buyers, including buyers of completed transfers (DR-10). | S | T |
| FR-ADM-042 | On a whole-product recall, the system shall hide the product from patient search and new requests and refuse new reservations for it. Open requests for it stay open for their other lines, with a warning displayed to responding staff. | M | T |
| FR-ADM-043 | The system shall reject new listings for recalled batches (INV-19). | S | T |
| FR-ADM-044 | On any recall, the system shall warn the staff of every pharmacy holding an active reservation for the product, require them to acknowledge the recall (and check the batch) before they can mark it collected, and warn the patient. While a whole-product recall is in force, the product shall stay at the pharmacy with a collected quantity of 0. The other lines of the reservation can be collected; without one, the reservation cannot be marked collected (CR-40). On a whole-product recall it shall also notify patients who collected the product through Dawa in the last `P-18a` days. | M | T |

### 5.11 Audit (AUD)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-AUD-001 | The system shall write an audit record for every state transition of Request, Reservation, Listing, Offer and Pharmacy, and for every authentication event, role change, sanction, parameter change, recall, data export and account deletion (INV-14). | M | T |
| FR-AUD-002 | Each audit record shall contain: timestamp (UTC), actor type and pseudonymous actor ID, acting pharmacy (if any), channel, action, entity type and ID, before/after state, and request correlation ID. For patients, the actor ID is a keyed pseudonym whose key changes daily, and the patient's account ID never appears, also not as the entity ID (FR-AUD-007). | M | I |
| FR-AUD-003 | The system shall make audit records append-only for every application role, including administrators. Only a separate retention role may delete records, and only those older than `P-18d`. | M | T, I |
| FR-AUD-004 | The system shall protect audit integrity with hash chaining (each record includes the hash of its predecessor) and provide a verification routine. | S | T |
| FR-AUD-005 | The system shall let administrators search the audit log by time range, actor, entity and action, and export results (the export itself being audited). | M | T |
| FR-AUD-006 | The system shall retain audit records for `P-18d` and not store medicine names in audit records for patient actions; references to request IDs are used instead. | M | I |
| FR-AUD-007 | The system shall destroy each daily patient-pseudonym key `P-19` days after its day, so that audit records older than that can no longer be linked to a patient account by anyone, including the operator. The records and their hash chain stay unchanged. | M | T, I |

### 5.12 Research support (RSH)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| FR-RSH-001 | When study mode is on, the system shall present study information and an opt-in consent choice on first sign-in and in settings, separately from the terms of service. | M | T |
| FR-RSH-002 | The system shall let participants withdraw consent at any time, after which their future events are excluded and past events are excluded from subsequent exports. | M | T |
| FR-RSH-003 | The system shall record the consent version and timestamps of consent and withdrawal. | M | T |
| FR-RSH-004 | The system shall obtain pharmacy-level participation consent from the owner, separately from registration. | M | T |
| FR-RSH-010 | The system shall let researchers export events for a time range: request opened/expanded/closed, broadcast sent, response (status, latency), reservation transitions with timestamps, offer transitions, notification delivery outcomes. | M | T |
| FR-RSH-011 | Exports shall replace patient and staff identifiers with per-export pseudonyms (keyed hash with a per-export salt), and replace pharmacies with stable study codes. | M | T, I |
| FR-RSH-012 | Exports shall contain product equivalence group and ATC code but not brand where the researcher chooses "coarse product" mode, and shall contain distance bands, not locations. | S | T |
| FR-RSH-013 | Exports shall include only consenting patients and participating pharmacies. | M | T |
| FR-RSH-014 | The system shall produce exports as CSV and JSON with a data dictionary and an export manifest (parameters in force, software version, row counts). | S | T |
| FR-RSH-015 | Researchers shall have no access to the live operational UI or to unpseudonymised data. | M | T |
| FR-RSH-020 | The system shall provide a leakage evaluation tool that runs, offline on an isolated copy or synthetic data, configurable adversary strategies (e.g., repeated single-product probing from cells near a target). | S | D |
| FR-RSH-021 | The tool shall report, per strategy and parameter setting, the fraction of a target pharmacy's (simulated) stock correctly inferred versus the number of queries. | S | T |
| FR-RSH-022 | The tool shall accept the system's abuse-control parameters as inputs so that settings can be compared. | S | T |
| FR-RSH-023 | The tool shall never run against the production database. | M | I |
| FR-RSH-030 | The system shall provide an aggregate metrics view (daily counts, medians, rates) to researchers and administrators, with cells of fewer than `P-58` units suppressed. | S | T |

### 5.13 Permission matrix

✓ = permitted · O = own records only · P = own pharmacy only · — = denied.

| Capability | Patient | Assistant | Pharmacist | Owner | Admin | Researcher |
|---|---|---|---|---|---|---|
| Create / manage requests and reservations | O | — | — | — | — | — |
| Respond to broadcasts, search closed ones, confirm / verify pickup / cancel reservations | — | P | P | P | — | — |
| Pause / resume pharmacy | — | P | P | P | — | — |
| Manage own alert devices and Telegram link | — | ✓ | ✓ | ✓ | — | — |
| Edit pharmacy profile, hours, settings | — | — | — | P | — | — |
| Manage staff, including second-factor re-enrolment | — | — | — | P | ✓ | — |
| Invite patients, owners and administrators (FR-ACC-025) | — | — | — | — | ✓ | — |
| View pharmacy metrics | — | — | P | P | ✓ | aggregate |
| B2B listings, offers, wanted posts | — | — | P | P | view | — |
| Report request / pharmacy | O | P | P | P | — | — |
| Verify / suspend pharmacies, sanctions, ownership recovery (FR-PHA-039, two administrators) | — | — | — | — | ✓ | — |
| Catalogue management | — | suggest | suggest | suggest | ✓ | — |
| Configuration, flags, recalls | — | — | — | — | ✓ | — |
| Audit log | — | — | — | — | ✓ | — |
| Research export, leakage tool | — | — | — | — | — | ✓ |

---

## 6. Domain requirements

Domain requirements come from the application domain of community pharmacy practice, medicine supply and the pilot jurisdiction (Sommerville §4.1.3). Items marked **(TBC)** depend on regulation that must be confirmed with the competent health authority and pharmacists' syndicate of the pilot region before the pilot (TBD-01). For the Sulaymaniyah pilot these are the Kurdistan Region's health authority and pharmacists' syndicate, which are separate from the federal Iraqi bodies. In those cases the requirement states the conservative behaviour.

| ID | Domain requirement | Rationale | Pri | Ver |
|---|---|---|---|---|
| DR-01 | Only pharmacies holding a valid pharmacy licence, with a responsible pharmacist registered with the pharmacists' syndicate, shall participate. Verification evidence shall be checked by a human administrator before activation. **(TBC: exact licence fields and issuing authorities in Sulaymaniyah governorate.)** | Legal practice of pharmacy | M | I, T |
| DR-02 | The system shall not sell, order, dispense or arrange delivery of medicines. It conveys availability information and records a pharmacy's voluntary hold. Every sale and dispensing happens in person at the pharmacy under the pharmacist's professional responsibility. | Keeps the system outside regulated online sale | M | I |
| DR-03 | A reservation shall not waive any prescription requirement. Prescription-only (Rx) products shall be labelled as such to patients, and the patient shall be told that a valid prescription must be presented at pickup. | Dispensing law; patient safety | M | T |
| DR-04 | Narcotic, psychotropic and other controlled medicines on the national control schedules shall be excluded from patient requests, typed names, alternatives, B2B listings and wanted posts. The controlled list is maintained by administrators from the official schedules. Products that the health authority restricts by instruction without formally scheduling them (for example pregabalin, where restricted) are also flagged controlled, on the advice of pilot pharmacists. **(TBC: source schedule and restriction instructions.)** | Diversion and drug-seeking risk; special legal regimes | M | T |
| DR-05 | Pharmacies shall communicate with patients only in reply to an explicit patient request. The system shall provide no promotional push, paid ranking or advertising channel. **(TBC: pharmacy advertising rules.)** | Health-professional advertising restrictions; trust | M | I |
| DR-06 | An *alternative* offered by a pharmacy shall be a therapeutic equivalent: same active ingredient(s), same strength per ingredient, same dosage form and same route as the requested product. | Patient safety; the system makes no clinical judgement | M | T |
| DR-06b | Products flagged *narrow therapeutic index / no brand switching* (e.g., certain antiepileptics, levothyroxine, warfarin, ciclosporin — the list is clinician-maintained) shall show a warning on any alternative, advising the patient to consult the prescriber or pharmacist before switching brands. | Brand switching can be clinically significant for these drugs | S | T |
| DR-07 | An expiry date printed as month/year shall be interpreted as valid through the last day of that month. A full date shall be interpreted as valid through the end of that day (pilot time zone). | Labelling convention | S | T |
| DR-08 | A *near-expiry* listing shall have remaining shelf life between `P-14` (minimum, to leave the buyer time to dispense) and `P-13` (maximum, otherwise not "near-expiry") days at listing time. | Domain definition; prevents dumping expired or long-dated stock | S | T |
| DR-09 | Cold-chain (2–8 °C) products shall be identified in the catalogue. B2B listings of such products require seller attestation of continuous cold storage and show a badge, and the deal screen reminds both parties to transport in a validated cold box. | Product integrity | S | T |
| DR-10 | For every completed B2B transfer, the system shall retain the product, batch number, expiry, quantity and the two pharmacies, so that a later batch recall can reach the buyer (FR-ADM-041). Invoicing and legal compliance of the transfer remain the parties' responsibility. **(TBC: whether inter-pharmacy transfer of near-expiry stock is permitted and what documentation is required.)** | Traceability; recall effectiveness | S | T |
| DR-11 | The system shall support the *duty pharmacy* practice: pharmacies assigned to night, holiday or Friday duty can be open outside regular hours, and only open or on-duty pharmacies are notified. | Local practice of rotating out-of-hours duty | M | T |
| DR-12 | The system shall state that it is not an emergency service and display the configured emergency number before each request is submitted and on the home screen. | Safety; liability | M | T |
| DR-13 | Medicines shall be identified to the level at which they are dispensed: brand, strength, dosage form and pack. Patients shall also be able to search by generic name, because brands vary across importers. A typed name (FR-REQ-017) does not identify a medicine: only the product that the pharmacist chooses for it does, and only that can be reserved. | Brand-dominated, multi-importer market | M | T |
| DR-14 | Prices shall be in Iraqi dinars (IQD) as integers (no fractional units). Where a price is shown, it shall be labelled as indicative and set by the pharmacy. **(TBC: official prices. Medicines in the Kurdistan Region carry an official price sticker. If a legal maximum applies, the system shall not show or accept a higher price, in responses or B2B listings; until this is confirmed, price sharing stays off.)** | Local currency practice; price regulation | S | T |
| DR-15 | Quantities shall be expressed in whole packs (box, bottle, pen, tube, vial) of the selected product in R1. **(TBD-06: partial packs / strips.)** | Avoids unit-conversion errors | M | T |
| DR-16 | A patient's medicine need shall be treated as health data (special-category personal data). It shall be minimised, protected (NFR-PRIV) and never linked to the patient's identity in any view available to pharmacies or third parties. | Health privacy | M | I, T |
| DR-17 | Pharmacist professional judgement prevails. A pharmacist may refuse to dispense a reserved item at pickup (e.g., invalid prescription, clinical concern). The system shall record such outcomes as "not dispensed – professional decision" without penalising the pharmacy's reliability metrics. | Professional autonomy and duty of care | M | T |
| DR-18 | The system shall comply with recalls issued by the competent authority. Recalled products or batches shall be removed from B2B trade promptly, and staff shall be warned when responding to requests for recalled products. | Patient safety | S | T |
| DR-19 | The user interface shall be available in Arabic and Kurdish (Sorani), the official languages in the pilot area, and in English. | Accessibility; official languages | M | T |
| DR-20 | The pharmacy, not the platform, is responsible for the accuracy of its responses and holds. The terms of use accepted at registration shall state this, and the responsibility shall be reflected in the reporting and sanction process (FR-ABU-030…034). | Allocation of responsibility | M | I |
| DR-21 | Patients shall be 18 or over. They may request a medicine for a child or another person. The system shall tell them that the pharmacist will need to know who the medicine is for, and shall not ask for or store that information itself (D-10). | Consent of minors; dose and strength depend on the person | M | I, T |

### 6.1 Preliminary hazard analysis

Dawa gives no medical advice and dispenses nothing (DR-02), but wrong or late information about medicines can still harm people. This table is the first version of the hazard log required by NFR-SAF-01. A pharmacist must review it, rate each residual risk and add missing hazards before the pilot.

| ID | Hazard | Possible harm | Controls in this specification | Residual risk |
|---|---|---|---|---|
| H-01 | Catalogue error: wrong strength, form or equivalence group | Wrong medicine held or accepted as an alternative | DQ-02, DR-06, pharmacist review of catalogue entries (NFR-SAF-03); the pharmacist checks at the counter (DR-02) | To be rated |
| H-02 | A pharmacy says "available" but it is not | Treatment delayed by a wasted trip | Confirmation step (D-09), FR-RES-024, reopening after a failed hold (FR-REQ-045), reports (FR-ABU-030) | To be rated |
| H-03 | The user waits for Dawa in an emergency | Severe delay | DR-12 on the home screen and before each request; emergency number (TBD-11) | To be rated |
| H-04 | Brand switched for a narrow-therapeutic-index medicine | Loss of effect or toxicity | DR-06b warning, explicit acceptance (FR-RES-003), DR-17 | To be rated |
| H-05 | A recalled medicine is collected | Exposure to a defective product | FR-ADM-042, FR-ADM-044 | To be rated |
| H-06 | Medicine requested for a child in an adult strength | Overdose | DR-21 notice; dispensing by a pharmacist (DR-02, DR-17) | To be rated |
| H-07 | The service or its alerts fail, for example at night | Search delayed; the user does not know why | FR-NOT-015, NFR-AVL-01, NFR-OPR-03; the count of pharmacies notified is always shown | To be rated |
| H-08 | Translation error in a warning or product name | Wrong choice or missed warning | NFR-LOC-05 | To be rated |
| H-09 | Medicines collected from many pharmacies for misuse or resale | Dependence, diversion | DR-04, quotas (FR-ABU-001…005), staff reports (FR-ABU-031), DR-17 | To be rated |
| H-10 | A cold-chain product is traded after a temperature break (B2B) | Loss of effect | DR-09 | To be rated |
| H-11 | A typed name is misspelled, stands for another medicine than the pharmacist thinks, or gets a controlled medicine past the filter | Wrong medicine held; misuse | FR-REQ-017 (blocked names, limit `P-68`); FR-RSP-014 (the pharmacist chooses a listed product, the patient accepts it, otherwise no reservation; "cannot be asked for here"); the pharmacist checks at the counter (DR-02, DR-17) | To be rated |

---

## 7. Business rules, invariants and state models

### 7.1 Invariants

An **invariant** is a condition that must hold in every reachable system state. The system shall guarantee each invariant even under concurrent requests, retries and partial failures: through database constraints, transactions with appropriate isolation, or idempotency keys. The design document will name the enforcement mechanism for each. Every invariant shall be covered by at least one automated test (NFR-MNT-03).

| ID | Invariant | Enforced in |
|---|---|---|
| INV-01 | A broadcast for request *r* exists for pharmacy *p* only if, at the moment of broadcast, *p* was `VERIFIED`, not paused, open or on duty, had a working notification target (or dashboard-only mode), and lay within *r*'s radius at that time. | FR-REQ-020, FR-PHA-022 |
| INV-02 | For any request and pharmacy, at most one broadcast record exists, across all radius expansions. | FR-REQ-022, FR-REQ-031 |
| INV-03 | No pharmacy staff view, message or export reveals a patient's name, phone number, account identifier or coordinates. Pharmacies see only line items, a distance band, the request reference and (at pickup) the pickup code and optional first name. A typed medicine name is the patient's own text: it is filtered (FR-REQ-017), but a person's name in it cannot be recognised with certainty. | FR-RSP-004, FR-REQ-013, FR-REQ-017, FR-NOT-003 |
| INV-04 | Each request line has at most one reservation line whose reservation is in `PENDING_CONFIRMATION`, `CONFIRMED` or `COLLECTED`. | FR-RES-004 |
| INV-05 | For each (request line, pharmacy) there is at most one current response. Every reservation line's quantity is ≥ 1 and ≤ the quantity in the response it was created from. | FR-RSP-007, FR-RES-002 |
| INV-06 | Time-based limits (`expires_at`, `confirm_by`, `respond_by`, `handover_by`, hold durations) are fixed when the entity or transition is created, from parameter values in force at that moment. Later parameter changes do not alter them, except for parameters explicitly marked *live*. A deadline is extended only by FR-REQ-032, FR-REQ-045 and FR-RES-013. | FR-RES-008, FR-REQ-045, FR-ADM-021 |
| INV-07 | A response may be amended only while its request is `OPEN`, its broadcast to that pharmacy is not closed, and the line has no active reservation at the responding pharmacy. | FR-RSP-011 |
| INV-08 | Terminal states are final: requests `EXPIRED`, `CLOSED`, `CANCELLED`; reservations `COLLECTED`, `NOT_DISPENSED`, `EXPIRED`, `LAPSED`, `DECLINED`, `CANCELLED_BY_PATIENT`, `CANCELLED_BY_PHARMACY`; listings `SOLD_OUT`, `WITHDRAWN`, `EXPIRED`; offers `COMPLETED`, `DECLINED`, `LAPSED`, `CANCELLED`, `RESOLVED`; pharmacies `DEACTIVATED`; accounts `DELETED`. (`REJECTED` pharmacies may be resubmitted, see §7.3.6.) | §7.3 |
| INV-09 | No request line, response, reservation line, listing or wanted post references a product flagged controlled, and no typed name contains a name that was on the blocked list when it was entered. | FR-CAT-005, FR-REQ-017, DR-04 |
| INV-10 | Every `ACTIVE` or `FULLY_COMMITTED` listing has remaining shelf life ≥ `P-14` days. At creation it was ≤ `P-13` days. | FR-B2B-003, FR-B2B-007 |
| INV-11 | No interface exposes a pharmacy's stock quantity on hand, or the set of pharmacies holding a product, except a request's own positive or `UNLISTED` responses to its own patient (capped at `P-11`) and pseudonymised research exports. | FR-ABU-011, FR-ABU-012 |
| INV-12 | For every listing, in every state including terminal ones: `listed_qty = available_qty + committed_qty + transferred_qty`, with all three ≥ 0. Here `committed_qty` is the sum of quantities in `ACCEPTED` and `DISPUTED` offers and `transferred_qty` is the sum of transferred quantities in `COMPLETED` and `RESOLVED` offers. | FR-B2B-025, FR-B2B-029, FR-B2B-030, FR-B2B-035 |
| INV-13 | Before an offer is `ACCEPTED`, neither party can see the other's identity, address, contact details or staff. Listing and offer notes contain no contact data. | FR-B2B-008, FR-B2B-021 |
| INV-14 | Every state transition of the core entities produces exactly one audit record in the same transaction as the transition. | FR-AUD-001 |
| INV-15 | A pickup code is unique among the active reservations of its pharmacy, is valid only while its reservation is `CONFIRMED`, and can be redeemed at most once. | FR-RES-005, FR-RES-019 |
| INV-16 | Every pharmacy that is not `DEACTIVATED` has exactly one Owner. | FR-PHA-033 |
| INV-17 | A person account holds either the Patient role or staff roles, never both. A patient account whose verified phone number matches a staff account is flagged *staff-linked* and subject to `P-06s`. | FR-ACC-014, FR-ABU-001 |
| INV-18 | A licence number belongs to at most one pharmacy that is not `REJECTED` or `DEACTIVATED`. A pharmacy's licence number, legal name and map location change only through re-verification. | FR-PHA-003, FR-PHA-008 |
| INV-19 | No listing, offer or wanted post references a recalled product or recalled batch while in a non-terminal state. | FR-ADM-041, FR-ADM-043 |
| INV-20 | Messages sent through third-party channels (Telegram, Web Push payloads, WhatsApp, SMS) contain no patient identifier, contact data or coordinates. The only exception is the phone number to which an OTP is addressed. | FR-NOT-003 |
| INV-21 | Only `VERIFIED` pharmacies (including those in `PENDING_CHANGE`) can receive broadcasts, respond, confirm reservations, list, make offers or post wanted items. A pharmacy in any other state has no reservation in `PENDING_CONFIRMATION` or `CONFIRMED`. | FR-PHA-005, FR-ADM-004 |
| INV-22 | All persisted timestamps are in UTC. Opening-hour, duty and expiry-date evaluation uses the `Asia/Baghdad` calendar. | OE-05, FR-PHA-017 |
| INV-23 | All quantities are positive integers in pack units (zero is allowed only for collected/transferred quantities). Prices are non-negative integers in IQD. | FR-CAT-009, DR-14, DR-15 |
| INV-24 | A pharmacy cannot make an offer on, or answer a wanted post of, its own pharmacy. | FR-B2B-012 |
| INV-25 | A request's lines (products or typed names, and quantities) are immutable once the request leaves `DRAFT`. The only exception is that the text of a typed name is deleted after `P-69` days; the line then says that its text was deleted. | FR-REQ-001, FR-REQ-010 |
| INV-26 | A request's location cell never changes after `OPEN`. Its radius only increases, in steps of `P-02a`, at most `P-02b` times. | FR-REQ-030 |
| INV-27 | All lines of a reservation belong to the same request, and the reservation belongs to exactly one pharmacy that has a current positive response for each of those lines. | FR-RES-001 |
| INV-28 | A reservation can be created only at a pharmacy that is open (or on duty), and `VERIFIED`, at the time of creation. | FR-RSP-025 |
| INV-29 | A patient has at most `P-07` requests in `OPEN` or `SATISFIED`, not counting requests reopened under FR-REQ-045, and at most `P-09` reservations in `PENDING_CONFIRMATION` or `CONFIRMED`. | FR-ABU-002, FR-RES-012 |
| INV-30 | Requests from a patient are never broadcast to a pharmacy where a staff member shares that patient's verified phone number. | FR-REQ-023 |
| INV-31 | No stored record older than `P-19` days, in the operational database or the audit trail, can be linked to a patient account, except the account's own sanctions, consents and accepted terms. | FR-ACC-020, FR-AUD-007, §9.4 |

### 7.2 Derived business rules

| ID | Rule |
|---|---|
| BR-01 | A pharmacy's response to a line is *positive* if its status is `AVAILABLE`, `PARTIAL` or `ALTERNATIVE`. `UNLISTED` (FR-RSP-014) is not positive: nothing can be reserved with it. |
| BR-02 | A *broken* reservation is one cancelled by the pharmacy after confirmation (`CANCELLED_BY_PHARMACY`), excluding cancellations caused by suspension. `DECLINED` and `LAPSED` are recorded separately as *unconfirmed*. |
| BR-03 | Reservation honour rate = collected ÷ (collected + broken), over the window. `EXPIRED` (patient no-show), `CANCELLED_BY_PATIENT` and `NOT_DISPENSED` (DR-17) are excluded. |
| BR-04 | Response rate = broadcasts answered while the request was answerable (FR-REQ-044) ÷ broadcasts delivered (sent or visible on dashboard). |
| BR-05 | Response latency = time of the first response from the pharmacy minus time the broadcast was sent to its first target. |
| BR-06 | Discovery latency (RQ1) = time of the first positive response minus `opened_at`. |
| BR-07 | Remaining shelf life (days) = expiry date (DR-07) − current date in `Asia/Baghdad`. |
| BR-08 | Distance is great-circle distance between the patient's cell centre and the pharmacy's location, shown to staff only as a band (`P-20`). |

### 7.3 State models

Diagrams use Mermaid (rendered by GitHub). The transition tables are normative; the diagrams are illustrative.

#### 7.3.1 Request

```mermaid
stateDiagram-v2
    [*] --> DRAFT : create
    DRAFT --> OPEN : submit [valid ∧ quotas ok ∧ E ≠ ∅]
    DRAFT --> [*] : discard
    OPEN --> SATISFIED : every line actively reserved / collected
    SATISFIED --> OPEN : a reservation ends uncollected [now < expires_at]
    OPEN --> HOLDING : TTL ∧ active reservation
    SATISFIED --> HOLDING : TTL ∧ active reservation
    HOLDING --> OPEN : pharmacy fails the hold (FR-REQ-045)
    HOLDING --> CLOSED : last reservation ends otherwise ∨ patient closes
    OPEN --> CLOSED : patient closes ∨ (TTL ∧ ever reserved ∧ none active)
    SATISFIED --> CLOSED : patient closes ∨ (TTL ∧ none active)
    OPEN --> EXPIRED : TTL ∧ never reserved
    OPEN --> CANCELLED : patient cancels
    SATISFIED --> CANCELLED : patient cancels
    HOLDING --> CANCELLED : patient cancels
    CLOSED --> [*]
    EXPIRED --> [*]
    CANCELLED --> [*]
```

| From | Event | Guard | To | Actor | Effects |
|---|---|---|---|---|---|
| — | create | patient unrestricted | DRAFT | Patient | — |
| DRAFT | submit | FR-REQ-010 passes; E ≠ ∅ | OPEN | Patient | compute E; broadcasts; `expires_at` set; quota counted |
| DRAFT | submit | E = ∅ | DRAFT | Patient | offer expansion (FR-REQ-024) |
| OPEN | expand | expansions < `P-02b` | OPEN | Patient | broadcast to E′; extend TTL (FR-REQ-032) |
| OPEN | last line reserved | — | SATISFIED | System | broadcast messages unchanged (FR-REQ-043) |
| SATISFIED | reservation ends uncollected | now < `expires_at` | OPEN | System | lines reselectable; patient notified; if the pharmacy failed the hold, at least `P-63` minutes remain (FR-REQ-045) |
| OPEN / SATISFIED / HOLDING | close | — | CLOSED | Patient | broadcasts marked closed (C.5); active reservations continue |
| OPEN / SATISFIED / HOLDING | cancel | patient confirms | CANCELLED | Patient | active reservations → `CANCELLED_BY_PATIENT`; pharmacies notified |
| OPEN / SATISFIED | TTL | a reservation is pending or confirmed | HOLDING | Scheduler | broadcasts marked closed (C.5); no new responses or reservations |
| OPEN / SATISFIED | TTL | ever reserved, none pending or confirmed | CLOSED | Scheduler | broadcasts marked closed (C.5) |
| HOLDING | reservation `DECLINED`, `LAPSED` or `CANCELLED_BY_PHARMACY` | reopened fewer than `P-66` times | OPEN | System | `expires_at` = now + `P-63`; patient notified and shown remaining positive responses; broadcasts stay closed (FR-REQ-045) |
| HOLDING | last active reservation ends in any other way, or the reopening limit is reached | no reservation pending or confirmed | CLOSED | System | — |
| OPEN | TTL | never reserved | EXPIRED | Scheduler | broadcasts marked closed (C.5; same text as `CLOSED`) |

#### 7.3.2 Response (per request line × pharmacy)

```mermaid
stateDiagram-v2
    [*] --> NO_ANSWER : broadcast created
    NO_ANSWER --> AVAILABLE
    NO_ANSWER --> PARTIAL
    NO_ANSWER --> ALTERNATIVE
    NO_ANSWER --> UNAVAILABLE
    AVAILABLE --> UNAVAILABLE : amend ∨ reservation declined
    PARTIAL --> UNAVAILABLE : amend ∨ reservation declined
    ALTERNATIVE --> UNAVAILABLE : amend ∨ reservation declined
    UNAVAILABLE --> AVAILABLE : amend
    UNAVAILABLE --> PARTIAL : amend
    UNAVAILABLE --> ALTERNATIVE : amend
```

Amendments between any two answered statuses are allowed under INV-07. Not every arrow is drawn. A line with a typed name uses `ALTERNATIVE`, `UNLISTED`, `UNAVAILABLE` and `NOT_ASKABLE` only (FR-RSP-014), with the same rules for amending. `NO_ANSWER` is implicit (no response row). When the broadcast is closed, responses are frozen, also if the request reopens later.

#### 7.3.3 Reservation

```mermaid
stateDiagram-v2
    [*] --> PENDING_CONFIRMATION : patient reserves
    PENDING_CONFIRMATION --> CONFIRMED : staff "Set aside"
    PENDING_CONFIRMATION --> DECLINED : staff "Can't hold"
    PENDING_CONFIRMATION --> LAPSED : confirm_by passed
    PENDING_CONFIRMATION --> CANCELLED_BY_PATIENT : patient cancels
    PENDING_CONFIRMATION --> CANCELLED_BY_PHARMACY : pharmacy suspended or deactivated
    CONFIRMED --> COLLECTED : pickup verified
    CONFIRMED --> EXPIRED : expires_at passed
    CONFIRMED --> CANCELLED_BY_PATIENT : patient cancels / takes nothing
    CONFIRMED --> NOT_DISPENSED : pharmacist refuses (DR-17)
    CONFIRMED --> CANCELLED_BY_PHARMACY : staff cancels (reason) ∨ pharmacy suspended or deactivated
    COLLECTED --> [*]
    NOT_DISPENSED --> [*]
    DECLINED --> [*]
    LAPSED --> [*]
    EXPIRED --> [*]
    CANCELLED_BY_PATIENT --> [*]
    CANCELLED_BY_PHARMACY --> [*]
```

| From | Event | Guard | To | Actor | Effects |
|---|---|---|---|---|---|
| — | reserve | INV-04, INV-05, INV-27, INV-28, INV-29 | PENDING_CONFIRMATION | Patient | code generated; `confirm_by` set; pharmacy alerted |
| PENDING_CONFIRMATION | set aside | staff of that pharmacy; now ≤ `confirm_by` | CONFIRMED | Staff | `expires_at` = now + `P-04`; patient notified |
| PENDING_CONFIRMATION | can't hold | reason given | DECLINED | Staff | responses → UNAVAILABLE; lines released; patient notified |
| PENDING_CONFIRMATION | timeout | now > `confirm_by` | LAPSED | Scheduler | lines released; both notified; pharmacy "unconfirmed" metric |
| CONFIRMED | pickup | valid code; collected qty per line ≥ 0, total > 0 | COLLECTED | Staff | code invalidated; request lines closed |
| CONFIRMED | not dispensed (DR-17) | reason = professional decision | NOT_DISPENSED | Staff | lines released; no penalty to either party; reason recorded |
| CONFIRMED | expiry | now > `expires_at` | EXPIRED | Scheduler | lines released; no-show counted (FR-RES-016) |
| CONFIRMED | pharmacy cancel | reason mandatory | CANCELLED_BY_PHARMACY | Staff | broken-reservation metric (BR-02); patient notified with alternatives |
| PENDING_CONFIRMATION / CONFIRMED | pharmacy suspended or deactivated | — | CANCELLED_BY_PHARMACY | System | patient told not to go there; request reopened (FR-REQ-045). Suspension is flagged as admin-caused (excluded from BR-02) |
| PENDING_CONFIRMATION / CONFIRMED | patient cancel | — | CANCELLED_BY_PATIENT | Patient | pharmacy notified |

#### 7.3.4 Listing (B2B)

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : publish [DR-08, INV-09, INV-19]
    ACTIVE --> FULLY_COMMITTED : available_qty = 0 ∧ committed_qty > 0
    FULLY_COMMITTED --> ACTIVE : committed qty returned
    FULLY_COMMITTED --> SOLD_OUT : all committed offers completed ∧ available_qty = 0
    ACTIVE --> SOLD_OUT : available_qty = 0 ∧ committed_qty = 0 ∧ transferred_qty > 0
    ACTIVE --> WITHDRAWN : seller withdraws ∨ recall ∨ pharmacy suspended
    FULLY_COMMITTED --> WITHDRAWN : recall ∨ pharmacy suspended
    ACTIVE --> EXPIRED : shelf life < P-14
    FULLY_COMMITTED --> EXPIRED : shelf life < P-14
    SOLD_OUT --> [*]
    WITHDRAWN --> [*]
    EXPIRED --> [*]
```

Seller withdrawal from `FULLY_COMMITTED` is not allowed. The seller must first cancel the accepted offers (FR-B2B-029). When a listing goes to `WITHDRAWN` or `EXPIRED`, its `PROPOSED` offers become `CANCELLED`. Its `ACCEPTED` offers remain (the goods are committed) except on recall, which cancels them. Quantities keep balancing after a listing ends (INV-12): stock returned to `available_qty` of an ended listing is simply no longer offered.

#### 7.3.5 Offer / deal (B2B)

```mermaid
stateDiagram-v2
    [*] --> PROPOSED : buyer offers
    PROPOSED --> ACCEPTED : seller accepts [qty ≤ available]
    PROPOSED --> DECLINED : seller declines
    PROPOSED --> LAPSED : respond_by passed
    PROPOSED --> CANCELLED : buyer withdraws ∨ listing ends
    ACCEPTED --> COMPLETED : both confirm handover
    ACCEPTED --> CANCELLED : either party cancels ∨ recall
    ACCEPTED --> DISPUTED : handover_by passed with one confirmation
    ACCEPTED --> CANCELLED : handover_by passed with no confirmation
    DISPUTED --> RESOLVED : admin decision
    COMPLETED --> [*]
    DECLINED --> [*]
    LAPSED --> [*]
    CANCELLED --> [*]
    RESOLVED --> [*]
```

| From | Event | To | Effects on listing (INV-12) |
|---|---|---|---|
| PROPOSED | accept | ACCEPTED | available −= q; committed += q; identities revealed |
| ACCEPTED | cancel / recall / no confirmations | CANCELLED | committed −= q; available += q |
| ACCEPTED | both confirm (transferred t ≤ q) | COMPLETED | committed −= q; transferred += t; available += (q − t) |
| DISPUTED | admin resolves (transferred t set by admin, 0 ≤ t ≤ q) | RESOLVED | committed −= q; transferred += t; available += (q − t) |

#### 7.3.6 Pharmacy

```mermaid
stateDiagram-v2
    [*] --> PENDING : register
    PENDING --> VERIFIED : admin approves
    PENDING --> REJECTED : admin rejects
    REJECTED --> PENDING : owner resubmits
    VERIFIED --> PENDING_CHANGE : licence / name / location changed
    PENDING_CHANGE --> VERIFIED : admin approves change ∨ admin rejects change (old data kept)
    VERIFIED --> SUSPENDED : admin suspends ∨ licence expired
    PENDING_CHANGE --> SUSPENDED : admin suspends
    SUSPENDED --> VERIFIED : admin reinstates
    VERIFIED --> DEACTIVATED : owner deactivates
    SUSPENDED --> DEACTIVATED : owner deactivates
    DEACTIVATED --> [*]
```

`REJECTED → PENDING` is the only exit from a rejected state, and it opens a new review cycle (recorded as a new verification case). `DEACTIVATED` is final. Re-joining requires a new registration, which INV-18 permits because the old record is deactivated.

#### 7.3.7 Patient account

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : first OTP verification
    ACTIVE --> RESTRICTED : no-show rule ∨ admin restriction
    RESTRICTED --> ACTIVE : restriction ends ∨ admin lifts
    ACTIVE --> SUSPENDED : admin suspends
    RESTRICTED --> SUSPENDED : admin suspends
    SUSPENDED --> ACTIVE : admin reinstates
    ACTIVE --> DELETED : patient deletes
    RESTRICTED --> DELETED : patient deletes
    SUSPENDED --> DELETED : patient deletes
    DELETED --> [*]
```

`RESTRICTED` blocks new requests and reservations but allows the patient to view history, cancel, and collect existing confirmed reservations. `SUSPENDED` additionally blocks sign-in, except to request deletion or data export.

---

## 8. Non-functional requirements

Non-functional requirements are classified following Sommerville (product, organisational, external) and the ISO/IEC 25010 quality characteristics. Each has a measurable fit criterion. Unless stated otherwise, the "design load" is the capacity in NFR-CAP-01.

### 8.1 Product requirements

#### 8.1.1 Performance efficiency (PERF)

| ID | Requirement (fit criterion) | Pri | Ver |
|---|---|---|---|
| NFR-PERF-01 | Broadcast dispatch, with \|E\| ≤ `P-24`. (a) From a patient submitting a request to its broadcasts being committed and visible on every eligible pharmacy's dashboard: p95 ≤ 5 s and p99 ≤ 10 s at design load. (b) Reservation alerts: send calls issued on every channel p95 ≤ 5 s at design load. (c) First-ring Web Push send calls: p95 ≤ 5 s at design load. (d) If Telegram is enabled, first-ring Telegram send calls: p95 ≤ 5 s while the offered Telegram load is ≤ 20 messages/s, and p95 ≤ 90 s at the design peak (Telegram's free-tier limits, SAD §15.4.2). Time spent inside third-party services is excluded. | M | T (load test) |
| NFR-PERF-02 | From a staff response being accepted by the server to it appearing on the patient's open response screen: p95 ≤ 3 s. | M | T |
| NFR-PERF-03 | Catalogue search: server time p95 ≤ 300 ms for a catalogue of 20,000 products. End to end on a 4G connection: p95 ≤ 1 s. | M | T |
| NFR-PERF-04 | Other API operations at design load: reads p95 ≤ 500 ms, writes p95 ≤ 800 ms. | M | T |
| NFR-PERF-05 | Patient PWA on a mid-range Android device with "Slow 4G" emulation: Largest Contentful Paint ≤ 3 s on first visit and ≤ 1.5 s on repeat visits. Initial JavaScript ≤ 250 KB compressed. | S | T |
| NFR-PERF-06 | Time-based transitions (TTL, `confirm_by`, `expires_at`, `respond_by`, `handover_by`, pause end) take effect within 60 s of their due time, and are applied as if at their due time for any operation attempted after it (no late acceptance). | M | T |
| NFR-PERF-07 | Telegram message edits after a response are issued within 5 s (p95) under normal load. Edits after request closure are best-effort and may be delayed under load; correctness does not depend on them, because the server rejects answers to closed requests (UC-16 ext. 3a). | S | T |

#### 8.1.2 Capacity and scalability (CAP)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-CAP-01 | Design load: 100 pharmacies, 300 staff, 5,000 patients, 1,000 requests/day, peak 60 requests/min, 2,000 concurrent patient sessions. This is at least 10× the expected pilot volume. The pilot involves at least 15 pharmacies and at least 100 paired search tasks over two measured weeks plus organic requests, i.e. tens of requests per day at most (Chapter 1, O1). | M | A, T |
| NFR-CAP-02 | The system shall scale to 10× design load by adding instances, without changes to functional behaviour. Application processes hold no session state. | S | A |
| NFR-CAP-03 | The system shall respect Telegram Bot API rate limits under peak load by queueing and pacing sends, never dropping a broadcast silently (FR-NOT-011). | M | T |

#### 8.1.3 Availability and reliability (AVL, REL)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-AVL-01 | Monthly availability of patient and staff functions ≥ 99.5%, excluding planned maintenance announced 24 h ahead and held between 02:00 and 05:00 `Asia/Baghdad`. | M | A (monitoring) |
| NFR-REL-01 | No committed state transition shall be lost. Recovery point objective (RPO) ≤ 15 min; recovery time objective (RTO) ≤ 4 h. | M | T (restore drill) |
| NFR-REL-02 | Encrypted backups daily (plus continuous write-ahead-log archiving), retained 30 days, stored in a second region under a separate account from the primary. A restore test is performed and documented monthly during the pilot. | M | I |
| NFR-REL-03 | Inbound Telegram updates, push subscriptions and all client write operations shall be processed idempotently (idempotency keys or natural keys). Duplicate delivery never changes outcome. | M | T |
| NFR-REL-04 | If Telegram or a push service is unreachable, all staff functions remain available on the dashboard and alerts are queued for retry (FR-NOT-012). If the code gateway is unreachable, existing sessions and passkey sign-in keep working. | M | T |
| NFR-REL-05 | Concurrency: 50 simultaneous attempts to reserve the same request line at different pharmacies result in exactly one success. 50 simultaneous acceptances that over-commit a listing never violate INV-12. | M | T |
| NFR-REL-06 | Server clocks shall be NTP-synchronised with drift < 1 s. All timers use server time, never client time. | M | I |
| NFR-REL-07 | Client resilience: a patient's active reservation (pharmacy, lines, pickup code and QR) shall remain viewable offline once loaded, because patients often reach the counter with no signal. | M | T |

#### 8.1.4 Security (SEC)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-SEC-01 | The system shall meet OWASP Application Security Verification Standard (ASVS) **5.0.0** Level 2, verified by checklist before the pilot. Requirements are cited with the version prefix (`v5.0.0-x.y.z`). Deviations are listed with their reasons in SAD §13.12 and accepted in the DPIA; the only one is single-factor sign-in for patients. | M | I, T |
| NFR-SEC-02 | All external traffic shall use TLS 1.2 or higher (1.3 preferred) with HSTS. Plain HTTP is redirected. | M | T |
| NFR-SEC-03 | The database and backups shall be encrypted at rest. Patient phone numbers shall additionally be encrypted at field level, with a keyed blind index for lookup. | M | I |
| NFR-SEC-04 | Staff passwords: ≥ 12 characters, checked against a breached-password list, hashed with Argon2id (or bcrypt cost ≥ 12). Passwords are never logged or e-mailed. | M | T, I |
| NFR-SEC-05 | If Telegram is enabled, its webhook shall verify Telegram's secret-token header on every update. The bot token is stored in a secrets manager and rotatable without a code change. | M | T |
| NFR-SEC-06 | Every public endpoint shall be rate-limited per IP and per account. OTP and sign-in endpoints have stricter limits (FR-ACC-004, FR-ACC-012). | M | T |
| NFR-SEC-07 | No secret shall be committed to the repository. CI runs secret scanning on every push and blocks merges on findings. | M | I |
| NFR-SEC-08 | CI shall scan dependencies and container images. No known critical vulnerability may remain unresolved for more than 7 days, or high for more than 30 days, in deployed code. | M | I |
| NFR-SEC-09 | The application shall connect to the database with least-privilege roles. The audit table permits only INSERT and SELECT to application roles (FR-AUD-003). | M | I |
| NFR-SEC-10 | Sessions: Secure, HttpOnly, SameSite cookies (or short-lived access tokens with rotating refresh tokens), with CSRF protection for cookie-based flows, and server-side revocation (FR-ACC-006, FR-PHA-032). Session timeouts (idle / absolute): patient `P-29` / 180 days; staff 12 h / 7 days; administrator and researcher 30 min / 12 h. | M | T |
| NFR-SEC-11 | All input is validated server-side against schemas, output is context-encoded, and a restrictive Content-Security-Policy is applied to web clients. | M | T |
| NFR-SEC-12 | Uploaded files: type verified by content sniffing, size limited (`P-32`), malware-scanned, stored privately (not publicly addressable), served only to authorised users via short-lived signed URLs. | M | T |
| NFR-SEC-13 | All staff, administrator and researcher accounts require a second factor or a passkey (FR-ACC-010). Administrative actions with destructive effect (suspension, parameter change, recall, ownership transfer) require re-authentication within the last 15 min. | M | T |
| NFR-SEC-14 | Security-relevant events (failed sign-ins, lockouts, permission denials, rate-limit hits, webhook signature failures) are logged and alert the administrators when thresholds are exceeded. | S | T |
| NFR-SEC-15 | An automated dynamic scan (e.g., OWASP ZAP baseline) and a manual test of authorisation boundaries (permission matrix, §5.13) shall pass before the pilot. | M | T |
| NFR-SEC-16 | Opaque identifiers (UUIDv4 / random) shall be used in all URLs and callbacks. Sequential database IDs are never exposed. | M | I |

#### 8.1.5 Privacy (PRIV)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-PRIV-01 | Every stored personal-data field shall have a documented purpose and retention (§9.3, §9.4). Fields without a purpose shall not be collected (data minimisation). | M | I |
| NFR-PRIV-02 | A privacy notice in Arabic, Kurdish and English shall explain what pharmacies, Telegram, the WhatsApp or SMS provider and the operator can see (D-03, D-05, D-06), retention, rights, and the research study. | M | I |
| NFR-PRIV-03 | Client applications shall contain no third-party analytics, advertising or tracking SDKs. Product analytics, if any, are first-party and aggregate. | M | I |
| NFR-PRIV-04 | Application logs shall not contain phone numbers (masked to the last 2 digits), OTPs, tokens, coordinates, or medicine names associated with a patient identifier. | M | T, I |
| NFR-PRIV-05 | Retention and pseudonymisation (§9.4) shall be enforced by scheduled jobs, with evidence of each run recorded. | M | T |
| NFR-PRIV-06 | A data protection impact assessment (DPIA) shall be completed and approved by the supervisor (and the ethics committee where required) before the pilot. | M | I |
| NFR-PRIV-07 | Patient locations shall not be sent to third-party geocoding services. If address search is offered, it searches a locally held gazetteer of districts and landmarks. Map tiles are served first-party from self-hosted OpenStreetMap data (PMTiles), so tile requests never reach a third party (ADR-0018). | S | I |
| NFR-PRIV-08 | Research exports shall pass a re-identification check: no export contains a combination of quasi-identifiers (pharmacy code + exact timestamp + product) that is unique for patient-level rows unless timestamps are coarsened to ≥ 5 min. | S | A |

#### 8.1.6 Usability and accessibility (USE, ACC)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-USE-01 | A staff member can answer a single-line broadcast in ≤ 2 taps from the alert, on the staff dashboard and in Telegram. In usability testing the median time from opening the alert to an accepted answer is ≤ 10 s. | M | T (usability test) |
| NFR-USE-02 | ≥ 80% of first-time patient test participants complete a two-item request without assistance within 2 minutes. | M | T |
| NFR-USE-03 | System Usability Scale (SUS) score ≥ 70 for both patients and staff in the pilot usability study. | S | T |
| NFR-USE-04 | Error messages state what went wrong and what the user can do, in the user's language, without technical codes (a reference code may be appended). | M | I |
| NFR-USE-05 | Status is always visible. Every request and reservation screen shows its current state, the next deadline and the next possible action. | M | D |
| NFR-USE-06 | Destructive actions (cancel request with reservations, cancel confirmed reservation, withdraw listing) require confirmation and state their consequence. | M | T |
| NFR-ACC-01 | Patient PWA and staff dashboard shall conform to WCAG 2.2 Level AA. | S | T (audit) |
| NFR-ACC-02 | Layouts work from 360 px wide, support 200% text zoom without loss of function, and use touch targets ≥ 44 × 44 px. | M | T |

#### 8.1.7 Localisation (LOC)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-LOC-01 | All user-facing strings, including bot messages and notification texts, shall be externalised and available in Arabic (`ar`), Central Kurdish (`ckb`) and English (`en`). | M | I |
| NFR-LOC-02 | RTL languages shall render with mirrored layouts and correct bidirectional handling of mixed Latin drug names and numbers. | M | T |
| NFR-LOC-03 | Numbers shall display in Western Arabic digits by default, with a user option for Eastern Arabic digits. Dates and times follow the locale (24-hour default for `ckb`/`ar`, configurable). | S | T |
| NFR-LOC-04 | Search normalisation shall follow FR-CAT-010, including Kurdish-specific letters (e.g., ڕ ڵ ۆ ێ ە) and their common substitutions. | M | T |
| NFR-LOC-05 | Translations shall be reviewed by a native speaker of each language, and medical terms checked by a pharmacist, before release. | M | I |

#### 8.1.8 Compatibility and portability (PORT)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-PORT-01 | Clients shall meet OE-01. | M | T |
| NFR-PORT-02 | The patient PWA shall be installable (web app manifest, service worker) and shall work with push notifications where the platform supports Web Push. | M | T |
| NFR-PORT-03 | All client functionality shall be available through a versioned, documented HTTP API (OpenAPI 3.x) so that native mobile clients (R2) can be added without back-end changes. | M | I |
| NFR-PORT-04 | Server components shall run as OCI containers, configured only through environment variables and secrets, with identical images promoted from staging to production. | M | I |

#### 8.1.9 Maintainability and observability (MNT, OBS)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-MNT-01 | Domain rules (§7) shall be implemented independently of delivery channels (Telegram, web, future mobile), so that adding a channel requires no change to domain logic. | M | I |
| NFR-MNT-02 | Automated test line coverage ≥ 80% for domain and application logic and ≥ 60% overall, enforced in CI. | M | I |
| NFR-MNT-03 | Every invariant (INV-xx) has at least one automated test named with its ID. Every Must-priority FR has at least one acceptance test that references its ID. | M | I |
| NFR-MNT-04 | Code passes linting, formatting and strict type checking with zero errors in CI. | M | I |
| NFR-MNT-05 | The API specification shall be generated from or validated against the code in CI, so documentation cannot drift. | S | I |
| NFR-MNT-06 | Significant design decisions shall be recorded as Architecture Decision Records (ADRs) in the repository. | M | I |
| NFR-MNT-07 | Database schema changes shall be versioned migrations, applied automatically, reviewed in PRs, and tested for rollback on staging. | M | I |
| NFR-OBS-01 | Logs shall be structured (JSON) with timestamp, level, service, trace ID, span ID and pseudonymous actor ID. The trace ID is the correlation ID and is also stored on audit records and returned in error responses. | M | I |
| NFR-OBS-02 | The system shall expose metrics for: request rate, broadcast dispatch latency, send success/failure and delivery receipts or staff actions per channel, queue depth, scheduler lag, API latency/error rate, the age of each API instance's last `LISTEN` heartbeat, and telemetry export failures. Metric labels shall take values only from fixed sets defined in code. | M | I |
| NFR-OBS-03 | Alerts shall fire when: dispatch p95 > 10 s for 5 min, failure rate of any channel > 5% over 10 min, a channel's receipts or staff actions stop for 60 min during opening hours while its sends succeed (a silent block, FR-NOT-015), scheduler lag > 2 min, error rate > 2% over 5 min, a backup fails, or an API instance's `LISTEN` heartbeat is older than 60 s (which shall also fail that instance's readiness check). | S | T |
| NFR-OBS-04 | Each service exposes liveness and readiness endpoints. | M | T |
| NFR-OBS-05 | Distributed tracing shall use W3C Trace Context. Requests from public clients and Telegram webhooks shall start a new trace on the server; a client-supplied trace context shall not be adopted. Trace context shall be propagated through the job queue (as a child span when the job is expected to start within 60 s, otherwise as a new trace with a link), through `NOTIFY` to live updates, and from a pharmacist's Telegram answer back to the trace that dispatched the broadcast (as a link). Fit criterion: one trace contains the submit request and every first-round send for 100% of requests in the trace-continuity test. | M | T |
| NFR-OBS-06 | Logs, traces, metrics and error reports shall not contain personal data, credentials or secrets (including URLs containing the bot token), URL query strings, request or response bodies, SQL parameter values, coordinates or H3 cells, medicine or product names or identifiers, pharmacy identifiers, or per-pharmacy response outcomes. Internal record IDs shall not be used as metric labels. Fit criterion: an automated test with a sentinel token, phone number and medicine name finds none of them in any exported telemetry. | M | T |
| NFR-OBS-07 | Logs, traces and error reports shall be deleted after `P-60` days; aggregate metrics shall be kept no longer than 13 months. Operational telemetry shall not be used as a source of research results (FR-RSH-013). | M | I |
| NFR-OBS-08 | Telemetry export shall not block or fail user requests: with the telemetry pipeline unavailable, API latency shall still meet NFR-PERF-01(a), and dropped telemetry shall be counted. | M | T |
| NFR-OBS-09 | Client applications shall not load third-party telemetry scripts. Client errors (and optionally Core Web Vitals) shall be reported to the platform's own endpoint under NFR-OBS-06. | S | I |

#### 8.1.10 Safety and operation (SAF, OPR)

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-SAF-01 | A hazard log (§6.1) shall be maintained. A pharmacist reviews it and rates every residual risk before the pilot and before each release that changes discovery, alternatives, reservations or the catalogue. No hazard rated unacceptable may be open at a launch gate (§12.5). | M | I |
| NFR-SAF-02 | A report that the service contributed to harm or nearly did shall be assessed within 24 hours by an author and a pharmacist, and recorded with its outcome. An administrator can withdraw a product from requests immediately. | M | I |
| NFR-SAF-03 | Every catalogue entry's ingredient, strength, form, route, prescription status, control status and NTI flag shall be checked by a pharmacist before patients can request it. A typed name (FR-REQ-017) is not a catalogue entry; the blocked list that it is compared with shall be checked by a pharmacist in the same way. | M | I |
| NFR-OPR-01 | Patients and pharmacies shall have a published support contact in Arabic and Kurdish, reachable without signing in, with stated hours and response times (TBD-18). | M | I |
| NFR-OPR-02 | Each deployed environment shall have a documented monthly cost, a budget alert, and hard spending limits on per-message services (codes) (TBD-17). | M | I |
| NFR-OPR-03 | When the service cannot process requests normally, patients and staff shall see a status message stating so, served independently of the application back end. | M | T |
| NFR-OPR-04 | Personal data breaches and other security incidents shall follow a written procedure with named roles and notification rules (TBD-07), rehearsed once before each launch gate. | M | I |
| NFR-OPR-05 | A shutdown plan shall state how users are told, how long data exports stay available, and when data are deleted if the service ends, including at the end of the pilot. | M | I |
| NFR-OPR-06 | From the public launch, the operational database shall have a hot standby with automatic failover. | M | T |

### 8.2 External requirements

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-LEG-01 | The system and its operation shall comply with laws applicable in the pilot jurisdiction on pharmacy practice, electronic communications and personal data (TBD-01, TBD-07). Where no specific data protection statute applies, the design follows GDPR-equivalent principles as reference practice. | M | I |
| NFR-LEG-02 | Use of Telegram, WhatsApp, the code gateway and the map provider shall comply with their terms of service, including attribution (e.g., OpenStreetMap ODbL attribution if OSM data is used). | M | I |
| NFR-LEG-03 | Terms of use for patients and pharmacies (in all three languages) shall be accepted before use and versioned (FR-ACC-008, DR-20). | M | I |
| NFR-ETH-01 | The pilot shall start only after research ethics approval. Participant information sheets and consent text are versioned in the repository. | M | I |
| NFR-ETH-02 | Participation in the study shall be voluntary. Declining or withdrawing never limits access to the service (FR-RSH-001, FR-RSH-002). The UI shall use no dark patterns to obtain consent. | M | I |
| NFR-ETH-03 | Research data shall be stored separately from operational data, with access limited to named researchers, and destroyed or archived per the approved protocol. | M | I |
| NFR-INT-01 | Product data should support GTIN and ATC codes to ease future interoperability with national formularies or wholesaler systems. | S | I |

### 8.3 Organisational requirements (development process)

These requirements govern how the system is built and changed. Detailed procedures will live in `CONTRIBUTING.md`.

| ID | Requirement | Pri | Ver |
|---|---|---|---|
| NFR-ORG-01 | **Repository.** All code, infrastructure-as-code and documents (including this SRS) shall be version-controlled in a GitHub repository. Documents are Markdown, and diagrams are text-based (Mermaid/PlantUML) where possible. | M | I |
| NFR-ORG-02 | **Branching.** `main` holds released code only. Each release is tagged `vMAJOR.MINOR.PATCH`. `develop` is the integration branch, deployed automatically to staging. Work happens in short-lived branches cut from `develop` and named `<type>/<issue#>-<slug>`, where type ∈ {`feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `perf`} (e.g., `feat/42-reservation-confirm`). Release preparation uses `release/x.y.z`. Urgent production fixes use `hotfix/x.y.z` cut from `main` and merged back into both `main` and `develop`. | M | I |
| NFR-ORG-03 | **Branch protection.** Direct pushes to `main` and `develop` are blocked. Merging requires a pull request with: all CI checks green, ≥ 1 approving review from someone other than the author, resolved conversations, and an up-to-date branch. One author may merge without the approval, only through a pull request, when the other is not available; the other then reads the change afterwards. This exception does not apply to the paths in NFR-ORG-12. Merges into `develop` are squash merges (linear history). | M | I |
| NFR-ORG-04 | **Commits.** Commit messages and PR titles shall follow Conventional Commits 1.0.0 as `type(scope): subject`. The scope is the module (`acc`, `pha`, `cat`, `req`, `rsp`, `res`, `not`, `b2b`, `abu`, `adm`, `aud`, `rsh`) or the area (`api`, `web`, `db`, `i18n`, `infra`, `repo`, `deps`, `srs`, `arch`, `report`). Breaking changes are marked with `!` or a `BREAKING CHANGE:` footer. Issues are referenced in the footer (`Refs: #42`). A check enforces this in CI. | M | I |
| NFR-ORG-05 | **Versioning and changelog.** Releases follow Semantic Versioning 2.0.0. The changelog is generated from Conventional Commit history at release time. | M | I |
| NFR-ORG-06 | **Continuous integration.** Every PR runs: install, lint, format check, type check, unit tests, integration tests (with a real PostgreSQL/PostGIS container), build, dependency/secret/container scanning, and commit-lint. `develop` additionally runs end-to-end smoke tests after staging deploy. | M | I |
| NFR-ORG-07 | **Continuous delivery.** Merges to `develop` deploy to staging automatically. A version tag on `main` deploys to production after manual approval. Database migrations run as part of deployment. | S | I |
| NFR-ORG-08 | **Traceability in the workflow.** Every issue and PR implementing behaviour references the requirement IDs it addresses (e.g., `FR-RES-004`, `INV-04`). Each requirement change is made by PR to this SRS with a version bump and revision-history entry. | M | I |
| NFR-ORG-09 | **Work management.** GitHub Issues with templates (feature, bug, requirement change), labels (module, type, priority), and milestones per release. A GitHub Project board tracks status. | S | I |
| NFR-ORG-10 | **Definition of Done.** Code reviewed and merged; tests written and passing (incl. invariant tests); API spec and docs updated; translations keys added for all three languages; no new lint or security findings; acceptance criteria demonstrated on staging. | M | I |
| NFR-ORG-11 | **Environments.** At least `local`, `staging` and `production`. Production personal data is never copied to other environments; staging uses synthetic data. | M | I |
| NFR-ORG-12 | **Code ownership.** A `CODEOWNERS` file assigns reviewers per module. Security-sensitive paths (auth, audit, research export) require review by both authors. | S | I |

---

## 9. Data requirements

### 9.1 Conceptual data model

The conceptual (logical) model below fixes entities, relationships and multiplicities required by the functional requirements and invariants. It is not a physical database design.

```mermaid
erDiagram
    ACCOUNT ||--o| PATIENT_PROFILE : "has (patient)"
    ACCOUNT ||--o{ STAFF_MEMBERSHIP : "has (staff)"
    PHARMACY ||--|{ STAFF_MEMBERSHIP : employs
    PHARMACY ||--o{ OPENING_INTERVAL : "opens during"
    PHARMACY ||--o{ SCHEDULE_EXCEPTION : "has exceptions/duty"
    ACCOUNT ||--o{ NOTIFICATION_TARGET : "gets alerts on"
    PHARMACY ||--o{ NOTIFICATION_TARGET : "has Telegram chats"
    PHARMACY ||--o{ VERIFICATION_CASE : "verified by"
    EQUIVALENCE_GROUP ||--|{ PRODUCT : groups
    PATIENT_PROFILE ||--o{ REQUEST : creates
    REQUEST ||--|{ REQUEST_LINE : contains
    REQUEST_LINE }o--o| PRODUCT : "asks for"
    REQUEST_LINE }o--o| EQUIVALENCE_GROUP : "or any brand of"
    REQUEST ||--o{ BROADCAST : "sent as"
    PHARMACY ||--o{ BROADCAST : receives
    REQUEST_LINE ||--o{ RESPONSE : "answered by"
    PHARMACY ||--o{ RESPONSE : gives
    RESPONSE }o--o| PRODUCT : "offers alternative"
    REQUEST ||--o{ RESERVATION : "reserved via"
    PHARMACY ||--o{ RESERVATION : holds
    RESERVATION ||--|{ RESERVATION_LINE : contains
    RESERVATION_LINE }o--|| REQUEST_LINE : covers
    PHARMACY ||--o{ LISTING : sells
    LISTING }o--|| PRODUCT : "is of"
    LISTING ||--o{ OFFER : receives
    PHARMACY ||--o{ OFFER : "makes (buyer)"
    PHARMACY ||--o{ WANTED_POST : posts
    PRODUCT ||--o{ RECALL : "subject of"
    ACCOUNT ||--o{ CONSENT : gives
    ACCOUNT ||--o{ SANCTION : "subject of"
    REPORT }o--|| ACCOUNT : "filed by"
    AUDIT_RECORD }o--o| ACCOUNT : "actor"
    BROADCAST ||--o{ NOTIFICATION_MESSAGE : "delivered as"
```

### 9.2 Data dictionary (core entities, key attributes)

| Entity | Key attributes | Constraints (invariants) |
|---|---|---|
| ACCOUNT | id (opaque), kind {patient, staff, admin, researcher}, phone_e164 (encrypted) + blind index, language, state, staff_linked flag, created_at | INV-17 |
| PHARMACY | id, legal_name, trade_names{ar,ckb,en}, licence_no, licence_expiry, syndicate_no, address, district, location (point), public_phone, state, notification_mode, price_sharing, paused_until | INV-16, INV-18, INV-21 |
| NOTIFICATION_TARGET | id, account_id (push), or pharmacy_id and staff_id (personal chat), or pharmacy_id (Telegram group), kind {push, telegram_chat, telegram_group}, endpoint and keys (encrypted), last_confirmed_at, state {active, broken} | FR-NOT-014, FR-NOT-015 |
| PRODUCT | id, ingredients[(INN, strength, unit)], dosage_form, route, brand, manufacturer, pack_description, pack_size, rx_status, controlled, cold_chain, nti_flag, gtins[], atc, names/synonyms{ar,ckb,en}, status, equivalence_group_id | INV-09 |
| REQUEST | id, public_ref, patient_id, h3_cell (resolution `P-21`), cell_centre, radius_km, expansions, reopen_count, state, opened_at, expires_at, urgent, note | INV-25, INV-26, INV-29 |
| REQUEST_LINE | id, request_id, product_id \| equivalence_group_id \| typed {name, strength, form}, quantity, line_state | INV-04, INV-09, INV-23 |
| BROADCAST | request_id, pharmacy_id, distance_band, sent_at, ring (0 = initial, 1..n = expansion), answer_until | INV-01, INV-02 (unique request_id + pharmacy_id) |
| RESPONSE | id, request_line_id, pharmacy_id, status, quantity, alt_product_id (alternative, or chosen for a typed name), unit_price_iqd, staff_id, channel, responded_at, superseded_by | INV-05, INV-07 |
| RESERVATION | id, request_id, pharmacy_id, state, pickup_code_mac (HMAC, for lookup), pickup_code_enc (encrypted, for re-display), created_at, confirm_by, confirmed_at, expires_at, ended_at, end_reason | INV-06, INV-15, INV-27, INV-28 |
| RESERVATION_LINE | reservation_id, request_line_id, product_id (requested, or accepted alternative or product chosen for a typed name), quantity, collected_qty | INV-04, INV-05 |
| LISTING | id, pharmacy_id, product_id, batch_no, expiry_date, listed_qty, available_qty, committed_qty, transferred_qty, unit_price_iqd \| negotiable, cold_chain_attested, state, auto_expire_on | INV-10, INV-12, INV-19 |
| OFFER | id, listing_id \| wanted_answer_id, buyer_pharmacy_id, seller_pharmacy_id, quantity, counter_price, state, respond_by, accepted_at, handover_by, seller_confirmed_qty, buyer_confirmed_qty | INV-12, INV-13, INV-24 |
| OTP_CHALLENGE | id, phone_bidx, channel {whatsapp, sms}, otp_mac (HMAC; never stored in plain or as an unkeyed hash), expires_at, attempts, consumed_at | FR-ACC-002…004 |
| CREDENTIAL | account_id, kind {password, totp, passkey, recovery_code}, secret or public key (hashed, encrypted or public as appropriate), label, created_at, last_used_at, used_at | FR-ACC-010, FR-ACC-016…018 |
| AUDIT_RECORD | seq, ts_utc, actor_type, actor_pseudo_id, pharmacy_id, channel, action, entity_type, entity_id, before, after, correlation_id, prev_hash, hash | INV-14, FR-AUD-003/004 |
| PARAMETER | key, value, allowed_range, live flag, changed_by, changed_at, reason | FR-ADM-020…022 |

### 9.3 Data classification

| Class | Examples | Handling |
|---|---|---|
| Public | Pharmacy trade name, address, public phone, opening hours, catalogue content | May be shown to any signed-in user |
| Internal | Aggregate metrics, parameter values, catalogue suggestions | Staff/admin only |
| Confidential (commercial) | Responses, prices, listings, offers, pharmacy metrics, staff lists | Need-to-know per §5.13; never exposed cross-pharmacy (INV-11, INV-13) |
| Sensitive personal | Patient phone, request contents linked to a patient, location cell, reservations, reports | Encrypted, minimised, pseudonymised on schedule (§9.4), never sent to third parties (INV-20) |
| Secret | Password hashes, OTPs, session tokens, bot token, keys, pickup codes | Hashed or encrypted; never logged (NFR-PRIV-04) |

### 9.4 Retention

| Data | Retention | Then |
|---|---|---|
| OTP records | 24 h | Deleted |
| Patient request contents, responses, reservations | `P-19` days (default 90), or earlier under FR-ACC-015 | Patient link removed for good: no per-patient pseudonym is kept; aggregate fields kept. Research exports of a period are made before this happens |
| Typed medicine names (FR-REQ-017) | `P-69` days (default 30) | Text deleted; the line stays, and the history shows "typed name, deleted" |
| Pharmacy link on responses (which pharmacy answered what) | Until the pilot evaluation ends; long-term limit open (TBD-13) | Pharmacy replaced by a study code in research exports (FR-RSH-011) |
| Patient account | Until deletion (FR-ACC-022) or 24 months of inactivity | Erased / pseudonymised within `P-18b` days |
| Device fingerprints (if used) | `P-18c` days | Deleted |
| Staff accounts | While active + 12 months | Pseudonymised |
| Pharmacy records, B2B deals with batch numbers (DR-10) | Duration of service + 2 years | Archived |
| Licence documents | While pharmacy active + 12 months | Deleted |
| Audit records | `P-18d` (default 2 years); the keys that link them to a patient, `P-19` days (FR-AUD-007) | Deleted after integrity check |
| Notification messages (content) | 30 days | Content deleted; delivery metadata kept |
| Research exports | Per ethics protocol | Per protocol |
| Logs, traces and error reports (held by the telemetry and error-tracking services) | `P-60` days (default 14) | Deleted by the services' retention settings (NFR-OBS-07) |
| Aggregate operational metrics (no identifiers) | 13 months | Deleted |

### 9.5 Data quality

| ID | Requirement |
|---|---|
| DQ-01 | Pharmacy map pins shall be confirmed by the owner on a satellite or street layer at registration and checked by the administrator. Target accuracy ≤ 30 m. |
| DQ-02 | Each catalogue product shall have at least one name in Arabic or Kurdish and one in Latin script, and a complete ingredient/strength/form/route tuple (required for DR-06). |
| DQ-03 | Imports shall reject products whose (ingredients, strengths, form, route, brand, pack size) tuple duplicates an existing product. |

---

## 10. External interface requirements

### 10.1 User interfaces

| ID | Client | Required screens / interactions |
|---|---|---|
| IF-UI-01 | Patient PWA | Sign-in (phone, OTP, passkey; 18+ confirmation); home (start request, active requests and reservations, emergency notice); catalogue search and variant picker; request builder (lines, quantities, location map with cell and radius); live responses (list + map); pharmacy detail; reserve (line selection, alternative acceptance); reservation (status, countdown, pickup code + QR, works offline); history; settings (language, digits, discreet notifications, consent, data export, delete account). |
| IF-UI-02 | Staff dashboard | Installable web app. Sign-in (password + TOTP, or passkey); alert devices with test alert; pharmacy switcher; live board of open broadcasts with per-line answer controls; reservations (pending/confirmed, confirm/decline/cancel); pickup verification (code entry, QR scan); pause control; profile, hours, exceptions and duty; staff, devices and Telegram links; notification settings; metrics; B2B marketplace, my listings, offers, wanted posts; reports. |
| IF-UI-03 | Telegram bot (optional, D-02) | Broadcast messages with inline buttons; per-line answer flow; quantity and price prompts; reservation alerts with **Set aside** / **Can't hold**; digests; commands (FR-NOT-006); offer notifications with deep links to the dashboard. |
| IF-UI-04 | Admin console | Verification queue and case view; pharmacies; patient lookup (pseudonymous); reports and flags; sanctions; catalogue (CRUD, import, suggestions, recalls, equivalence groups); parameters and feature flags; service area editor; announcements; audit search; operations dashboard. |
| IF-UI-05 | Research console | Consent statistics; aggregate metrics; export builder; leakage tool runner (isolated environment). |
| IF-UI-06 | All web clients | Consistent design system; RTL mirroring; visible state and deadlines (NFR-USE-05); confirmation for destructive actions (NFR-USE-06). |

### 10.2 Software interfaces

| ID | External system | Interface requirements |
|---|---|---|
| IF-SW-01 | Telegram Bot API (optional, D-02) | Inbound updates by HTTPS webhook with secret-token verification (NFR-SEC-05). Outbound: send, edit and delete messages, answer callback queries. Callback data shall be opaque tokens within Telegram's 64-byte limit, mapped server-side to (action, entity, staff) and single-use where they change state. Respect rate-limit (HTTP 429, `retry_after`) responses. |
| IF-SW-02 | Code gateway (provider TBD-05) | HTTPS API for sending OTPs by WhatsApp and SMS with delivery reports. Sender names and message templates registered as required. Each channel and provider is swappable behind an adapter. Message text contains only the OTP and service name. |
| IF-SW-03 | Map tile service (ADR-0018) | Vector tiles from self-hosted OpenStreetMap data (PMTiles) served through the CDN for patient and staff maps. Tile requests stay first-party. OpenStreetMap attribution displayed (NFR-LEG-02). |
| IF-SW-04 | Web Push services | Standard Web Push with VAPID authentication, for patients and staff. Payloads encrypted per the Web Push standard and limited to non-identifying content (INV-20). |
| IF-SW-05 | Object storage | S3-compatible private bucket for licence documents and listing photos. Server-side encryption. Access only via signed URLs (NFR-SEC-12). |
| IF-SW-06 | Own HTTP API | REST/JSON over HTTPS, versioned (`/v1`), described in OpenAPI 3.x (NFR-PORT-03). Live updates via Server-Sent Events (ADR-0012). Consistent error format (RFC 9457 *problem details*). |
| IF-SW-07 | Telemetry and error tracking (ADR-0019; provider TBD-14) | OpenTelemetry traces and metrics exported as OTLP over HTTPS through an OpenTelemetry Collector; errors sent to an error-tracking service. Content limited by NFR-OBS-06; retention by NFR-OBS-07. Export is non-blocking (NFR-OBS-08). |

### 10.3 Hardware interfaces

| ID | Requirement |
|---|---|
| IF-HW-01 | Device geolocation (browser Geolocation API) for setting the search location, used only with permission. The device converts the position to an H3 cell before anything is sent (FR-REQ-006). |
| IF-HW-02 | Device camera for QR pickup scanning and GTIN barcode scanning on staff devices, optional (manual entry always available). |

### 10.4 Communication interfaces

| ID | Requirement |
|---|---|
| IF-COM-01 | All communication over HTTPS (NFR-SEC-02). JSON payloads in UTF-8. Timestamps in ISO 8601 UTC with `Z`. |
| IF-COM-02 | Clients shall tolerate network loss: retry idempotent requests with back-off; show offline state; queue no state-changing action silently. Each action either completes or is reported failed. |

---

## 11. System evolution

Foreseeable changes (Sommerville §4.5). The requirements above are written so these can be added without reworking R1 behaviour.

| Change | Likelihood | How the requirements accommodate it |
|---|---|---|
| Native Android/iOS apps (R2) | High | API-first (NFR-PORT-03); channel-independent domain (NFR-MNT-01) |
| Additional staff alert channels (WhatsApp) | Medium | Channel abstraction (D-02); INV-20 applies to all third-party channels |
| Optional POS/stock integration: auto-answer from a pharmacy's own system | Medium | Responses are already relative to a request (INV-11). An auto-responder answers without exporting stock; leakage controls still apply |
| Stronger query privacy (e.g., private information retrieval, anonymous credentials) | Low–medium | Leakage evaluation tool (FR-RSH-020) provides the baseline for comparison |
| Partial-pack quantities | Medium | TBD-06; quantities are typed per product pack today (DR-15) |
| Other cities in the Kurdistan Region and federal Iraq | Medium | Service area polygon (`P-39`), scalability (NFR-CAP-02). Federal Iraq has different health authorities and has blocked Telegram, so it needs its own regulatory check (TBD-01) |
| Other countries | Low–medium | Country codes (`P-28`). Currency (DR-14), time zone (OE-05), control schedules (DR-04) and the regulator (§6) are fixed to the pilot jurisdiction in R1 and would have to become settings per country |
| Shortage surveillance dashboard for health authorities (aggregate unmet demand by product and district) | Medium | Aggregate metrics with small-cell suppression (FR-RSH-030); no individual data needed. Must not reveal which pharmacies hold a product (INV-11, TBD-13) |
| Patient-facing pharmacy ratings | Low | Reliability tier exists (FR-PHA-042); DR-05 would need review |
| Payments, delivery, e-prescriptions | Low (regulated) | Out of scope (C-04, DR-02); would require new domain requirements and legal review |
| Demand forecasting / AI features | Low | Must report macro metrics and beat naïve baselines (lesson from literature review [3]) |

---

## 12. Verification and traceability

### 12.1 Verification approach

| Level | What is verified | Evidence |
|---|---|---|
| Unit | Domain rules, invariants (INV-xx), parameter validation | CI reports; tests named by requirement ID |
| Integration | Persistence, concurrency (NFR-REL-05), scheduler, Telegram adapter against a mock Bot API | CI reports |
| System / acceptance | Each Must FR via the use case flows in §4.3 and scenarios SC-1…SC-7 on staging | Acceptance test log per release |
| Non-functional | Load tests (NFR-PERF, NFR-CAP), security scans and authorisation tests (NFR-SEC), WCAG audit (NFR-ACC), restore drill (NFR-REL-01) | Test reports in `docs/test-reports/` |
| Usability | NFR-USE-01…03 with ≥ 5 staff and ≥ 8 patients per round | Usability study report |
| Inspection | Documents, configuration and process requirements (NFR-ORG, NFR-PRIV) | Checklist sign-off |

A requirement is *verified* when its stated method has produced passing evidence linked from the traceability matrix (`docs/traceability.csv`, to be generated from test annotations).

### 12.2 Traceability to research questions

Chapter 1 consolidates RQ1–RQ5 into three sub-questions. The SQ column gives the mapping.

| Research question | SQ | Measured from | Requirements |
|---|---|---|---|
| RQ1 Discovery latency and fill rate | SQ1 | `opened_at`, first positive response, reservation outcomes | FR-REQ-012, FR-RSP-005, FR-RES-019, BR-06, FR-RSH-010 |
| RQ2 Pharmacist responsiveness over time | SQ2 | Broadcast and response records, delivery outcomes | FR-REQ-022, FR-RSP-005, FR-NOT-011, FR-PHA-040, BR-04, BR-05 |
| RQ3 Reservation reliability | SQ2 | Reservation transitions | FR-RES-006…020, BR-02, BR-03 |
| RQ4 Inventory leakage | SQ3 | Abuse-control parameters, leakage tool | FR-ABU-001…012, FR-RSH-020…023, INV-11 |
| RQ5 Near-expiry redistribution uptake | SQ2 | Listing and offer records once the module is enabled; survey answers until then (D-11, TBD-15) | FR-B2B-001…035 |

### 12.3 Use case to requirement traceability

| Use case | Functional requirements | Invariants |
|---|---|---|
| UC-01 | FR-ACC-001…009, FR-ACC-014…017, FR-ACC-025 | INV-17 |
| UC-02 | FR-ACC-007, FR-ACC-016, FR-ACC-020, FR-ACC-024, FR-NOT-021 | INV-31 |
| UC-03 | FR-RSH-001…003 | — |
| UC-04 | FR-ACC-021…023 | — |
| UC-05 | FR-ACC-010…013, FR-ACC-018…019 | — |
| UC-10 | FR-REQ-001…024, FR-ABU-001…006, FR-NOT-001…003, FR-NOT-010…015, FR-NOT-030…033 | INV-01, 02, 03, 09, 25, 29, 30 |
| UC-11 | FR-CAT-010…014 | INV-09 |
| UC-12 | FR-REQ-005…008 | INV-26 |
| UC-13 | FR-RSP-020…026, FR-ABU-010…012, FR-NOT-020 | INV-11 |
| UC-14 | FR-REQ-030…033 | INV-02, INV-26 |
| UC-15 | FR-REQ-040…045 | INV-08 |
| UC-16 / UC-17 | FR-RSP-001…015, FR-NOT-004 | INV-03, 05, 07, 20, 21 |
| UC-18 | FR-ABU-030…031 | — |
| UC-20 | FR-RES-001…006, FR-RES-012 | INV-04, 05, 15, 27, 28, 29 |
| UC-21 | FR-RES-007…010, FR-RES-024, FR-NOT-005, FR-NOT-016 | INV-06 |
| UC-22 / UC-23 | FR-RES-011, FR-RES-018…023 | INV-15 |
| UC-24 / UC-25 | FR-RES-017, FR-RES-020, FR-REQ-045 | INV-08 |
| UC-26 / UC-27 | FR-REQ-042, FR-REQ-045, FR-RES-010, FR-RES-013…016, FR-B2B-007, FR-B2B-028, FR-B2B-031 | INV-06, INV-08 |
| UC-30 | FR-PHA-001…010, FR-RSH-004 | INV-16, INV-18 |
| UC-31 | FR-PHA-015…019 | INV-22 |
| UC-32 | FR-PHA-030…033, FR-PHA-039 | INV-16 |
| UC-33 | FR-PHA-034…038, FR-NOT-006…008 | — |
| UC-34 | FR-PHA-020…023 | INV-01 |
| UC-35 | FR-PHA-040…042 | — |
| UC-36 | FR-CAT-020…022 | — |
| UC-40 / UC-45 | FR-B2B-001…012 | INV-09, 10, 13, 19 |
| UC-41 / UC-42 | FR-B2B-020…024, FR-B2B-027 | INV-13, INV-24 |
| UC-43 / UC-44 / UC-47 | FR-B2B-025…035 | INV-12, INV-13 |
| UC-46 | FR-B2B-040…044 | INV-24 |
| UC-50 / UC-51 | FR-ADM-001…007 | INV-21 |
| UC-52 | FR-CAT-001…009, FR-CAT-021 | INV-09 |
| UC-53 | FR-ADM-020…030 | INV-06 |
| UC-54 | FR-ABU-020…040 | — |
| UC-55 | FR-ADM-040…044 | INV-19 |
| UC-56 | FR-AUD-001…007 | INV-14, INV-31 |
| UC-60 | FR-RSH-010…015 | — |
| UC-61 | FR-RSH-020…023 | — |
| UC-62 | FR-RSH-030, FR-ADM-008 | — |

### 12.4 Requirement quality checklist

Before each baseline, every requirement is reviewed against the ISO/IEC/IEEE 29148 characteristics: **necessary, appropriate, unambiguous, complete, singular, feasible, verifiable, correct, conforming**. The set as a whole is reviewed for **completeness, consistency, feasibility, comprehensibility and validatability**. Defects are logged as issues labelled `srs-defect`.

### 12.5 Launch gates

R1 goes live in two stages (§1.2). A stage starts only when every item of its gate is met, with evidence linked from the release record, and the supervisor (pilot) or both authors (public launch) have signed it.

| # | Gate 1: before the pilot (R1-P) | Evidence |
|---|---|---|
| G1-01 | This SRS and the SAD are approved, and their change requests decided | Signed approval table; ADR statuses |
| G1-02 | Research ethics approval (NFR-ETH-01), covering the optional extension (D-13) and stating that the authors are both operators and researchers, consent texts in three languages | Approval letter |
| G1-03 | Written answer from the health authority or pharmacists' syndicate that pharmacies may answer availability queries and hold medicines through the platform (A-07a, TBD-01) | Letter or e-mail |
| G1-04 | Data protection impact assessment approved (NFR-PRIV-06); hosting and residency decided (TBD-04, TBD-07) | DPIA; decision record |
| G1-05 | Hazard log reviewed by a pharmacist, no unacceptable risk open (NFR-SAF-01); catalogue checked (NFR-SAF-03); controlled list and the blocked names of controlled brands confirmed (TBD-09) | Signed log |
| G1-06 | All requirements that Appendix F assigns to the pilot verified; no open critical or high defect or security finding (NFR-SEC-01, NFR-SEC-15) | Traceability file; ASVS checklist; scan reports |
| G1-07 | Load test passed at twice the expected pilot peak; backup restored within the recovery time objective (NFR-PERF-01, NFR-REL-01) | Reports |
| G1-08 | Invitation, passkey sign-in and re-enrolment work on every pilot pharmacy's device and on the patient phones used in the usability test | Test record |
| G1-09 | Push alerts received on every pilot pharmacy's own device, including overnight in battery-saving mode | FR-NOT-015 check results per pharmacy |
| G1-10 | At least 15 consenting pharmacies trained, with opening hours and duty shifts entered; the soft-start week finished without an open serious problem | Pilot register |
| G1-11 | Usability targets met (with a one-medicine request); translations reviewed (NFR-USE-01…03, NFR-LOC-05) | Study report |
| G1-12 | Support contact, incident procedure, cost limits and end-of-pilot plan in place (NFR-OPR-01…05) | Runbooks |

| # | Gate 2: before the public launch (R1-L) | Evidence |
|---|---|---|
| G2-01 | Pilot evaluated: response rate at or above the 60% target, or a written plan if it is lower; never below about 35%, under which phoning is estimated to be faster (Chapter 4) | Pilot report |
| G2-02 | Every serious problem found in the pilot is resolved; hazard log and DPIA updated | Issue list; signed documents |
| G2-03 | A legal entity operates the service, and terms of use, liability and any required licence have been reviewed by a local lawyer (TBD-16) | Registration; legal opinion |
| G2-04 | Running costs funded for at least 12 months (TBD-17) | Budget |
| G2-05 | Support staffed for the stated hours (NFR-OPR-01, TBD-18) | Rota |
| G2-06 | Database standby with tested failover (NFR-OPR-06) | Failover test |
| G2-07 | Penetration test by someone outside the team, no open high finding | Report |
| G2-08 | Enough verified pharmacies that a typical request reaches the number set in TBD-19, including at night | Coverage analysis |
| G2-09 | Research use of data ended or covered by a new approval; pilot users told what changes | Notice; approval |
| G2-10 | Sign-in codes delivered to all mobile operators in use in Sulaymaniyah: ≥ 95% within 60 s over at least 50 attempts per operator and channel (TBD-05) | Test record |
| G2-11 | All Must requirements for the enabled modules verified; load test passed at design load | Traceability file; reports |

The B2B module has its own condition at any stage: written confirmation that such transfers are permitted, the documents they require, and the price rules (A-07b, DR-10, DR-14).

---

## Appendix A. Glossary

| Term | Definition |
|---|---|
| Alternative | A product offered instead of the requested one that is a therapeutic equivalent (DR-06). |
| ATC code | Anatomical Therapeutic Chemical classification code (WHO). |
| B2B | Business-to-business: pharmacy-to-pharmacy functions (listings, offers, wanted posts). |
| Broadcast | The delivery of one request to one eligible pharmacy. One broadcast record exists per (request, pharmacy) (INV-02). |
| Cell (location cell) | The H3 hexagonal cell at resolution `P-21` that contains the patient's chosen location. It is computed on the patient's device (D-06). |
| Cold chain | Storage and transport at 2–8 °C required by certain products. |
| Distance band | Coarse distance range shown to pharmacies instead of a precise distance (`P-20`). |
| Duty pharmacy | A pharmacy assigned to be open outside regular hours (night, Friday, holiday) under the local rota. |
| E (eligible set) | The set of pharmacies a request is broadcast to (FR-REQ-020). |
| Equivalence group | Products with identical active ingredient(s), strengths, dosage form and route. |
| GTIN | Global Trade Item Number (barcode on packs). |
| HOLDING | State of a request whose time has run out while a reservation is still active (FR-REQ-042). |
| Hold | The period a confirmed reservation is set aside for the patient (`P-04`). |
| INN | International Nonproprietary Name (generic name). |
| Leakage | Information about a pharmacy's stock that a party learns through the system, directly or by inference. |
| Listing | A pharmacy's offer to sell a quantity of a near-expiry batch to other pharmacies. |
| Near-expiry | Remaining shelf life between `P-14` and `P-13` days (DR-08). |
| NTI | Narrow therapeutic index: a drug for which small differences in dose or blood concentration may matter clinically. |
| Offer / deal | A buyer pharmacy's proposal on a listing (or an accepted wanted-post answer), through to completion. |
| OTP | One-time password (code) sent by WhatsApp or SMS. |
| Passkey | A sign-in credential (WebAuthn) kept on the user's device and unlocked with fingerprint, face or PIN. |
| Pickup code | Short code, plus QR, used to identify a reservation at the counter (INV-15). |
| Positive response | `AVAILABLE`, `PARTIAL` or `ALTERNATIVE` (BR-01). |
| PWA | Progressive Web App: an installable web application. |
| Request | A patient's query for 1–`P-05` products, broadcast to nearby pharmacies. |
| Reservation | A patient's request that a pharmacy hold specific lines. Binding once confirmed (D-09). |
| Reverse broadcast | Consumer-initiated, provider-answered availability query (see literature review §2). |
| Rx / OTC | Prescription-only / over-the-counter. |
| Staff-linked account | A patient account whose phone number matches a staff account (INV-17). |
| TTL | Time to live: the period a request stays open (`P-03`). |
| Working notification target | A device or chat for which there is recent evidence that alerts arrive (FR-NOT-015). |
| Wanted post | A pharmacy's request to peer pharmacies for an item it lacks. |

## Appendix B. Configuration parameters

*Live* = a change applies to checks made after the change, including on existing entities. *Fixed* = a change applies only to entities or transitions created after the change (INV-06).

| ID | Parameter | Default | Allowed range | Unit | Mode |
|---|---|---|---|---|---|
| P-01 | Initial broadcast radius | 5 | 1–15 | km | Fixed |
| P-02a | Radius expansion step | 3 | 1–5 | km | Fixed |
| P-02b | Maximum expansions per request | 2 | 0–3 | count | Fixed |
| P-03 | Request TTL | 60 | 15–240 | min | Fixed |
| P-03b | TTL extension per expansion | 20 | 0–60 | min | Fixed |
| P-03max | Maximum total request lifetime | 180 | 60–360 | min | Fixed |
| P-04 | Reservation hold after confirmation | 120 | 30–240 | min | Fixed |
| P-05 | Maximum lines per request | 5 | 1–10 | count | Fixed |
| P-06 | Requests per patient per rolling 24 h | 5 | 1–20 | count | Live |
| P-06s | Requests per staff-linked patient per rolling 24 h | 2 | 0–10 | count | Live |
| P-07 | Open/satisfied requests per patient | 2 | 1–5 | count | Live |
| P-08 | Duplicate request cooldown | 30 | 0–240 | min | Live |
| P-09 | Active reservations per patient | 3 | 1–10 | count | Live |
| P-10a | No-show threshold (per 30 days) | 3 | 1–10 | count | Live |
| P-10b | Restriction length after no-show threshold | 7 | 1–30 | days | Fixed |
| P-11 | Positive responses visible per request | 5 | 1–20 | count | Live |
| P-12 | Individual broadcasts per pharmacy per rolling hour before digest | 20 | 5–100 | count | Live |
| P-13 | Near-expiry upper bound (max remaining shelf life to list) | 180 | 60–365 | days | Fixed |
| P-14 | Minimum remaining shelf life (to list; auto-expire below) | 30 | 7–90 | days | Fixed |
| P-15 | Offer response timeout | 48 | 4–168 | h | Fixed |
| P-16 | Handover window after acceptance | 72 | 24–336 | h | Fixed |
| P-17a | OTP length | 6 | 6–8 | digits | Live |
| P-17b | OTP validity | 5 | 2–10 | min | Fixed |
| P-17c | OTP maximum attempts | 5 | 3–10 | count | Live |
| P-17d | OTP resend wait | 60 | 30–300 | s | Live |
| P-17e | OTP sends per number per hour | 5 | 3–10 | count | Live |
| P-18a | Patient history visible | 90 | 30–365 | days | Live |
| P-18b | Account deletion completion | 30 | 1–30 | days | Live |
| P-18c | Device fingerprint retention | 30 | 0–90 | days | Live |
| P-18d | Audit record retention | 2 | 1–7 | years | Live |
| P-19 | Pseudonymisation of request data after | 90 | 30–365 | days | Live |
| P-20 | Distance bands shown to staff | <1, 1–3, 3–5, 5–10, >10 | ordered list | km | Live |
| P-21 | Location cell resolution (H3; resolution 8 averages 0.74 km²) | 8 | 7–9 | H3 resolution | Fixed |
| P-22 | Reservation confirmation deadline | 10 | 3–30 | min | Fixed |
| P-23 | Quantity per line | 1–10 | max 1–50 | packs | Live |
| P-24 | Maximum pharmacies per broadcast round | 30 | 5–100 | count | Live |
| P-25 | Suggest expansion after no positive response | 10 | 3–30 | min | Live |
| P-26 | "Closing soon" warning threshold | 30 | 0–120 | min | Live |
| P-27 | Failed pickup-code lookups per staff per 15 min | 5 | 3–20 | count | Live |
| P-28 | Allowed phone country codes | +964 | list | — | Live |
| P-29 | Patient session inactivity timeout | 30 | 1–90 | days | Fixed |
| P-30 | Staff lockout duration | 15 | 5–60 | min | Live |
| P-31 | Staff failed sign-ins before lockout | 5 | 3–10 | count | Live |
| P-32 | Maximum upload size | 5 | 1–20 | MB | Live |
| P-33 | Map-pin move requiring re-verification | 50 | 10–500 | m | Live |
| P-34 | Licence expiry warning lead | 30 | 7–90 | days | Live |
| P-35 | Opening intervals per day | 3 | 1–5 | count | Live |
| P-36 | Invitation validity (FR-PHA-030, FR-ACC-025) | 72 | 1–168 | h | Fixed |
| P-37 | Telegram link token validity | 15 | 5–60 | min | Fixed |
| P-38 | Reliability tier thresholds | A: honour ≥ 95% and response ≥ 70%; B: honour ≥ 85%; C: otherwise; New: < 10 reservations | — | — | Live |
| P-39 | Service area polygon | Sulaymaniyah city boundary (exact polygon: TBD-10) | polygon | — | Live |
| P-40 | Maximum note length (request, listing) | 140 | 0–280 | chars | Live |
| P-41 | Emergency notice text and number | TBD per language (TBD-11) | — | — | Live |
| P-42 | Pickup code length | 6 | 6–10 | chars | Fixed |
| P-43 | Maximum hold extension | 60 | 0–120 | min | Fixed |
| P-44 | Expiry reminder lead | 20 | 5–60 | min | Fixed |
| P-45 | Alert send retries (Web Push, Telegram) | 5 | 0–10 | count | Live |
| P-46 | Patient push coalescing window | 30 | 0–120 | s | Live |
| P-47 | Digest interval | 10 | 5–60 | min | Live |
| P-48 | Active listings per pharmacy | 50 | 1–500 | count | Live |
| P-49 | Photos per listing | 3 | 0–5 | count | Live |
| P-50 | B2B visibility radius | 25 | 5–100 | km | Live |
| P-51 | Wanted post validity | 24 | 1–72 | h | Fixed |
| P-52 | Wanted posts per pharmacy per day | 5 | 1–20 | count | Live |
| P-53 | Distinct products per patient per rolling 7 days | 15 | 5–50 | count | Live |
| P-54 | Distinct location cells per patient per rolling 24 h | 3 | 1–10 | count | Live |
| P-55 | Consecutive quota-hit days triggering a flag | 3 | 1–7 | days | Live |
| P-56 | Weekly requests by a staff-linked patient triggering a flag | 5 | 1–20 | count | Live |
| P-57 | Reports from distinct pharmacies in 7 days triggering a flag | 3 | 1–10 | count | Live |
| P-58 | Small-cell suppression threshold in aggregates | 5 | 3–20 | count | Live |
| P-59 | Telegram personal-chat targets per pharmacy (FR-NOT-001) | 2 | 1–10 | count | Live |
| P-60 | Retention of logs, traces and error reports (NFR-OBS-07); must stay below `P-19` | 14 | 7–30 | days | Fixed |
| P-61 | Period in which a notification target must have confirmed an alert to count as working (FR-NOT-015) | 24 | 12–72 | h | Live |
| P-62 | Order of channels for sign-in codes (FR-ACC-002) | WhatsApp, SMS | ordered list | — | Live |
| P-63 | Time a request stays open after a pharmacy fails a hold (FR-REQ-045) | 20 | 10–60 | min | Fixed |
| P-64 | Inactivity after which an OTP sign-in no longer opens earlier history (FR-ACC-015) | 60 | 30–180 | days | Live |
| P-65 | Time a staff device may skip the second factor (FR-ACC-010) | 30 | 0–90 | days | Live |
| P-66 | Reopenings per request after failed holds (FR-REQ-045) | 3 | 0–5 | count | Fixed |
| P-67 | Repeat interval of an unanswered reservation alert (FR-NOT-016) | 2 | 1–5 | min | Live |
| P-68 | Typed medicine names per patient per rolling 24 h (FR-REQ-017) | 2 | 0–5 | count | Live |
| P-69 | Retention of typed medicine names. Shorter than `P-19`: a setting that breaks this is refused | 30 | 7–60 | days | Live |
| P-70 | Longest typed name / strength / form (FR-REQ-017) | 80 / 30 / 30 | — | chars | Fixed |
| P-71 | Time in which staff can search closed requests (FR-RSP-015) | 30 | 7–90 | days | Live |

**Cross-parameter constraints** (validated by FR-ADM-020):
- `P-03` + `P-02b` × `P-03b` ≤ `P-03max`.
- `P-01` + `P-02b` × `P-02a` ≤ 25 km.
- `P-14` < `P-13`.
- `P-22` < `P-03`.
- `P-44` < `P-04`.
- `P-06s` ≤ `P-06`.
- `P-18a` ≤ `P-19`.
- `P-71` ≤ `P-19`.
- `P-60` < `P-19`.
- `P-29` ≤ `P-64` ≤ `P-18a`.
- `P-67` < `P-22`.

## Appendix C. Notification content rules and templates

**Rules.**
- No patient identifiers, contact data or coordinates in any third-party message (INV-20).
- Callback data is an opaque single-use token (IF-SW-01).
- Every state-changing button is idempotent (FR-RSP-008).
- Messages are edited, not re-sent, when state changes (FR-NOT-004, FR-REQ-043).
- C.1–C.7 give the content for every channel. On the staff dashboard the push alert shows the first line and opens the request card, which shows the rest and the buttons. C.3 applies to Telegram only.
- Templates are translated into `ar`, `ckb` and `en`. English masters are shown below; `{…}` are placeholders.

**C.1 Broadcast — standard mode, single line**
```
🔔 New request {ref} · {distance_band} away · expires in {mm} min
• {brand} {strength} {form} — {qty} × {pack}   [Rx]
[ Available ] [ Partial ] [ Alternative ] [ Not available ]
```

**C.2 Broadcast — standard mode, multi-line**
```
🔔 New request {ref} · {n} items · {distance_band} · expires in {mm} min
1. {brand} {strength} {form} — {qty}
2. …
[ All available ] [ None available ] [ Answer per item ]
```

**C.3 Broadcast — minimal mode**
```
🔔 New request {ref} · {n} item(s) · {distance_band}
[ Open in dashboard ]
```

**C.4 After answer (edited in place for all pharmacy recipients)**
```
✅ {ref} answered "{status}" by {staff_first_name} at {hh:mm}
```

**C.5 Request closed (edited in place; the same text for `HOLDING`, `CLOSED`, `EXPIRED` and `CANCELLED`, FR-REQ-043)**
```
⏹ {ref} is closed — no further answers needed.
```

**C.6 Reservation alert**
```
📦 Reservation for {ref} · code ends …{last2}
• {product} — {qty}   (already promised here: {held})
Please set aside within {mm} min.
[ Set aside ✓ ] [ Can't hold ✗ ]
```

**C.7 Digest**
```
🗂 {k} new requests in the last {mm} min
{ref1} · {item summary} · {band} · [Answer]
…
```

**C.8 Offer received (B2B)**
```
🤝 Offer on your listing {listing_ref}: {qty} × {product} at {price|"your price"}
Buyer: verified pharmacy · {district} · tier {tier}
[ Review in dashboard ]
```

**C.9 OTP (WhatsApp or SMS; the WhatsApp wording must match an approved template)**
```
{service_name} code: {otp}. Valid {m} min. Do not share it.
```

## Appendix D. Open issues and to-be-determined items

| ID | Issue | Owner | Needed by | Affects |
|---|---|---|---|---|
| TBD-01 | Confirm the regulatory basis **in writing** with the Sulaymaniyah Directorate of Health and the pharmacists' syndicate: licensing fields and authority; whether pharmacies may answer availability queries and hold medicines through an app, given the Kurdistan health ministry's public opposition to online medicine sales; inter-pharmacy transfer of near-expiry stock and its documents; official maximum prices; advertising rules. | Authors + supervisor | **Now:** blocks the pilot | DR-01, DR-04, DR-05, DR-10, DR-14, A-07 |
| TBD-02 | If the Telegram channel is used, confirm its default content mode (standard vs minimal) after pharmacist interviews, the formative survey (Chapter 3 §3.3.3–3.3.4) and the DPIA. | Authors | Before enabling Telegram | D-03, FR-NOT-002 |
| TBD-03 | Ethics approval route and consent texts. | Supervisor | Before pilot | FR-RSH-001…004, NFR-ETH |
| TBD-04 | Hosting provider and region. Criteria and recommendation are recorded in SAD §12.4 and ADR-0018: a European primary region with managed PostgreSQL/PostGIS and PITR, and backups in a second region and account, unless TBD-07 requires in-country storage. Open: the provider. | Authors | Design | OE-04, NFR-REL-02, NFR-PRIV |
| TBD-05 | Code provider for +964. Preferred: one local provider offering WhatsApp and SMS through one API. To confirm: which operators it reaches (including Korek), sender-name registration, whether WhatsApp needs a registered business, price per code, and a delivery test (G2-10). Telegram sign-in is no longer an option (A-03). See ADR-0021. | Authors | Before the public launch build; not needed for the pilot (D-14) | FR-ACC-002, A-08, P-62 |
| TBD-06 | Whether partial packs or strips must be supported. | Pilot pharmacists | Before R2 | DR-15, FR-CAT-009 |
| TBD-07 | Applicable personal data law and residency requirements, including for the telemetry and error-tracking services (IF-SW-07). | Supervisor | Before pilot | NFR-LEG-01, NFR-PRIV |
| TBD-08 | ~~Map tile provider.~~ **Resolved in v0.2.0:** self-hosted OpenStreetMap vector tiles (PMTiles), ADR-0018. | Authors | — | IF-SW-03, NFR-PRIV-07 |
| TBD-09 | **Source decided (2026-12-26):** the public national master list of the Kurdistan Medicines Control Agency, updated by a command and reviewed (ADR-0024). Open: the national list of controlled substances, and the brand names of controlled medicines, collected from public registers and by hand (ADR-0027). Searches are compared with them now, typed names will be (FR-REQ-017). Until a pharmacist has confirmed it, the UK list and two national code groups are blocked as a precaution. To decide by the pharmacist: among others ephedrine, pseudoephedrine, carisoprodol, modafinil, trihexyphenidyl, quetiapine and the newer antiepileptics, which are not blocked now. | Pharmacist | Before the pilot (G1-05) | FR-CAT-001, DR-04, A-09 |
| TBD-10 | Pilot city decided: Sulaymaniyah. Open: the exact service polygon. | Authors | Before pilot | P-39, A-04 |
| TBD-11 | Emergency number and wording per language. | Authors | Sprint 1 | P-41, DR-12 |
| TBD-12 | Validate default parameter values (radius, TTL, hold, quotas) with pilot pharmacists and the formative survey, using the decision rules in Chapter 3 §3.3.3–3.3.4. Check `P-01` and `P-24` against pharmacy density in central Sulaymaniyah. | Authors | Before pilot | Appendix B |
| TBD-13 | Operator-side leakage. The operational database links each response to its pharmacy, so over time the operator holds a partial stock map: an implicit directory. Decide how long that link is kept, when it is replaced by a study code, and who may query it. Telemetry must not recreate the link (NFR-OBS-06). | Authors + supervisor | Before pilot | §9.4, INV-11, FR-ABU-012, §11 (shortage dashboard) |
| TBD-14 | Choose the telemetry backend and error-tracking service against the criteria in ADR-0019: OTLP support, EU region or TBD-07 residency, data processing agreement, retention ≤ `P-60`, pilot volume within a free or low tier. | Authors | Before pilot | IF-SW-07, NFR-OBS-05…07 |
| TBD-15 | Research scope: with B2B off during the pilot (D-11), near-expiry listings and transfers cannot be measured in it, although SQ2 and objective O2 (Chapter 1) promise them. The pilot also changes from four weeks to two (D-13), so the weekly trend becomes a daily trend over 14 days, and it does not use location or distance (Appendix F), so location privacy rests on the analysis in Chapter 4. Chapters 1 and 3 must be changed to match. Options for the near-expiry part: answer that part from the surveys only, or move it to future work. | Authors + supervisor | Before the analysis plan is frozen | RQ5, SQ2, O2 |
| TBD-16 | Who legally operates Dawa: entity, ownership, liability, insurance, governing law of the terms of use. During the pilot, whether the university is the responsible party. | Authors + supervisor + lawyer | Pilot: G1-02. Public launch: G2-03 | DR-20, NFR-LEG-03 |
| TBD-17 | Monthly running cost, who pays for the pilot, and how the public service is funded (DR-05 excludes advertising and paid ranking). | Authors | Budget before the pilot build; funding before R1-L | NFR-OPR-02, G2-04 |
| TBD-18 | Support: channel, hours, languages, response times, and who answers during the pilot. | Authors | Before pilot | NFR-OPR-01 |
| TBD-19 | Minimum number of participating pharmacies per area and per time of day for a useful service, and how they are recruited and kept. | Authors | After the pilot | A-04, G2-08 |
| TBD-20 | University submission deadline and pilot start date. The authors expect submission in May or June 2027; the exact date is not confirmed. The pilot release is sized for submission on 31 May; June is reserve (SAD §20). | Authors + supervisor | **Now** | C-06, SAD R-16 |

## Appendix E. References

1. I. Sommerville, *Software Engineering*, 10th ed. Pearson, 2016 — Ch. 4, Requirements engineering.
2. ISO/IEC/IEEE 29148:2018, *Systems and software engineering — Life cycle processes — Requirements engineering*.
3. ISO/IEC 25010, *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*.
4. A. Cockburn, *Writing Effective Use Cases*. Addison-Wesley, 2000.
5. OWASP, *Application Security Verification Standard (ASVS)*, version 5.0.0 (May 2025), Level 2.
6. W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*.
7. *Conventional Commits 1.0.0*, conventionalcommits.org.
8. *Semantic Versioning 2.0.0*, semver.org.
9. IETF RFC 9457, *Problem Details for HTTP APIs*.
10. Telegram, *Bot API documentation*, core.telegram.org/bots/api.
11. Project literature review: [`literature-review.md`](literature-review.md) (research questions RQ1–RQ5, threat model, assumptions).
12. Software Architecture Document `SAD-DAWA`: [`SAD.md`](SAD.md) and [`adr/`](adr/README.md).
13. Chapter 1, Introduction: [`chapter1-introduction.md`](chapter1-introduction.md) (MRQ, SQ1–SQ3, objectives O1–O3).

## Appendix F. Release plan by requirement

**Who decides.** The supervisor has asked the authors to build the prototype or pilot version and to choose its features themselves (2026-12-25). Changes to this list therefore need the agreement of both authors, not the approval of the supervisor. Changes to the research objectives (TBD-15), the ethics approval and the launch gates are not part of that choice.

**What is built now (CR-35).** Both authors decided on 2026-12-26, as A. E. Tariq reports, to build the complete application: every row of F.2 except "Later or optional". A stage says what must work before that launch. It no longer says what may be built. The launch gates (§12.5) stay as they are: they decide when real people may use the system.

**What the pilot switches on.** The pilot uses the reduced forms of F.3 and F.4, even if more is built. What collects more personal data or changes the study (location, phone codes, uploads, trading) needs the agreement of both authors, and the privacy assessment and the ethics approval must cover it. Its requirements then count for gate G1-06. Administration screens only replace the scripts, so they are used as soon as they are ready.

**Numbers of a pharmacy (CR-39).** The page of FR-PHA-041 is built with a switch. For pharmacies it stays off until the study is over, including the extra weeks of D-13, because SQ2 measures how fast they answer and how well they keep reservations, and whoever sees their own numbers may behave differently.

**Typed names.** Both authors agree to FR-REQ-017 and FR-RSP-014 (CR-36), as A. E. Tariq reports.

**If time runs out,** features are cut in this order: trading between pharmacies, the map, sign-in with phone codes. What the pilot needs must work after every step.

### F.1 Features by stage

| Feature | Prototype | Pilot (R1-P) | Public launch (R1-L) | Later |
|---|---|---|---|---|
| Choosing a medicine | Search in three languages over a fixed list of 40 generic medicines | Search over a pharmacist-checked list of a few hundred products | Full catalogue, "any brand", staff suggestions | Barcode |
| Request | One medicine and a quantity (`P-05` = 1), close | Also: cancel, up to five medicines, a typed name that is not in the list, duplicate a past request | Notes, urgent flag | — |
| Who receives it | Every demo pharmacy that is not paused | Every pilot pharmacy that is open, not paused and reachable. **No patient location** | Location cell, radius, expansion, distance bands | — |
| Pharmacy answer | Available / Not available; correct a wrong answer | Also: partial quantity, alternative brand, answers to a typed name | Price | Barcode scan |
| Patient sees | Live answers with address, opening hours and phone (all invented); a notice and a sound on an open page; when each step happened | The same with real data; the first five by medicines covered, then by time of answer | Sorting by distance | — |
| Reservation | Reserve, confirm or decline, code, collect, cancel | Also: 10-minute confirmation, 2-hour hold, not dispensed, reopening after a failed hold, reminder | No-show rule, QR code, longer hold, first name at pickup | — |
| Staff alerts | Notice and sound on an open page, repeated for a reservation; pause | Push alerts with proof of arrival, daily check alert | Digests, mute | Telegram |
| Sign-in | Role picker | Invitation and passkey for everybody; own devices and keys | Phone codes, passwords with a second step, recovery | — |
| Pharmacy set-up | Fixed data | Done by the authors; owners manage their own staff | Self-registration, verification queue, owner screens, metrics | — |
| Administration | — | Invitations and staff on a screen; otherwise reviewed scripts and one status page | Administration screens, announcements | — |
| Abuse controls | — | Quotas and the cap on visible answers | No-show rule, location quota, review queue | Device limits |
| Research | — | Consent, event log, export script | Decided after the pilot | Research console |
| Near-expiry trading (B2B) | — | — | Built, but switched off until the authority confirms it in writing (D-11) | — |

### F.2 Assignment of every functional requirement

Each requirement appears once, at the first stage that needs it. Later stages include earlier ones. 265 requirements in total.

| Stage | Count | Requirements (`FR-<module>-nnn`) |
|---|---|---|
| Prototype | 36 | **PHA** 020…023 · **CAT** 010 · **REQ** 001, 002, 004, 012, 020, 024, 040, 041, 044 · **RSP** 001, 002, 004, 011…013, 020, 021, 023 · **RES** 001, 005…009, 011, 017…019 · **NOT** 010, 016, 020 |
| Pilot, built | 82 | **ACC** 006, 008…010, 013, 019, 020, 024, 025 · **PHA** 005, 017, 030, 032, 036…038 · **CAT** 001, 002, 005, 008, 009, 011, 012, 014 · **REQ** 003, 010, 011, 015…017, 022, 042, 043, 045 · **RSP** 003, 005, 007, 009, 010, 014, 022, 024…026 · **RES** 002…004, 010, 012, 014, 015, 020…024 · **NOT** 001, 003…005, 011…015, 021, 032 · **ABU** 001…004, 010…012 · **ADM** 008, 021 · **AUD** 001…003 · **RSH** 001…003 |
| Pilot, by script or by hand | 50 | **ACC** 014, 021…023 · **PHA** 001…004, 006, 008…010, 015, 016, 018, 033 · **CAT** 003, 004, 006, 007 · **ABU** 021, 030, 031, 033, 034, 040 · **ADM** 002…005, 007, 020, 022, 024, 030, 040, 042, 044 · **AUD** 005, 006 · **RSH** 004, 010…014, 020…023 |
| Public launch | 52 | **ACC** 001…005, 007, 011, 012, 015…018 · **PHA** 007, 019, 031, 039…041 · **CAT** 020…022 · **REQ** 005…008, 013, 014, 021, 023, 030…033 · **RSP** 006, 015 · **RES** 013, 016 · **NOT** 022, 030, 031, 033 · **ABU** 005, 020, 032 · **ADM** 001, 006, 023, 025 · **AUD** 004, 007 · **RSH** 015, 030 |
| Built, switched off until D-11 is met | 36 | **PHA** 042 · **ADM** 041, 043 · **B2B** 001…012, 020…035, 040…044 |
| Later or optional | 9 | **PHA** 034, 035 · **CAT** 013 · **RSP** 008 · **NOT** 002, 006…008 · **ABU** 006 |

**By script or by hand** means that the result of the requirement must still be achieved in the pilot, but a tested script or a written procedure produces it instead of a screen. Scripts that change data run through the same commands as the application, so the invariants and the audit records still apply, and the other author reviews each run. CR-35 replaces most of these scripts by screens before the pilot; until then the scripts stay.

### F.3 Reduced forms in the pilot and the prototype

| Requirement | Reduced form in the pilot |
|---|---|
| FR-RSP-004 | No distance band |
| FR-REQ-020, FR-REQ-022, FR-REQ-024 | No radius and no distance band; expansion is not offered |
| FR-RSP-021, FR-RSP-022 | No distance; sorted by number of medicines covered, then in the order they arrive |
| FR-RES-005, FR-RES-018 | Typed code only |
| FR-RES-021 | Counted in the memory of the server: a restart forgets it. A shared count comes with the table for all limits (SAD §13) |
| FR-NOT-001, FR-NOT-005 | Dashboard and Web Push only |
| FR-NOT-020, FR-NOT-021 | Patients see updates on the open page, and by push where their phone allows it. Pushes never name the medicine |
| FR-ACC-009 | The authors check the age when they hand over the invitation; the user confirms it in the application |
| FR-ACC-010 | Passkey only; no passwords |
| FR-ACC-008 | The texts are drafts until the authors and the ethics committee have approved them |
| FR-ACC-013 | Every role except Researcher; administrators are the authors |
| FR-ACC-019 | A new invitation, given in person. For staff by the owner or an administrator, for an owner or administrator by an administrator. A patient who loses the only device gets a new account, because no name is stored |
| FR-PHA-030 | By invitation code instead of phone number |
| FR-ACC-024 | Language only |
| FR-ABU-003 | Same product within `P-08` minutes; location is not used |
| FR-CAT-021 | Typed names and `NOT_ASKABLE` reports are reviewed every day, with a script if the screen is not ready. Suggestions by staff come later |
| FR-ACC-014 | The authors do not invite pharmacy staff as patients |
| FR-AUD-006, INV-31 | All operational pilot data, audit records included, are deleted within `P-19` days after the pilot. Only the pseudonymised research export is kept |

The prototype reduces these further:

| Requirement | Reduced form in the prototype |
|---|---|
| FR-REQ-001, FR-REQ-020 | In the demo no sign-in, but a role picker. Every demo pharmacy that is open and not paused is asked. They are open day and night until somebody changes that |
| FR-REQ-002, FR-REQ-004, FR-RSP-002 | Medicines of the national master list, never a controlled one, or a typed name (FR-REQ-017). No equivalence groups. For a medicine of the list, the answers are `AVAILABLE` (full quantity), `PARTIAL` and `UNAVAILABLE`; another brand waits for equivalence groups (issue 50) |
| FR-REQ-017 | The names of controlled medicines, and their brands, still wait for a pharmacist's check (NFR-SAF-03). A text that is only nearly such a name is refused as well, with a request to check the spelling (ADR-0026); the authors still have to confirm this |
| FR-CAT-021 | Administrators see typed names on a page, those with the answer `NOT_ASKABLE` first. They block a name or say that nothing is to do. They cannot add a product or connect a name with one yet, because a pharmacist has to check that (NFR-SAF-03, issue 84) |
| FR-ADM-040, FR-ADM-042, FR-CAT-007 | The national list names substances and not brands. So a recall can also name one brand, with or without a batch number. Such a recall, and one of a batch, warns pharmacies at the medicine before they answer. Only a recall of all packs of every brand takes the medicine out of search, requests, typed names, offers and reservations: a recall of one brand only warns, also if all packs of that brand are recalled. A typed name is compared as it is written, and once more without its strength and form. One that is misspelled, or of which another strength can still be asked for, reaches the pharmacies, and the page on which they choose a medicine lists what is recalled |
| FR-ADM-044 | The warning to the pharmacies is an alert on their devices and a text at the reservation. Patients read the recall in the app, at the reservation and, after they have collected the medicine, on the first page. An alert to their phones follows with issue 44. Who collected a pack of a recalled batch is not told, because Dawa does not know which batch it was: whether that is enough is a question for the authors. A pharmacy can still set aside a medicine that was recalled after the reservation; it reads the recall there, and cannot hand it over |
| FR-RES-003 | The patient sees name, strength, form and quantity and accepts them, also where a pharmacy has only some of the packs. The prescription status is not shown, because the list does not have it (issue 46) |
| FR-CAT-001, FR-CAT-008 | Only what the national master list has: code, name, strength, form and route. No prescription status, cold-chain mark or pack size |
| FR-CAT-010 | Brands and Arabic and Kurdish names from public registers for about 2,300 medicines (ADR-0027). Many well-known brands and most Kurdish names are still missing. A pharmacist must confirm each name; until then it exists only where the pharmacies are invented too. All medicines are found by the names of the national master list |
| FR-CAT-012 | Results are grouped by brand or by content; the page of a medicine shows every strength, form and route. No packs, because the source has none. Lines with the same content form a group only so that they are easier to find: this is not the group of equal medicines of FR-CAT-002, which a pharmacist must confirm |
| FR-PHA-001, FR-PHA-008, FR-ADM-001, FR-ADM-002 | An administrator types in what stands in the papers, on a page, and another one compares it there and verifies or refuses the pharmacy. Nobody asks for more information in Dawa: the authors do that in person. Registered on the page, a pharmacy begins without opening hours, which its owner then sets. Until then it gets no requests, except on special days. Each later change of the licence, the legal name, the pharmacist or the place needs one administrator who has read the new paper, without a second one, also if the place moves by less than `P-33`, and the pharmacy takes part meanwhile with its old data. Administrators read all of it on a page; patients read only the trade name. A pharmacy that was registered before has the trade name "Pharmacy" and its number |
| FR-PHA-020…023 | In the demo, whoever has the pharmacy's page open can pause it. With real sign-in only its staff. No bot command |
| FR-RES-010, FR-RES-014, FR-RES-015 | Notice and sound on an open page only; no push. The reminder comes while the app is open; whoever opens it later sees the time that is left |
| FR-RES-016, FR-ABU-020 | There is no separate no-show record: the expired reservations themselves are counted. The pause stops new requests; medicines of a request that is open already can still be reserved. Nobody can lift the pause of one patient yet |
| FR-ABU-001 | One limit for all patients. `P-06s` waits for accounts with a phone number (issue 89) |
| FR-ABU-003 | The same set of medicines and typed names, whatever the number of packs, also when the earlier request is closed. The patient gets the way to that request, but cannot open it again |
| FR-REQ-016, FR-ADM-024, DR-03, DR-12 | Both notices stand above every button that asks, and the emergency notice on the first page too. They name no number, because none is confirmed (TBD-11, needed before the pilot: issue 52), and administrators cannot change them. The prescription notice is the same for every medicine, because the list does not say which ones need one (issue 46) |
| FR-REQ-045 | The `P-63` minutes count from the moment when the hold failed. If the server was away for longer than that, the request is closed instead of opened again |
| FR-REQ-024 | If every pharmacy is closed or paused, the request is refused with a message that does not say why, and nothing is stored |
| FR-REQ-040 | Close only, and only while a medicine is not reserved; what is reserved stays reserved, and the patient can cancel each reservation. Every pharmacy that was asked sees the same "closed" mark, as FR-REQ-043 asks |
| FR-REQ-041 | The request opens again when one of its reservations ends without collection before `expires_at`. After that it opens again only for one that the pharmacy declined, cancelled or did not set aside in time (FR-REQ-045) |
| FR-RSP-004 | No distance and no note |
| FR-RSP-022, FR-RSP-024 | No distance. If more than `P-11` pharmacies answer, the order can hide the only one with a certain medicine, or an open one behind closed ones. `P-11` counts the pharmacies shown at one time: when a better offer takes the place of a shown one, the history of the request still names the older pharmacy, so that over time a patient can see more than `P-11` (INV-11). Issue 92 decides both |
| FR-RES-001 | A pharmacy sets all medicines of a reservation aside, or refuses all of them |
| FR-RSP-013, FR-RES-009, FR-RES-017, FR-RES-020 | Notice and sound on an open page only; no push. A reservation that a pharmacy cancels is stored with its reason, and counted as broken only in the numbers of that pharmacy (FR-PHA-040): there is no reliability tier yet (FR-PHA-042) |
| FR-NOT-001, FR-NOT-011…015, FR-PHA-037, FR-PHA-038 | Staff can switch on alerts for a device, and a test alert shows whether it arrives. New requests and reservations alert every device of the staff. An alert that could not be sent before its request was reserved elsewhere, or before the pharmacy paused, is not sent later, also when the request opens again; the request stays on the dashboard. An open pharmacy gets a check alert at its opening time, and again each `P-61` hours while it stays open. If no device there has shown an alert for so long, or nobody has one, its dashboard and the overview of administrators say so; the owner gets no message of their own. Such a pharmacy still receives requests and is counted among the pharmacies asked, and there is no dashboard-only mode yet (FR-PHA-038). That a device has shown an alert does not prove that it rang. There is no limit of alerts per hour (FR-NOT-030). A test is tried three more times within its two minutes, not `P-45` times. A waiting time that the push service asks for is not regarded. A broken device is shown only to the person it belongs to, not to the owner (issue 44) |
| FR-ADM-008 | Counts only, of all pharmacies together, except which open pharmacies no alert reaches. No open reports, because nobody can report anything in Dawa yet. It also shows what needs an administrator: pharmacies that wait for their check or have no weekly hours, licences that end soon, and typed names |
| FR-ADM-020, FR-ADM-022 | On a page for administrators, and as before with `pnpm parameters` on the server. Only the parameters that the software reads from the database, and only whole numbers; the others of Appendix B are not shown (issue 105). So two of its rules are not checked yet: `P-18a` ≤ `P-19` (issue 62) and `P-64` ≤ `P-18a` |
| FR-PHA-040, FR-PHA-041 | Built, and switched off for pharmacies until the study is over (CR-39): the setting `OWN_NUMBERS` of the server. Administrators see the numbers of every pharmacy, also while the study runs, and are asked not to pass them on. No near-expiry units before trading (issue 93). Requests that were open when a pharmacy was stopped count as not answered |
| FR-PHA-032 | Whoever is removed from a pharmacy is signed out and cannot manage devices any more. Their devices get no alert of that pharmacy from that moment, but are not deleted yet (issue 44) |
| FR-NOT-004, FR-NOT-005 | An alert on a phone says that something was reserved, without the last characters of the pickup code and without buttons. After a colleague has answered, it stays on the other phones until somebody opens or removes it (issue 44) |
| FR-NOT-016 | Alert on the devices of the staff, and notice and sound on an open page, both repeated every `P-67` minutes until the reservation is set aside or refused. A browser allows sound only after the page was touched once; until then the page says that it is silent |
| FR-NOT-020 | Notice and sound on an open page only, for a positive answer, an answer that is taken back, set aside, refused, collected, when no pharmacy has the medicine, and when the time of the request is over. A new notice about a request replaces the older one instead of waiting `P-46` seconds. The time to collect is announced `P-44` minutes before its end. A pharmacy without the medicine is counted and never named (FR-RSP-009) |
| FR-RSP-021 | In the demo, an invented address and a phone number that nobody can dial. The opening hours of the coming week with holidays and night duty. No distance, map link or prescription status |
| FR-RES-005, FR-RES-018 | Typed, or scanned as a QR code. No bot command |
| FR-RES-011 | Status, pharmacy details, code with its QR code, and the time that is left. The QR code holds only the pickup code |
| FR-RES-019 | The full reserved quantity is collected, except of a medicine that stays at the pharmacy because all its packs are recalled (CR-40) |

### F.4 Quality requirements in the pilot

All quality requirements in §8 apply to what the pilot contains, except:

| Requirement | In the pilot |
|---|---|
| NFR-CAP-01, NFR-CAP-02, load figures in NFR-PERF | Tested at twice the expected pilot peak, not at design load |
| NFR-SEC-04, NFR-SEC-05, NFR-SEC-12 | Do not apply: no passwords, no Telegram, no uploads. The authors see the papers of a pharmacy and keep no picture of them. They record number, authority and expiry of the licence, and what FR-PHA-001 asks for |
| NFR-SEC-13 | Passkey for all staff; the authors' scripts need the production access of NFR-SEC-09 |
| NFR-PRIV-05 | One rehearsed deletion procedure at the end instead of scheduled jobs. Typed medicine names are the exception: they are deleted after `P-69` days |
| NFR-USE-02 | Measured with a one-medicine request |
| NFR-OBS-05 | Logs, metrics, alerts and error reports only; distributed tracing comes with R1-L |
| NFR-OPR-06 | From the public launch |

**Never reduced in the pilot:** consent, privacy limits (INV-03, INV-11, INV-20), one reservation per medicine (INV-04), exclusion of controlled medicines (INV-09), exact deadlines, backups, the hazard review, and the notices on prescriptions and emergencies.
