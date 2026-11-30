# Schreinerei Backend

A multi-tenant construction management system built with Rust, Axum, and PostgreSQL.

## Tech Stack

- **Backend:** Rust with Axum web framework
- **Database:** PostgreSQL with SQLx
- **Auth:** Keycloak JWT validation
- **Architecture:** Modular Monolith with DDD Bounded Contexts

## Prerequisites

- Rust 1.89.0 with Clippy and rustfmt (pinned in `rust-toolchain.toml`)
- PostgreSQL 14+
- Keycloak instance (for production auth)

## Local Development

For local Rust commands, install [rustup](https://rustup.rs/) and ensure its
`cargo`, `rustc`, `cargo-clippy`, and `cargo-fmt` shims come first on `PATH`.
Rustup installs the pinned toolchain and components automatically. With Nix,
run `nix shell nixpkgs#rustup` before running Cargo or Git hooks. Avoid mixing
tools from system packages and Nix profiles.

From any checkout or git worktree, with Docker and Compose v2.20+:

```bash
./scripts/dev up --json   # Builds, migrates, seeds, and prints the ready URL
./scripts/dev smoke       # Runs a headless browser login and authenticated API check
./scripts/dev down        # Stops this worktree; keeps its database and realm
```

Sign in with `admin@schreinerei.test` / `local-demo-only` for the synthetic
**Demo-Werkstatt** tenant. Each worktree gets its own Compose project, volumes,
and automatically assigned loopback ports. No `.env`, hosted Keycloak, or data
dump is needed. The first run downloads images and compiles the app with the
fast, unoptimized Rust `smoke` profile; subsequent runs reuse Docker's build
cache. CI also caches the Rust dependency layers across runs and builds the
images once for both worktrees. Production images still use `release`.

Use `./scripts/dev ps` and `./scripts/dev logs [service]` to diagnose failures.
Use `./scripts/dev url` to rediscover the running URL, or
`./scripts/dev reset --yes` to delete only this worktree's volumes. Reset after
editing the realm fixture: Keycloak imports it only when the realm is absent.

For backend-only testing, `db --migrate` starts PostgreSQL, applies migrations
for SQLx's compile-time checks, and prints the connection string:

```bash
local_db="$(./scripts/dev db --migrate)" && DATABASE_URL="$local_db" cargo test
```

Use `db` without `--migrate` if you only need a PostgreSQL server. The full
stack uses the production app Dockerfiles, but not Kubernetes/TLS, the landing
page, or live Mollie and Keycloak admin integrations.

### Manual backend setup

### 1. Clone and Setup

```bash
git clone <repo-url>
cd schreinerei
cp .env.example .env
```

### 2. Configure Environment

Create `.env` file:

```env
DATABASE_URL=postgres://user:password@localhost:5432/schreinerei
KEYCLOAK_URL=https://auth.jakob-lingel.dev
KEYCLOAK_REALM=schreinerei
JWT_ISSUER=https://auth.jakob-lingel.dev/realms/schreinerei
APP_HOST=0.0.0.0
APP_PORT=3000
RUST_LOG=debug
```

### 3. Setup Database

```bash
# Create database
createdb schreinerei
```

Migrations run automatically on startup (only unapplied migrations).

Or run manually:
```bash
cargo sqlx migrate run
```

### 4. Run Server

```bash
cargo run
```

Server starts at `http://localhost:3000`

### Faster Rust iteration

Use `SQLX_OFFLINE=true cargo check --all-targets` for quick feedback without
linking binaries. Use `cargo build --timings --bin schreinerei` to profile a
build; Cargo writes the report to `target/cargo-timings/cargo-timing.html`.
Dev and test builds keep source locations for backtraces but omit full debug
symbols to reduce compile time and disk use.

## Testing

### Unit Tests

```bash
cargo test
```

### Type Generation

```bash
cargo export-types
```

This writes the committed Rust-to-TypeScript contract file at `frontend/src/types/generated.ts`.

### Integration Tests

Integration tests require a running PostgreSQL database. They use `sqlx::test` which creates isolated test databases.

```bash
# Ensure DATABASE_URL is set
export DATABASE_URL=postgres://user:password@localhost:5432/schreinerei

# Run all tests including integration tests
cargo test --all

# Run specific integration test file
cargo test --test tenant_isolation_test
```

### Test Database Setup

The `sqlx::test` macro automatically creates a temporary database for each test. No manual setup required beyond having PostgreSQL running.

## Project Structure

```
src/
├── main.rs              # Application entry point
├── lib.rs               # Library root with AppState
├── config.rs            # Configuration loading
├── common/              # Shared types and utilities
│   ├── types.rs         # TenantId, UserId, Role
│   ├── error.rs         # Error types
│   └── db.rs            # Database utilities
├── auth/                # Authentication
│   ├── jwt.rs           # JWT validation
│   ├── jwks.rs          # JWKS client
│   ├── extractor.rs     # Axum extractors
│   └── middleware.rs    # Auth middleware
└── modules/             # Business modules (DDD)
    └── iam/             # Identity & Access Management
        ├── domain/      # Entities, value objects
        ├── application/ # Services, use cases
        ├── infrastructure/ # Repositories
        └── api/         # HTTP routes
```

## API Endpoints

### Health

- `GET /health` - Health check

### IAM (requires auth)

- `GET /api/v1/auth/me` - Get current user
- `PATCH /api/v1/users/me` - Update own profile
- `GET /api/v1/users` - List users in tenant
- `POST /api/v1/users/invite` - Invite user (admin only)
- `PATCH /api/v1/users/:id/role` - Update user role (admin only)

### Inventory (requires auth)

- `GET /api/v1/inventory/categories` - List categories
- `POST /api/v1/inventory/categories` - Create category
- `GET /api/v1/inventory/materials` - List materials
- `POST /api/v1/inventory/materials` - Create material
- `POST /api/v1/inventory/materials/:id/withdraw` - Withdraw stock
- `POST /api/v1/inventory/materials/:id/adjust` - Adjust stock
- `POST /api/v1/inventory/materials/:id/qr` - Generate QR code
- `GET /api/v1/inventory/low-stock` - List low stock items
- `GET /api/v1/inventory/orders` - List order requests
- `POST /api/v1/inventory/orders` - Create order request
- `POST /api/v1/inventory/orders/:id/approve` - Approve order

## API Testing

```bash
# Setup test tenant
./scripts/setup-test-data.sh

# Run API tests (requires Keycloak user with tenant_id attribute)
TEST_USER=your@email.com TEST_PASSWORD=yourpassword ./scripts/test-api.sh
```

See [docs/API-TESTING.md](docs/API-TESTING.md) for detailed setup instructions.

## Database Migrations

```bash
# Create new migration
cargo sqlx migrate add <migration_name>

# Run migrations
cargo sqlx migrate run

# Revert last migration
cargo sqlx migrate revert
```

## Code Quality

```bash
# Format code
cargo fmt

# Lint
cargo clippy -- -D warnings

# Check compilation
cargo check
```

## Selective Checks And Hooks

Use the selective runner to mirror CI without paying for unrelated checks:

```bash
# Fast staged checks, intended for pre-commit
./scripts/ci-selective.sh --staged --fast

# CI-equivalent checks for everything on your branch since it diverged from main
./scripts/ci-selective.sh --branch

# Force both backend and frontend checks
./scripts/ci-selective.sh --all
```

The runner uses these scopes:

- `frontend`: `frontend/**`, `dockerfile.frontend`, `nginx.conf`
- `backend`: `src/**`, `migrations/**`, `Cargo.toml`, `Cargo.lock`, `dockerfile.backend`
- `contract`: backend files that can change `frontend/src/types/generated.ts`
- `shared`: workflow files and `.dockerignore`, which fan out to both backend and frontend checks

That means frontend-only changes skip Rust checks locally and in GitHub Actions, while backend API or ts-rs changes still force the frontend build path.

When Docker-related files change, the full runner also validates the affected image build locally:

- `dockerfile.backend` -> backend image build
- `dockerfile.frontend` or `nginx.conf` -> frontend image build
- `.dockerignore` -> both image builds

To install the versioned hooks for this worktree:

```bash
./scripts/install-git-hooks.sh
```

The installer chains the repo hooks after any existing Beads-managed hooks in the active worktree hook directory.

Installed hooks:

- `pre-commit`: runs full selective checks for staged changes
- `pre-push`: runs CI-equivalent checks for the current branch range
