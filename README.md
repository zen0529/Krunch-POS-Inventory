# Krunch POS & Inventory

M0 implements the local authentication and access foundation. **Inventory, POS, payments and reports are not implemented. Do not use this for business transactions.** See [progress](IMPLEMENTATION_PROGRESS.md) and [system specification](KRUNCH_SYSTEM_SPEC.md).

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
npm run local:setup
npx playwright install chromium
npm run test:e2e
npm run format:check
npm run build
npm run db:types
```

Database tests are rollback-only pgTAP; browser tests use real local Auth/Postgres/email. `db:types` replaces generated types only after successful local generation. `npm run local:stop` validates the local target before stopping Krunch containers and retaining their data. To discard local test data, review the target and explicitly run `supabase db reset --local`; that destructive command is not part of routine setup/tests.

CI is defined in `.github/workflows/ci.yml`; a hosted CI pass is pending until the repository is initialized/pushed. There is currently no `.git` directory, so no commit was created.

## Boundaries

Auth roles come from current store memberships, never editable metadata. RLS restricts direct API reads; authoritative writes require explicit commands. The owner can configure existing confirmed Auth users as cashiers, activate/deactivate access and inspect their status. Public signup is disabled. Owner membership cannot be modified through cashier administration.

Access is revalidated every 10 seconds and on focus/reconnect/auth refresh. The backend applies deactivation immediately; an open UI may take up to the next successful refresh to discard cached access. Logout/identity changes cancel queries and clear cached data. No financial data is persisted in browser storage.

Deployment, production email delivery and backups remain pending. See [architecture](docs/ARCHITECTURE.md) and [operations](docs/OPERATIONS.md).
