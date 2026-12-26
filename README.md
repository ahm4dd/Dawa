# Dawa

Dawa helps patients find a scarce medicine. The patient asks, nearby pharmacies answer, and no pharmacy has to publish its stock. The pilot is planned in Sulaymaniyah, Kurdistan Region of Iraq.

This is the graduation research project of Ahmed Emad Tariq and Lawand Bestoon Taha, supervised by Dr. Bestoon Hussien.

## Where things are

| Folder | Content |
|---|---|
| [`docs/`](docs/README.md) | Report chapters, requirements (SRS), architecture (SAD), decisions (ADRs), [how we work](docs/standards/contributing.md) |
| [`analysis/`](analysis/README.md) | Python scripts behind the results in Chapter 4 |
| `apps/api` | The server |
| `apps/web` | The web app for patients and pharmacies |
| `packages/` | Code that both share: database, request shapes, texts |
| `report/` | Word version of the report |

## See it

With Node 26.15 and pnpm 12: `pnpm install`, then `pnpm demo`, then open <http://localhost:4000/demo>. The [demo guide](docs/demo.md) has a two-minute script and explains how to use phones.

With real accounts instead of the role picker: [Real sign-in](docs/demo.md#real-sign-in).

## Stages

| Stage | What | When |
|---|---|---|
| Prototype | One flow with invented data | finished on 26 December 2026 |
| **Pilot (now being built)** | 15 pharmacies and invited adults, two measured weeks | 26 April – 9 May 2027 |
| Public launch | Anyone in Sulaymaniyah | after the pilot |

[SRS Appendix F](docs/SRS.md) lists exactly what belongs to each stage.
