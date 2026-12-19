# Krunch implementation progress

Updated: 2026-12-19 (Asia/Manila). Authority: `AGENTS.md` and `KRUNCH_SYSTEM_SPEC.md`.

**Status: M0 complete and verified locally. M1–M5 remain pending. Not ready for business use or deployment.**

## Goal and execution

Deliver the single-store PHP/Asia/Manila POS specified in `KRUNCH_SYSTEM_SPEC.md`, with real Supabase persistence, exact server-side costing, owner/cashier isolation, and verified workflows. Work M0 → M1 → M2 → M3 → M4 → M5; do not mark a milestone complete until its database, reachable UI, and relevant checks pass. Use npm and the existing lockfile. Preserve the starter until its working replacement is verified.

Use domain features and the feature internals in AGENTS.md. Implement critical transactions in PostgreSQL, typed Supabase calls in feature `supabase/`, Query options/keys in `tanstack/`, React bridges in `hooks/`, and pages in `page/`. Cross-feature imports use explicit public APIs. No new production JS/JSX. No sample business figures in production.

## Inspection and decisions

- [x] Read root AGENTS.md and the entire system specification (sections 1–15).
- [x] Visually inspect all 11 PNG references: original four-screen overview/POS/inventory/recipes, Orders, Purchases, Suppliers, Menu, Production, Expenses, Register, Reports, Settings, Sign-in.
- [x] Read reference README: mockup numbers are illustrative; inventory purchases are not expenses; profit charts must not double count.
- [x] Inspect all existing source, manifest, lockfile, Vite/ESLint configuration, HTML, ignore file and README.
- [x] Establish initial state: only the React/Vite JS starter, installed node_modules, npm lockfile; no existing backend, tests, environment files or Git repository.
- [x] Check tools: Node/npm, Docker and Supabase CLI 2.90.0 present; PostgreSQL psql not found.
- [x] Check current Supabase security documentation and changelog before backend design.
- [ ] Initialize Git only if requested; current workspace has no `.git`, so commits/diff checks are unavailable.

Implementation calls: React/Vite/npm now use strict TypeScript, pinned approved packages, shadcn/Tailwind controls, spec tokens, Lucide, Sonner and locally served Inter. M0 exposes only working Workspace/Team access routes. Use text branding until actual artwork is supplied. Auth accounts are provisioned through documented Auth administration; the owner configures cashier memberships through the real UI/RPC. Membership is authoritative on every backend request, never editable JWT metadata. Only local test data was used.

## Environment and external prerequisites

1. npm registry access is restored. Sandbox user-cache access initially failed EPERM; the approved elevated check/install succeeded. `npm ci` now passes, all direct versions are pinned, and npm audit reports zero vulnerabilities.
2. Docker Desktop was started through approved elevation; engine 28.5.1 is running. Another project's 54322 conflict was resolved by moving only Krunch to 55320–55329 (edge inspector 8183). The unrelated project was not stopped or modified. Local Supabase 2.90.0 is running, migrations replayed, database security tests pass.
3. Git initialization/remote, hosted CI, staging/production deployment, production email and backups remain external/unverified. No arbitrary connected project was selected or modified. These do not block local M1 development.

## Scope map and contracts

- Foundation reaches package.json + package-lock.json, TS/Vite/ESLint/Prettier configs, index.html, src/main.tsx, app providers/router/layout, UI primitives, auth feature, shared Supabase client and generated types, env template, local Supabase config/migrations/tests, CI and docs.
- M1 owns inventory, suppliers and purchases; M2 consumes their exact quantity/value ledger and owns catalog/recipes/production; M3 consumes active recipes/balances and owns POS/register/orders/refunds; M4 consumes immutable transaction snapshots; M5 verifies all prior contracts.
- All business records are store-scoped. Cross-store references must be composite foreign keys or equivalently enforced server checks. Cashier projections must omit ingredient costs, inventory values and margins at the database boundary.
- Every command validates actor, active membership, store/entity IDs, sizes/status, idempotency payload; locks in a consistent order; posts snapshots, immutable ledger and audit atomically. An identical replay returns its prior committed result; changed payload rejects. No negative stock, direct financial writes, hidden-UI-only security or posted-history edits.
- Query keys include store and access identity. Mutation effect contracts: checkout/refund → orders, inventory, POS availability, register, dashboard, reports; purchases/payments/returns → purchasing, suppliers, inventory/costs, reports; production/waste/count/adjustment → inventory, recipes/costs, POS, dashboard, reports; expenses → expenses/register/dashboard/reports; settings/membership → settings and affected access/catalog keys. Cancel and clear on logout/access change.

## M0 — Repository and foundations

Local stack and approved dependencies are available. The checks below refer to actual local implementation; hosted CI remains unverified.

- [x] Complete inspection and create this implementation checklist before application code.
- [x] Install/pin compatible approved libraries and synchronize npm lockfile. Support package rationale is in docs/ARCHITECTURE.md; no substitute framework. Removed unused starter tooling and npm CLI package with archive advisories; external CLI version is pinned in CI.
- [x] Replace starter entry/source with React + strict TypeScript, `@/` alias, build/typecheck commands and TS-aware ESLint/Prettier.
- [x] Configure shadcn/ui + Tailwind, spec CSS tokens, Lucide, Inter, shared accessible controls, Sonner.
- [x] Implement shell/routing/protected routes, responsive navigation and route loading/error/empty states without dead module links.
- [x] Configure validated publishable Supabase env; reject secret/service-role keys in client config; ignore all real env files.
- [x] Configure session-isolated Query cache, read retry/freshness defaults and cancellation/clear on identity/store/role changes. Access revalidates every 10 seconds and on auth refresh/focus/reconnect; backend revocation is immediate.
- [x] Initialize local Supabase config with installed CLI; create migration filename with CLI.
- [x] Identity/store/membership/audit migrations and rollback-only pgTAP security tests pass against the local database.
- [x] First-owner admin SQL executed locally; repeat bootstrap rejected. Docs, public env template and env/cache/artifact ignore rules are present.
- [x] Apply foundation constraints, RLS, least-privilege grants, explicit actor/store/role checks and safe function search paths. Local security advisors and SQL lint report no issues.
- [x] Generate database types from the actual migrated local DB.
- [x] Sign-in, logout, restoration, password reset and callback use Supabase Auth and Query mutations/hooks; real local email/browser recovery passed.
- [x] Existing-Auth-user owner bootstrap and cashier provisioning/activation/deactivation UI/RPC; audit and owner-membership protection tested.
- [x] Guarded local-only fixture/setup/stop, rollback DB fixtures, real Auth E2E, CI workflow and updated docs. Hosted CI has not run (no Git/remote).
- [x] Local exit gate: fresh migration replay, login/logout/reset, protected routes, cache cancellation/isolation and direct API owner/cashier/cross-store/deactivation tests pass. Final run results below.

## M1 — Items, suppliers, purchases and stock ledger

Depends on M0 authorization/migrations/client/cache/UI. Deliver backend then UI/tests for each vertical slice.

- [ ] Tables: inventory_items, item_unit_conversions, suppliers, inventory_balances, inventory_movements, purchases, purchase_items, supplier_payments, stock_counts/items, operation_requests. Add scoped FKs, indexes and statuses.
- [ ] Item create/edit/archive, SKU uniqueness, raw/prepared/packaging, g/mL/pcs, reorder thresholds and measured item-specific units; forbid base-unit changes after posting, incompatible conversion and fractional indivisible pieces.
- [ ] Supplier contact/notes/archive, purchase access and actual outstanding balances.
- [ ] Shared transactional ledger receipt/issue logic, numeric(20,6) quantities, high-precision values/WAC, deterministic zero residual handling, last known estimate cost and immutable cost/conversion snapshots.
- [ ] Owner opening stock with known valuation or explicit zero/estimated acknowledgment, adjustments with reason and inbound valuation, waste/spoilage recorded once as loss.
- [ ] Count capture with balance version, atomic posting, stale count rejection and confirmation.
- [ ] Purchase multi-line drafts and finalize, receipt-date metadata without backdating stock, supplier references, WAC, partial/unpaid/full initial payment and later Cash/GCash/Other payments.
- [ ] Purchase returns consume current WAC, record original supplier refund/credit separately and report signed valuation variance. Safe receipt reversal only without subsequent conflicting movements/payments.
- [ ] Search/filter/sort/paginate inventory, low/out badges, detail/recipe usage, movement/purchase/payment histories and safe CSV movement export. Archive item only at zero stock with no active recipe use.
- [ ] Test units, WAC, zero residue, overpayment, duplicate requests, payload conflicts, cross-store references, unauthorized direct writes, stale counts, append-only history and movement/balance reconciliation.
- [ ] Exit gate: actual receipt/payment/adjust/count/waste/return UI workflows and ledger quantity/value reconciliation pass.

## M2 — Menu, recipes and production

Depends on M1 ledger and catalog access. No authoritative seeded prices/portion sizes.

- [ ] Tables: categories, products, product_variants, recipes, recipe_items, production_batches/inputs. Constraints for exactly one target and one active recipe per target; preserve historical rows.
- [ ] Category/product/variant CRUD/archive, descriptions/flavor/portion/SKU/price/active status and validated product images via intended Storage access.
- [ ] Recipe draft/version editor for sale and production targets with yield and normalized inputs/conversion snapshots, no ambiguous duplicates, prepared stock consumption and packaging/add-ons.
- [ ] Activation creates immutable versions; reject self-reference/cycles/inactive inputs. Prevent archive of used ingredients. Require valid recipe for POS availability.
- [ ] Live estimated ingredient/serving cost, unknown cost/conversion warnings, selling price, margin and target-margin price; availability min floor(required stock ratio).
- [ ] Production planned yield, actual input quantities, measured output, cost preview, insufficient-input rejection, atomic input WAC issues/output WAC receipt, immutable snapshots/history.
- [ ] Failed batch records input wastage with no output. Controlled corrections preserve audit. Configure/document one measured oil costing mode and avoid duplicate consumption/expenses.
- [ ] Test production fixture in spec §12.2, fractional output WAC, failed batch, cycle/version protection, immutable historical costing, actual-yield edge cases and shared input aggregation.
- [ ] Exit gate: actual sauce production and costed active meal recipe work from UI with stock/value assertions.

## M3 — POS, shifts and orders

Depends on M2 sale recipes and M1 ledger. Implement shift backend before checkout.

- [ ] Tables: register_shifts/movements, orders/items/consumptions, payments, refunds and authorized-return references. Document numbers, snapshot fields, scoped FKs and constrained transitions.
- [ ] Shift open with starting cash, one open per cashier; own shift projection, owner history, manual owner-approved pay-in/out with reason.
- [ ] Shift close and checkout serialize on same lock; immutable expected/count/difference and mandatory discrepancy note. GCash never changes drawer cash.
- [ ] POS searchable/category cards, neutral images when absent, stock estimate, touch quantity controls, local cart, notes/order type and cancel with no posting effect.
- [ ] Checkout quote contains prices/recipe versions; backend rejects stale quotes and validates all quantities/discount permissions/current status/shift/stock/payment/reference inputs.
- [ ] Cash tender >= total, deterministic change; GCash manual received confirmation and optional reference; one payment method; owner discretionary discount only.
- [ ] Atomic checkout recalculates exact totals and aggregated ingredient requirements, issues WAC stock and writes order/payment/consumption/register/audit in a single transaction; rollback any error.
- [ ] Persist request key for pending checkout; disable repeats, preserve cart on failure, reconcile lost response with same key/payload. Clear only after committed result; show receipt/order number/new order.
- [ ] Orders search/date/payment/cashier/status filters and pagination, own cashier scope, immutable detail, owner-only cost fields and 80mm/standard operational receipt printing.
- [ ] Owner full/partial actual refund in original payment method, reason and cumulative cap, idempotency and posting-date impact. Prepared food defaults to no stock/COGS reversal. Cash refund requires open drawer shift.
- [ ] Explicit safe unopened return capped at original consumption less returns, original issue cost and audited actor; never automatic refund restock.
- [ ] Test Cash/GCash fixture, shared ingredient oversell, last-serving concurrency, checkout/shift-close races, price/version conflicts, payment failures, lost response, injected rollback, excess/replayed refund and returns.
- [ ] Exit gate: real Cash/GCash sale, receipt, refund and shift close reconcile; oversell and duplicate requests reject safely.

## M4 — Expenses, dashboards and reports

Depends on M1–M3 immutable posting records. Financial dates use inclusive local start/exclusive next day Asia/Manila.

- [ ] Expense table/categories: description, operating/capital, exact amount, actual method/date, notes, private validated receipt upload. No inventory purchase or duplicate waste expense.
- [ ] Owner expense posting and reasoned audited void/reversal; optional actual drawer payout exactly once and reversal drawer effects.
- [ ] Owner-only database aggregations: gross sales/discounts/refunds/net sales, order count/AOV/units, historical COGS/gross profit, operating/wastage loss/net operating profit, capital separately, purchase receipt value versus actual payments/outstanding, purchase-return variance and method cash flows.
- [ ] Refunds/expenses follow posting/effective timestamps without rewriting original sales date; shift discrepancies are reported, not expensed twice.
- [ ] Dashboard Today/Yesterday/7 days/This month/Custom, real daily/hourly Recharts series, top product/flavor units/revenue, payment breakdown, low-stock actions and clear zero/error/loading states.
- [ ] Reports Sales/Products/Inventory/Purchasing/Expenses/Profit/Cash flow with date/filter/pagination and real historical snapshots.
- [ ] Filter-consistent CSV for every report with quoting/newline/delimiter handling, formula escaping, currency/unit headers and Manila date values.
- [ ] Test mandatory financial fixture §12.1 and batch fixture §12.2, Manila midnight and later-date refunds, voids, no purchase/COGS/wastage double counting, zero/negative sales margin and CSV injection.
- [ ] Exit gate: UI report totals and exports reconcile exactly with fixtures and date windows.

## M5 — Security, UX and deployment readiness

Depends on all previous gates.

- [ ] Complete business settings/contact/logo, receipt header/footer, thresholds, default methods/categories and user administration with actual server permissions.
- [ ] Review every public table/view/function/Storage bucket: RLS, least privilege, explicit membership, safe cost projections, private definer helpers, fixed search_path, revoked default EXECUTE, no direct authoritative writes.
- [ ] Validate IDs/enums/numbers/text/attachments at server boundaries, normalized meaningful error codes, no leaked credentials or sensitive logs, audit actor/reason/entity for every sensitive change.
- [ ] Confirm all cache effects, stale/refetch/error/loading/empty states, identity/store/permission isolation, bounded safe read retry, no blind financial-write retry or optimistic finality.
- [ ] Verify desktop/tablet/mobile keyboard and touch, focus/labels/dialogs, AA contrast, no dead controls/overflow, useful empty onboarding, no offline/payment/tax/food-safety claims.
- [ ] Run all unit, DB integration/concurrency and real-backend Playwright tests; repair every discovered important issue.
- [ ] Run lint, strict TS, formatting, build, dependency/lockfile review, migration replay, DB advisors and security review; CI passes from fresh install.
- [ ] Document setup, Auth redirects/reset/email, first owner/cashier, real measured data entry, migrations/types, troubleshooting and Vercel SPA/HTTPS config.
- [ ] Document actual Supabase plan backup capability, owner backup procedure and non-production restore rehearsal. Mark backup/deployment pending until verified.
- [ ] Deploy only to explicitly authorized staging/production; no demo seed in production. Verify URL/HTTPS/routes/Auth and authorized smoke transactions if credentials/authorization arrive.
- [ ] Audit all §14 Definition of Done checkboxes individually; no required module or gate may be silently waived.

## Mandatory acceptance tracker (all pending)

Financial fixture §12.1: paid receipts ₱490; chicken 2000g/value ₱440/WAC ₱0.22; packaging 50/value ₱50; meal ₱100/COGS ₱34. Cash two-meal sale: change ₱50, COGS ₱68, expected drawer ₱700. GCash third meal: cumulative COGS ₱102, drawer ₱700. Outside-drawer expense ₱20. Cash refund ₱50/no restock: net sales ₱250, gross profit ₱148, net operating profit ₱128, drawer ₱650. Close ₱645: difference -₱5. Remaining inventory ₱388. Replay keys: no duplicate effects; changed payload rejects.

Batch fixture §12.2: receive A1000g/₱100 and B500g/₱100; issue A500g/B250g to sauce600g/₱100; sell sauce60g → sauce540g/₱90, COGS₱10 with unchanged raw stocks; waste sauce60g → loss₱10 without duplicate COGS/expense.

- [ ] T01 owner/cashier/unauthenticated routes and direct API projections (M0/M5).
- [ ] T02 cross-store entity IDs (all command milestones).
- [ ] T03 kg and configured pack conversion snapshots (M1).
- [ ] T04 unpaid/partial purchase plus later payment (M1).
- [ ] T05 stale stock count after sale (M1/M3).
- [ ] T06 shared-ingredient cart oversell (M3).
- [ ] T07 concurrent last-serving checkouts (M3).
- [ ] T08 failure after partial checkout work rolls everything back (M3).
- [ ] T09 lost response then identical key (M3).
- [ ] T10 changed price/recipe quote conflict (M2/M3).
- [ ] T11 insufficient cash/invalid GCash confirmation (M3).
- [ ] T12 cancelled unpaid cart has no ledger/financial effect (M3).
- [ ] T13 refund excess/replay (M3).
- [ ] T14 no-restock prepared refund preserves COGS (M3).
- [ ] T15 capped unopened return/original issue cost (M3).
- [ ] T16 unchanged historical snapshots after price/recipe/cost changes (M2–M4).
- [ ] T17 fractional-cost zero-stock value reconciliation (M1/M2).
- [ ] T18 concurrent close/checkout serialization (M3).
- [ ] T19 Manila midnight/later refund buckets (M4).
- [ ] T20 expense correction and drawer/non-drawer effects (M4).
- [ ] T21 discount authorization/revenue and correct change (M3).
- [ ] T22 deactivated membership immediately rejected (M0/M5).
- [ ] T23 cashier direct costing reads denied (M0–M5).
- [ ] T24 archive used entities/cyclic recipes rejected (M1/M2).
- [ ] T25 safe CSV delimiters/newlines/formulas (M4).
- [ ] T26 insufficient batch/zero normal yield/valid failed batch (M2).
- [ ] T27 current WAC return valuation versus supplier credit variance (M1/M4).
- [ ] T28 reload/second-device persistence (M3/M5).
- [ ] T29 responsive keyboard/touch, empty/error states (all UI/M5).
- [ ] T30 refund/purchase/count/expense/user audit trail (all command milestones).
- [ ] T31 ledger quantity/value sum equals balances (M1–M5).

## Historical verification (2026-12-18; superseded by the current results below)

- `docker info --format '{{.ServerVersion}}'`: failed, Docker engine pipe missing.
- `supabase --version`: 2.90.0.
- `npm view typescript version`: failed ENOTCACHED under managed offline policy.
- `npm --offline=false --cache .npm-cache view typescript version`: unable to access registry; cancelled without installing.
- Follow-up retry with `--offline=false --fetch-retries=0 --fetch-timeout=10000`: failed ECONNREFUSED at managed proxy 127.0.0.1:9. Overriding npm offline mode alone does not restore network access. Docker recheck still reports the missing Linux engine pipe. Host network access and Docker startup remain required; no sandbox bypass was attempted.
- `supabase init`: succeeded, local config created.
- `supabase migration new identity_and_store_security`: succeeded, filename reserved; not a passed migration.
- `supabase start`: failed, Docker Desktop Linux engine pipe missing; no migration applied.
- `supabase test db --local`: failed to connect to 127.0.0.1:54322; no SQL assertions executed. No RED/GREEN behavior verification is claimed.
- `npm run lint`: **passed** (exit 0), existing JS starter only; does not validate SQL or a TypeScript application.
- `npm run build`: **passed** (exit 0), Vite 8.4.4, 22 modules, existing starter only. Build artifacts are ignored.
- Typecheck, unit, financial/database acceptance, Auth/browser E2E, formatting and CI: **not run / not configured** because their approved dependencies/backend are unavailable.
- Dependency review: package.json/package-lock.json remain unchanged; no substitute or additional direct dependency was installed. Required approved stack still pending.
- Security self-review tightened the audit actor relationship to a store-scoped membership FK, removed inherited/public write grants, and blocked audit UPDATE/DELETE/TRUNCATE. This is source inspection, not security-test evidence.
- No application behavior, migrated schema, owner bootstrap or milestone exit gate has been verified. No remote database, deployed site, backup or payment operation was touched.

## Current verification (2026-12-19)

- npm 10.9.2 / Node 22.17.1; approved elevated registry check resolved TypeScript 7.1.2. Installed TypeScript 6.0.3 was npm's compatible stable selection; actual installed versions are pinned in package.json/lockfile.
- Docker Desktop started with approval; `docker info --format '{{.ServerVersion}}'` returned **28.5.1**. Krunch alone uses 5532x ports to avoid another existing local project.
- `supabase start`: passed on the dedicated ports. `supabase db reset --local`: passed against only the newly created disposable Krunch fixtures, replaying all three migrations. No unrelated project or remote database was changed.
- `supabase test db --local`: **32 assertions passed**, including RLS/grants, cross-store reads/commands, metadata spoofing, deactivation, audit append-only and owner-membership protection. New cashier-command assertions failed first (4/32) before implementation, then passed.
- `supabase db advisors --local --type security --fail-on error`: **no issues**. `supabase db lint --local --schema public,private --fail-on error`: **no schema errors**.
- Actual public database types generated successfully; `npm run db:types` retains existing types if generation fails.
- `npm run local:setup`: passed from the fresh replay, executed owner bootstrap and verified repeat rejection. Guarded fixture only; test passwords are explicit local-only data and no privileged key is written to the browser env/test metadata.
- `npm ci`: **passed**, 368 packages installed, **0 vulnerabilities**. No alternative framework/cache/icon/chart dependency introduced. Support packages documented in architecture. External CLI 2.90.0 is pinned in CI; the npm CLI package was removed after its archive dependency audit failed.
- `npm run lint` / `npm run typecheck`: **passed**, covering application, tests, tooling scripts and config.
- `npm test`: **14 tests passed** across env validation, cache isolation/cancellation, auth schemas and React form validation/error handling. Env rejection tests failed before implementation, then passed. Sandboxed worker spawning failed EPERM; approved elevated execution passed.
- `npm run test:e2e`: **7 real-backend Chromium tests passed** (owner/cashier/outsider routes, restoration/logout, team mutation/cache refresh, no-reload deactivation, direct grants/audit, public signup rejection, mobile controls and real local email/password recovery). SDK test import uses its CommonJS entry to avoid the reproduced Node 22.17 ESM loader failure; browser code uses the normal module.
- Fresh independent review found one Important issue: membership cache could survive indefinitely in an open tab. The regression failed without reloading, then passed after 10-second access revalidation/background refresh and same-user Auth-event invalidation. Backend revocation remains immediate. Review also identified stale docs (updated) and an empty reserved migration (already applied, retained with explanatory comment).
- Final production build, lint, strict typecheck and formatting check **passed** after clean installation and migration replay. Build retains a bundle-size advisory (~503 kB application chunk); defer splitting until later features establish useful route boundaries. Desktop/mobile sign-in and desktop workspace were visually inspected against the supplied sign-in/settings references. The rendered screenshot recapture test passed. `npm run db:types` passed and local fixture credentials/access were restored after password recovery testing.
- CI workflow includes install, local DB, lint/typecheck/format/unit/DB/build/E2E, but hosted execution is **not verified** without a Git repository/remote. No commit, deployment, production email, backup or payment operation is claimed.

## Exact next steps

1. M0 is locally functional. Use README commands to start the app and restore local fixtures before E2E; default owner is `owner-m0@example.invalid` / `Krunch-local-test-only-123!` on the disposable local stack only.
2. Resume **M1** from the checklist: inventory item/unit/supplier schema and owner CRUD, then exact ledger/balance receipts/opening/adjust/count/waste, purchasing/payments/returns and actual UI/tests. Reinspect the corresponding UI references before each screen. Do not seed authoritative business prices or portions.
3. Continue M2–M5 in dependency order. M0 does not satisfy the whole-system Definition of Done. Add costing-safe projections, transactional idempotency/concurrency tests and cache invalidation per milestone.
4. Git/remote initialization, hosted CI, deployment targets, real business setup, production email and backup/restore remain external or later work. Do not modify arbitrary connected projects. Current setup details are in README.md and docs/OPERATIONS.md.

## Definition of Done sign-off (all still pending)

## 14. Definition of Done — do not declare completion prematurely

The system is considered fully functional within the defined release scope when:

- [ ] An owner can securely sign in, create/configure a cashier, and configure actual store data.
- [ ] Every in-scope module has real persistent backend functionality, reachable UI and appropriate permissions.
- [ ] An owner can register purchases and payments, inspect stock, adjust/count stock, record waste, prepare batches, activate recipes and estimate accurate menu costs.
- [ ] A cashier can open a shift, complete orders with Cash/recorded GCash, receive a reliable order number and print an operational receipt.
- [ ] Inventory deductions, costs and payment/financial records are transactional, concurrency-safe and idempotent.
- [ ] Posted history persists, remains auditable and cannot be silently rewritten.
- [ ] Refund and cancellation workflows reconcile financial and stock effects correctly.
- [ ] Reports and the dashboard use real data, show clear financial categories and pass the numerical acceptance fixtures.
- [ ] Low-stock alerts are visible, and product availability reflects current required ingredients.
- [ ] Responsive layouts follow the owner mockup's visual direction and palette; controls are functional, accessible and readable.
- [ ] RLS/security tests verify real protections including cross-store and cashier access.
- [ ] All required migrations, local setup, test seed, env template, operations docs and CI are included.
- [ ] Lint, typecheck, unit tests, database integration, Playwright E2E and production build pass, or any unrun/failing item is explicitly reported as an incomplete gate.
- [ ] No mock-only transactions, dummy charts, dead buttons, TODO placeholders for required behavior, leaked credentials or hardcoded business totals remain.
- [ ] Dependency audit confirms the approved stack, consistent shadcn/ui + Tailwind, Lucide icons, Recharts charts and TanStack Query caching; any exceptions have explicit owner approval.
- [ ] Feature boundaries and co-location follow AGENTS.md; test cache invalidation after related mutations, stale data protection at checkout and cache isolation on logout/role change.
- [ ] Any actual deployment, backup, printer or payment integration claim is backed by verification; external prerequisites not available during implementation are explicitly disclosed.
