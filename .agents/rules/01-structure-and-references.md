# Rule 01: Structure and reference projects

> **Applies to:** `apps/api/**`, `packages/**`

The folders, borders and states are in `docs/standards/architecture.md`, and `pnpm deps` checks them. This rule says how to use the two projects that they come from.

## Look before you build

`nestjs-boilerplate/` may lie in the main folder of the repository, and `scmp401-2026-team-sigma` beside it. Neither is part of this repository. Before you add a module or a layer, open the `order` module of the first or the `accounts` module of the second. MUST NOT import from them or copy code.

| Practice | In both references | In Dawa |
|---|---|---|
| Layers | `domain`, `application`, `infrastructure`, `presentation` | the same, the last one is called `interface/` |
| Rules of something with states | an aggregate with methods, never setters | the same: load, method, save |
| Use cases | one service with many methods | **one handler for each use case** in `application/commands/` (SAD §7.4) |
| Ports | interface and `Symbol` | an abstract class, which is also the injection key |
| Shapes of the web API | DTO classes, or zod in a package | zod in `packages/contracts`, checked on the way in and out |
| Between modules | ports in the shared kernel, or domain events | the other module's `index.ts`; later also jobs. **No event bus in memory** (SAD §7.5) |
| Errors | an exception with a code | `DomainError` with a code from `apps/api/src/shared-kernel/domain-error.ts` |
| Guarantees | version numbers, checks in code | constraints, triggers and guarded updates in the database (ADR-0007) |

Another difference needs a reason in an ADR or in the guide. "It was quicker" is not one.

## How much structure

- A module gets a layer only when something belongs there. No empty folders.
- States or rules about several fields need an aggregate in `domain/`. Reading and storing alone does not.
- MUST NOT put a business rule into a controller, a repository or a module file.
- MUST NOT write a service that collects use cases. The old ones are listed under "Not there yet" in the guide and become fewer, never more.
- `shared-kernel/` takes something only when a second module needs it, and never a rule of one module.
- A new border rule comes with a file in `apps/api/dependency-fixtures/` that breaks it.

## When you are stuck

- You want to import a file of another module: is it in its `index.ts`? If not, ask for a small facade there.
- You want a package in `domain/`: the code belongs in `application/` or behind a port.
- Two modules need each other: the border is wrong. The context map in SAD §7.2 has one direction.
