# Krunch POS & Inventory

M0-M5 are implemented and verified locally: authentication, inventory, purchasing, menu, recipes, production, register, POS, orders, operational receipts, refunds/stock returns, expenses, dashboard, reports and business settings use real Supabase persistence. The final local run passed 59 unit tests, 367 database assertions and 18 real-backend browser tests, plus lint, TypeScript, integration, replay/restore and production build. See [progress](IMPLEMENTATION_PROGRESS.md) and [system specification](KRUNCH_SYSTEM_SPEC.md).

## Local development

Use Node 22.17.1 or a compatible Node 22 release, npm, Docker Desktop's Linux engine, and Supabase CLI **2.90.0** on PATH. CI pins the same CLI version. Use the committed npm lockfile.

```sh
npm ci
supabase start
npm run local:setup
npm run dev
```

The app runs at **http://127.0.0.1:5173**. Krunch uses ports **55321** (API), **55322** (Postgres), **55323** (Studio), **55324** (local email). These avoid another project's default ports. Do not stop or reset unrelated projects.

`local:setup` is explicitly for a disposable test stack: it refuses remote URLs, unexpected ports, unrelated env files and initialized business stores. It creates confirmed local-only `owner-m0@example.invalid`, `cashier-m0@example.invalid` and `outsider-m0@example.invalid` users with password `Krunch-local-test-only-123!`, bootstraps the first owner, verifies repeat bootstrap rejection, configures the cashier and writes ignored public `.env.local` / test metadata. It never writes service-role keys to these files. Rerun setup before browser tests to restore fixture credentials/access; it does not erase posted history.

For a real development store, skip the fixture and follow [operations](docs/OPERATIONS.md) for manual owner bootstrap. Copy `.env.example` to `.env.local` and provide only the public URL and publishable (or compatible local anon) key.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run test:db
npm run test:db:replay
npm run test:api
npm run test:api:m2
npm run test:api:m3
npm run test:api:m4
npm run local:setup
npx playwright install chromium
npm run test:e2e
npm run format:check
npm run build
npm run db:types
```

Database tests are rollback-only pgTAP; isolated replay/restore uses separately owned scratch databases and preserves the current local store; browser tests use real local Auth/Postgres/email. `db:types` replaces generated types only after successful local generation. `npm run local:stop` validates the local target before stopping Krunch containers and retaining their data. To discard local test data, review the target and explicitly run `supabase db reset --local`; that destructive command is not part of routine setup/tests.

CI is defined in `.github/workflows/ci.yml`. Git/origin are configured. The implementation is recorded in feature-grouped local commits; no push or hosted CI run for this release is claimed. Existing history is preserved.

## Boundaries

Auth roles come from current store memberships, never editable metadata. RLS restricts direct API reads; authoritative writes require explicit commands. The owner can configure existing confirmed Auth users as cashiers, activate/deactivate access and inspect their status. Public signup is disabled. Owner membership cannot be modified through cashier administration.

Access is revalidated every 10 seconds and on focus/reconnect/auth refresh. The backend applies deactivation immediately; an open UI may take up to the next successful refresh to discard cached access. Logout/identity changes cancel queries and clear cached data. Query data is not persisted in browser storage. Uncertain financial requests retain a minimal user/store-scoped recovery descriptor in sessionStorage until reconciled; retries reuse the same key.

Hosted deployment/CI, production email, production backup configuration/Storage-file recovery, real measured business onboarding and physical printer calibration remain pending. The local synthetic database restore has passed. See [architecture](docs/ARCHITECTURE.md) and [operations](docs/OPERATIONS.md).
