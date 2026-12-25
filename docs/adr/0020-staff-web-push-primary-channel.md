# ADR-0020: Staff web app with Web Push as the primary alert channel; Telegram optional

- **Status:** Proposed
- **Date:** 2026-12-25
- **Relates to:** D-02, A-03, C-03, FR-NOT-001, FR-NOT-010…016, FR-PHA-034…038, `P-61`, `P-67`, QS-06, QS-19, QS-21, R-15, R-19, SAD §11.2, §11.4, ADR-0011, ADR-0012

## Context and problem statement

Dawa works only if a pharmacist sees a request within minutes. Up to SRS v0.2.1 that depended on Telegram. In November 2026 federal Iraq blocked Telegram, and in December it extended the block until further notice. The Kurdistan Regional Government passed the order to internet providers in its region. Reports from mid-December say Telegram still worked there, but that can change on any day of the pilot.

A block is also hard to notice. Dawa's servers are outside Iraq, so the Bot API keeps accepting messages while no pharmacist can open them. An alert on failed sends would stay silent.

## Decision drivers

- No third party or government order can silence alerts across all pharmacies at once.
- Alerts must reach a locked phone in a pocket, also at night.
- The system must know whether alerts arrive, not only whether they were sent.
- No cost per message (BG-4), and as few companies as possible learning which medicines are requested.
- Two developers (C-06).

## Considered options

1. **Installable staff web app with Web Push as the primary channel; Telegram as an optional adapter.**
2. Telegram primary, Web Push as fallback.
3. WhatsApp Business messages as the primary channel.
4. A native Android app for staff in R1.

## Decision outcome

**Chosen: option 1**, decided by the authors on 2026-12-25.

- Every broadcast and reservation alert goes to the live dashboard and by Web Push to subscribed staff devices. Telegram, if enabled, receives the same content.
- A target counts as *working* only on evidence: a delivery receipt from the push device, or an action by linked staff in Telegram, within `P-61` hours. A check alert at each opening time produces that evidence.
- A pharmacy without a working target receives no broadcasts, unless its dashboard is open and the owner has chosen dashboard-only mode.
- Unanswered reservation alerts repeat every `P-67` minutes.

Option 2 fails exactly when Telegram is blocked. Option 3 costs money per message, needs approved templates and a business account, and shows Meta every requested medicine. Option 4 gives the most reliable alerts but adds a second code base and app-store review. It stays the fallback if push proves unreliable (R-19).

### Consequences

- Good: a Telegram block no longer stops the service.
- Good: no messaging company sees requested medicines, unless Telegram is enabled. Push payloads are encrypted.
- Good: silent failures become visible, per device and per channel.
- Bad: staff must install the web app and allow notifications. On iPhones this needs iOS 16.4 or later and a Home Screen install.
- Bad: some Android phones delay pushes to save battery. Every pilot device must be tested.
- Bad: Web Push still depends on the browser makers' push services (Google, Mozilla, Apple).

## Confirmation

- Phase 1: alerts tested on at least five phone brands, locked, overnight, in battery-saving mode.
- QS-21 on staging: the fake Telegram accepts sends but delivers nothing; the target stops counting as working and the operations alert fires.
- SRS gate G1-09: receipts from every pilot pharmacy's device.
- The formative survey (devices used at work, P26–P27) may change the priority of optional channels.

## Sources

News reports, read in December 2026; check the current state again before the pilot.

- Block in federal Iraq extended until further notice (964media): https://en.964media.com/57364/
- Kurdistan Region passes the order to internet providers (Rudaw): https://www.rudaw.net/english/categories/kurdistan/1080266
