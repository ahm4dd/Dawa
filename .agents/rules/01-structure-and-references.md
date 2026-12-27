# Rule 01: Structure and reference projects

> **Applies to:** `apps/api/**`, `packages/**`

The folders, borders and states are in `docs/standards/architecture.md`, and `pnpm deps` checks them. This rule says how to use the two projects that they come from.

## Look before you build

`nestjs-boilerplate/` and `scmp401-2026-team-sigma/` may lie in the main folder of the repository or beside it. A worktree does not have them. Neither is part of this repository. Before you add a module or a layer, open the `order` module of the first and the `accounts` module of the second. MUST NOT copy code from them.

| Practice | nestjs-boilerplate | scmp401 | Dawa |
|---|---|---|---|
| Layers | `domain`, `application`, `infrastructure`, `presentation` | the same | the same, the last one is called `interface/` |
| Something with states | an aggregate with methods, no setters | the same | the same: load, method, save |
| Use cases | one service with many methods | the same | **one handler for each use case** in `application/commands/` (SAD §7.4) |
| Ports | interface and `Symbol` | the same | an abstract class, which is also the injection key |
| Shapes of the web API | DTO classes | zod in a package | zod in `packages/contracts`, checked on the way in and out |
| Between modules | ports in the shared kernel, events in memory | ports, and a stored outbox | the other module's `index.ts`; later jobs that are stored in the same transaction. **No events in memory** (SAD §7.5) |
| Errors | plain `Error` in the aggregate | `DomainError` with a code | `DomainError` with a code from `apps/api/src/shared-kernel/domain-error.ts` |
| Guarantees | checks in code | constraints and triggers | constraints, triggers and guarded updates (ADR-0007). scmp401 is the closer example |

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
- Two modules need each other: the context map in SAD §7.2 has one direction. The module that must not know the other one declares a port, and the other one implements it, as `Workplaces` and `OpenReservations` do.
