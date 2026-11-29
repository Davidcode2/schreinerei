# GSD Workflow

This project follows the Get Shit Done methodology for structured software development.

## Current State

- **Phase:** 1 — Auth & IAM Foundation
- **Status:** Ready to Plan
- **Next:** `/gsd-plan-phase 1`

## Key Files

| File | Purpose |
|------|---------|
| `.planning/PROJECT.md` | Project context and vision |
| `.planning/REQUIREMENTS.md` | V1 requirements with traceability |
| `.planning/ROADMAP.md` | Phase structure and timeline |
| `.planning/STATE.md` | Current progress and next actions |
| `.planning/config.json` | Workflow preferences |

## Workflow Commands

- `/gsd-plan-phase N` — Create execution plan for phase N
- `/gsd-execute-phase N` — Execute phase N plans
- `/gsd-verify-phase N` — Verify phase N completion
- `/gsd-transition N` — Transition to phase N
- `/gsd-progress` — View current progress

## Coding Guidelines

### Clean Code
- Descriptive names
- Short functions (rarely more than 20 lines)
- Short classes (rarely more than 200 lines)
- SRP (Single Responsibility Principle)

### Rust Module Style (2018+ Edition)

Use the modern module file structure, NOT the deprecated `mod.rs` style:

```
src/
├── module_name.rs          # Module contents (not mod.rs)
└── module_name/
    └── submodule.rs        # Submodule contents
```

**Avoid:**
```
src/
└── module_name/
    └── mod.rs              # Deprecated style
```

In `src/lib.rs` or `src/main.rs`, declare modules with:
```rust
mod module_name;
```

The module file `src/module_name.rs` can declare submodules:
```rust
mod submodule;  // Looks for src/module_name/submodule.rs
```

### Tech Stack

**Backend:**
- Rust with SQLx
- REST API
- PostgreSQL
- Modular Monolith with DDD Bounded Contexts

**Frontend:**
- Vite + React
- PWA with Service Worker
- Offline-first with IndexedDB

**Type Generation:**
- ts-rs (Rust → TypeScript)

**Auth:**
- Keycloak (existing instance in cluster)

**Deployment:**
- Kubernetes (existing cluster)
- GitHub Actions CI/CD

### Multi-Tenancy

Every query MUST be scoped to TenantId. Use request context to extract TenantId from Keycloak JWT.

### Worktree Workflow

Do all work in a new git worktree under `.worktrees/`, created from a fresh
checkout of the target base branch. Do not work directly in the main checkout.

For local testing, run these commands from your worktree:

```bash
./scripts/dev up --json   # Ready URL on stdout; progress on stderr
./scripts/dev smoke      # Headless Keycloak login and authenticated API check
./scripts/dev down       # Stop your stack, keeping its data
```

For Rust/SQLx tests that don't need the app or Keycloak:

```bash
local_db="$(./scripts/dev db --migrate)" && DATABASE_URL="$local_db" cargo test
```

- Use the URL returned by the script; ports are assigned per worktree.
- Never inherit a shared `DATABASE_URL`, source a parent `.env`, or copy another workspace's database. Use synthetic fixtures.
- Use `./scripts/dev ps` and `./scripts/dev logs [service]` to diagnose failures.
- `./scripts/dev reset --yes` deletes the current worktree's PostgreSQL and Keycloak data. Do not run it from another workspace.
- See [README.md](README.md#local-development) for the local demo login.

### ts-rs Type Generation

Backend DTOs use `ts-rs` to auto-generate TypeScript types, preventing frontend-backend type drift.

**Adding ts-rs to a new DTO:**

1. Add derive macro to struct:
```rust
use ts_rs::TS;
use serde::Serialize;

#[derive(Serialize, TS)]
#[ts(export)]
pub struct CreateMaterialRequest {
    pub name: String,
    pub quantity: i32,
    pub category_id: Uuid,
}
```

2. Run type generation:
```bash
cargo export-types
```

3. Types are generated to `frontend/src/types/generated.ts`

4. Import in frontend:
```typescript
import { CreateMaterialRequest } from './types/generated';
```

**Guidelines:**
- Add `#[ts(export)]` to all request/response DTOs
- Run `cargo export-types` after modifying DTOs
- CI should fail if generated types differ from committed

**Phase 15** will add ts-rs to all existing DTOs.

### Architecture

```
src/
├── common/           # Shared types (TenantId, Money, etc.)
├── auth/             # Keycloak integration & JWT verification
└── modules/
    ├── iam/          # Identity & Access Management
    ├── inventory/    # Material management
    ├── sites/        # Construction site management
    └── fleet/        # Vehicle & tool management
```

Each module has:
- `domain/` — Pure business logic
- `application/` — Use cases / services
- `infrastructure/` — Database, external APIs

## Commit Strategy

Commit frequently with descriptive messages. Reference requirements when applicable.

Before creating a commit, always run the necessary verification for the changed area and confirm it passes.

- Frontend changes: run at minimum the relevant `vitest` tests and `npx tsc --noEmit` or `npm run build` when appropriate.
- Backend changes: run `cargo fmt --check` (and `cargo fmt` if needed), the relevant `cargo test`, `cargo clippy`, and any required integration or migration checks.
- Full-stack or shared contract changes: run both backend and frontend checks, including ts-rs type generation when DTOs change.
- If a relevant check cannot be run, explicitly note that before committing and explain why.

Format: `type(scope): description [REQ-ID]`

Examples:
- `feat(auth): add Keycloak JWT validation [AUTH-01]`
- `fix(inventory): correct stock deduction logic [INVT-03]`
- `docs: update README`

<!-- BEGIN BEADS INTEGRATION v:1 profile:minimal hash:ca08a54f -->
## Beads Issue Tracker

This project uses **bd (beads)** for issue tracking. Run `bd prime` to see full workflow context and commands.

### Quick Reference

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --claim  # Claim work
bd close <id>         # Complete work
```

### Rules

- Use `bd` for ALL task tracking — do NOT use TodoWrite, TaskCreate, or markdown TODO lists
- Run `bd prime` for detailed command reference and session close protocol
- Use `bd remember` for persistent knowledge — do NOT use MEMORY.md files

## Session Completion

**When ending a work session**, you MUST complete ALL steps below. Work is NOT complete until `git push` succeeds.

**MANDATORY WORKFLOW:**

1. **File issues for remaining work** - Create issues for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **PUSH TO REMOTE** - This is MANDATORY:
   ```bash
   git pull --rebase
   bd dolt push
   git push
   git status  # MUST show "up to date with origin"
   ```
5. **Clean up** - Clear stashes, prune remote branches
6. **Verify** - All changes committed AND pushed
7. **Hand off** - Provide context for next session

**CRITICAL RULES:**
- Work is NOT complete until `git push` succeeds
- NEVER stop before pushing - that leaves work stranded locally
- NEVER say "ready to push when you are" - YOU must push
- If push fails, resolve and retry until it succeeds
<!-- END BEADS INTEGRATION -->
