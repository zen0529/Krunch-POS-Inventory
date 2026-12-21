# Krunch implementation progress

Updated: 2026-12-20 (Asia/Manila). Authority: `AGENTS.md` and `KRUNCH_SYSTEM_SPEC.md`.

**Status: M0-M5 implemented and verified locally. Hosted Supabase schema and first owner are now deployed and verified on krunchDB (ldckznefmzvcwkfnbkue). The owner reports CI and Resend setup complete; hosted browser workflows, email delivery, production backups and measured business onboarding remain unverified. Physical printer setup is deferred by the owner and is not a current release blocker.**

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
- [x] Final workspace recheck: Git exists, with origin https://github.com/zen0529/Krunch-POS-Inventory.git and baseline commit af6587d. Existing history is preserved. The owner subsequently authorized feature-grouped local commits; no push is authorized or claimed.

Implementation calls: React/Vite/npm now use strict TypeScript, pinned approved packages, shadcn/Tailwind controls, spec tokens, Lucide, Sonner and locally served Inter. M0 exposes only working Workspace/Team access routes. Use text branding until actual artwork is supplied. Auth accounts are provisioned through documented Auth administration; the owner configures cashier memberships through the real UI/RPC. Membership is authoritative on every backend request, never editable JWT metadata. Only local test data was used.

## Environment and external prerequisites

1. npm registry access is restored. Sandbox user-cache access initially failed EPERM; the approved elevated check/install succeeded. `npm ci` now passes, all direct versions are pinned, and npm audit reports zero vulnerabilities.
2. Docker Desktop previously ran engine 28.5.1. Another project's 54322 conflict was resolved by moving only Krunch to 55320–55329 (edge inspector 8183). The unrelated project was not stopped or modified. The owner restarted Krunch on 2026-12-20; Auth health, fixture setup and real DB/API/browser verification now pass. The earlier managed Docker pipe denial is resolved for ongoing development.
3. Git/origin are present on final recheck; initial no-Git notes below are historical. The hosted rollout checkpoint at the end supersedes earlier local-only deployment notes: the explicitly selected krunchDB project now has the schema and authorized owner. Hosted CI and Resend setup are owner-reported; delivery, Vercel browser workflows and production backups remain unverified.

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

### Current execution plan (2026-12-19 continuation)

The existing specification supplies the design and authorizes inline implementation. Work in place because this directory has no Git repository. No dependencies added.

- [x] Inventory slice: database assertions for owner-only item/conversion commands, opening/adjustment/waste, idempotency, exact WAC, count staleness and ledger reconciliation in `supabase/tests/inventory_ledger.test.sql`; migrations applied locally and types generated.
- [x] Reachable inventory UI: `src/features/inventory/{supabase,tanstack,hooks,components,page}`, schemas and unit tests; `/inventory` and owner navigation in `src/app/App.tsx`; real backend E2E in `tests/e2e/inventory.spec.ts`.
- [x] Suppliers/purchasing slice: supplier editor/archive, purchase drafts/posting/payments/returns/reversals, scoped transaction commands, supplier balances, filtered lists and paginated histories. Types, Query effects, owner routes and real API/browser tests are present.
- [x] Verify M1 using lint, typecheck, unit, DB, E2E and build; inspect responsive UI. Then proceed to M2 without declaring M1 complete on static checks alone.

Review focus: reject non-finite/excess-precision quantities, preserve request payload on ambiguous network failures, serialize counts with issues, prevent cashier costing reads, prevent archive/base-unit edits racing with stock commands. Unit/conversion snapshots must survive later configuration edits.

Current environment: direct Docker/process commands intermittently report Access is denied/EPERM; the repository npm commands and Supabase CLI have run successfully. Vitest now uses its supported threads pool and `npm test` works. No approval escalation or remote project was used.

Historical M1 evidence (2026-12-19; fresh 2026-12-20 verification is recorded under M2): all **13 migrations replayed successfully** against the guarded disposable local test stack; generated types refreshed. Fresh replay database suite: **102 assertions passed**. Last real API suite passed, including partial/later payment, WAC, return variance, supplier refund, duplicate receipt, concurrent issue, stale count, nested count projections, supplier search, exact decimal exports and role isolation. Last complete browser run: **10 passed**, including desktop/mobile inventory, filtered CSV download, count, actual supplier/purchase/payment/return/refund, receipt reversal and concurrent final-stock issues; screenshots visually inspected. After the final readable-error change: **24 unit tests**, strict typecheck, lint, formatting and production build passed. Security/performance advisors and SQL lint found no issues. npm audit: **0 vulnerabilities**, manifest/lockfile direct versions match, no new dependencies. Production build retains a ~612 kB application-chunk advisory; route splitting remains M5 work.

Review fixes: preserve purchase base-unit snapshots and reject mismatched posting; use null-safe revision comparisons to stop null-version bypass. Regression assertions failed before fixes, then passed. Existing password recovery E2E now restores its fixture password so subsequent tests can log in. New schema metadata backfill temporarily suspends only the posted-line protection trigger inside the migration transaction; original financial quantities/values are unchanged and protection is restored.

Historical blocker after fresh replay (resolved 2026-12-20): Auth health returned HTTP 502, with no `supabase_auth_admin` DB connections. The documented `npm run local:stop` preserved this project's Docker volume, but `supabase start` is denied access to the Docker named pipe in the managed session. **The Krunch local stack is currently stopped.** The owner has been asked to run `supabase start` in the repository from a normal terminal. No production service or unrelated Docker project was changed. Fresh fixture restoration/API/browser rerun remain incomplete; older browser/API passes above are not a claim that the stopped stack works now.

Continuation recheck (2026-12-19): Auth health still cannot connect; `npm run test:db` exits 1 because port 55322 actively refuses connections; `supabase start` again exits 1 with Access is denied on `dockerDesktopLinuxEngine`. No assertions ran. This is the same external prerequisite, not a test failure in the new assertions. Restore the backend before advancing beyond the M1 gate.

Historical M1 gate notes (subsequently satisfied on 2026-12-20): restore local backend, run guarded fixture setup, execute the newly added own-store/foreign-supplier/item and multi-line rollback assertions, then run all gates against the fresh replay and review any failures. The new assertions check draft restoration, stock quantity/value, movements, payment, audit and idempotency-claim rollback; they are written but unrun while the backend is stopped. Formatting passed after this test-only addition. Count base-unit regressions and zero-residue fractional-cost cases previously passed. Full exports include more than one displayed page and use exact decimal strings. Item recipe usage and active-recipe archive restrictions connect in M2 when recipes exist. Keep the full-system goal active.

- [x] Tables: inventory_items, item_unit_conversions, suppliers, inventory_balances, inventory_movements, purchases, purchase_items, supplier_payments, stock_counts/items, operation_requests; scoped FKs, indexes and statuses.
- [x] Item create/edit/archive, SKU uniqueness, raw/prepared/packaging, g/mL/pcs, reorder thresholds and measured units; base-unit locking, compatible conversion and indivisible pieces.
- [x] Supplier contact/notes/archive editor, purchase access and actual outstanding/credit balances.
- [x] Shared transactional ledger receipt/issue, numeric(20,6) quantities, high-precision values/WAC, zero residual handling, last known cost and immutable snapshots.
- [x] Owner opening stock with explicit valuation/zero acknowledgement, adjustments with reason/inbound valuation, waste recorded once as loss.
- [x] Count capture with balance/base-unit snapshots, atomic posting, stale rejection and confirmation.
- [x] Purchase drafts/posting, receipt-date metadata without stock backdating, supplier references, WAC and partial/unpaid/full/later recorded payments.
- [x] Purchase returns at current WAC with original supplier credit/refund and signed variance; safe unpaid receipt reversal.
- [x] Search/filter/sort/paginate inventory, low/out badges, detail, movement/purchase/payment histories and safe filtered CSV export; archive only at zero stock.
- [x] M2 integration: show recipe usage and reject archive of ingredients referenced by active recipes.
- [x] Test units, WAC, zero residue, overpayment, duplicate requests, payload conflicts, cross-store references, unauthorized direct writes, stale counts, append-only history and movement/balance reconciliation.
- [x] Exit gate: actual receipt/payment/adjust/count/waste/return UI workflows and ledger quantity/value reconciliation pass (fresh 2026-12-20 run).

## M2 — Menu, recipes and production

Depends on M1 ledger and catalog access. No authoritative seeded prices/portion sizes.

2026-12-20 resume: owner restarted local Supabase; Auth health HTTP 200. Guarded fixture setup succeeded. Fresh verification: **116 database assertions, real M1 API checks, 24 unit tests and 10 Chromium E2E passed**. Lint, TypeScript (through build), formatting and production build passed. This resolves the stopped-stack blocker recorded above; M1 exit gate is closed. Build still reports the documented bundle-size advisory. Recipe-usage/archive integration is explicitly owned by M2.

Execution order: catalog schema/RLS/RPC assertions and menu CRUD with validated image storage; recipe draft/version/activation and live costing with cycle/archive rules; transactional normal/failed production and immutable input/output history; UI, integration/concurrency/browser verification of the sauce fixture. Reach callers, generated DB types, feature services/keys/hooks/pages, routes, tests and operations documentation for each slice. Preserve all existing ledgers and test fixtures; no reset is needed.

- [x] Tables: categories, products, product_variants, recipes, recipe_items, production_batches/inputs. Constraints for exactly one target and one active recipe per target; preserve historical rows.
- [x] Category/product/variant CRUD/archive, descriptions/flavor/portion/SKU/price/active status and validated product images via intended Storage access.
- [x] Recipe draft/version editor for sale and production targets with yield and normalized inputs/conversion snapshots, no ambiguous duplicates, prepared stock consumption and packaging/add-ons.
- [x] Activation creates immutable versions; reject self-reference/cycles/inactive inputs. Prevent archive of used ingredients. The POS consumer of active recipes follows in M3.
- [x] Live estimated ingredient/serving cost, unknown cost/conversion warnings, selling price, margin and target-margin price; availability min floor(required stock ratio).
- [x] Production planned yield, actual input quantities, measured output, cost preview, insufficient-input rejection, atomic input WAC issues/output WAC receipt, immutable snapshots/history.
- [x] Failed batch records input wastage with no output. Controlled corrections preserve audit. Document measured normal oil consumption in recipes and discard as wastage; avoid duplicate consumption/expenses.
- [x] Test production portion of spec §12.2, fractional output WAC, failed batch, cycle/version protection, immutable historical costing, actual-yield edge cases and shared input aggregation. Actual sale and subsequent wastage portion is an M3 integration gate.
- [x] Exit gate: actual sauce production and costed active meal recipe work from UI with stock/value assertions.

M2 current evidence: five new additive migrations applied (catalog, recipes/production, lock order, scoped conflict/retirement, audit snapshots/item usage). Generated public types refreshed. **167 database assertions pass** including the sauce conservation fixture, failed-batch wastage, insufficient-input rollback, cycle rejection, immutable version history, recipe retirement/archive, exact menu prices and audit snapshot. Catalog browser workflow (real public image upload, category/product/variant persistence and archive/mobile layout) passed in an **11-test Chromium suite** before the production UI was added. Two component regressions failed with refreshed revision 2, then passed with the original revision captured. No new dependencies. A source review found and confirmed fixes for cross-store upsert conflict predicates, editor stale-version overwrites and missing independent recipe retirement; true concurrent cross-store UUID-collision runtime coverage remains pending. Active recipes protect inventory archive/base-unit/type edits. Item-usage links and the full recipes/production UI are now implemented; final typecheck/browser run is in progress, so those checklist items remain open until verified.

## M3 — POS, shifts and orders

Depends on M2 sale recipes and M1 ledger. Implement shift backend before checkout.

M2 final checks: **167 database assertions, 32 unit tests and 12 real-backend Chromium tests pass**. M1 and M2 API suites pass; M2 verifies concurrent final-input batch exclusion, simultaneous identical-key replay, exact nested projections, recipe usage and cashier cost/Storage restrictions. Latest build/typecheck and lint passed; SQL lint/security advisors report no issues. Production, costing and mobile screenshots inspected. Review fixes additionally keep recipe header/lines in one server snapshot and keep uncertain production retries reachable after retirement (targeted regression failed first, then passed). Stock mutations now invalidate purchase reversal eligibility too (regression failed first, then passed). Build retains ~660 kB app-chunk advisory for M5 splitting. No dependency added. Full-system and hosted deployment gates remain incomplete.

M3 execution plan: (1) shifts, own-cashier/owner projections, audited pay-ins/outs and immutable closing reconciliation; (2) sale catalog/quote and transactional checkout with shift → recipe → sorted item locks, immutable order/payment/consumption snapshots and persisted retry keys; (3) reachable register/POS/orders/receipt UI; (4) owner refunds and explicit original-cost unopened returns; (5) spec cash/GCash/refund fixtures, concurrency/rollback/cache tests and all quality gates. Minimal policy: staff open/close their own drawer; owner can review all drawers and authorize discretionary movements. GCash is recorded only and never enters drawer cash.

M3 earlier checkpoint (superseded by verification below): register schema/RLS/commands and reachable register UI are implemented. **13 real-backend Chromium tests pass**, including actual cashier opening ₱500, separate owner session authorizing ₱100 pay-in / ₱50 payout, mandatory note for closing ₱545 against expected ₱550, persistent -₱5 discrepancy and mobile overflow check. Register TypeScript and lint passed; security advisor reported no issues. Checkout schema plus safe POS catalog projection and `post_checkout` are now applied: **212 database assertions pass** across seven test files. The database Cash/GCash fixture verifies exact ₱102 historical COGS / ₱388 remaining stock, tender/change, no GCash drawer effect, replay, cashier cost/order isolation, discretionary-discount denial, stale quote and closed-shift rejection. Checkout has no UI yet; further rollback/concurrency tests, refunds/returns, receipt and cache/persisted retry handling remain required. Independent source review of the two M3 migrations is running.

- [x] Tables: register_shifts/movements, orders/items/consumptions, payments, refunds and authorized-return references. Document numbers, snapshot fields, scoped FKs and constrained transitions.
- [x] Shift open with starting cash, one open per cashier; own shift projection, owner history, manual owner-approved pay-in/out with reason.
- [x] Shift close and checkout serialize on same lock; immutable expected/count/difference and mandatory discrepancy note. GCash never changes drawer cash.
- [x] POS searchable/category cards, neutral images when absent, stock estimate, touch quantity controls, local cart, notes/order type and cancel with no posting effect.
- [x] Checkout quote contains prices/recipe versions; backend rejects stale quotes and validates all quantities/discount permissions/current status/shift/stock/payment/reference inputs.
- [x] Cash tender >= total, deterministic change; GCash manual received confirmation and optional reference; one payment method; owner discretionary discount only.
- [x] Atomic checkout recalculates exact totals and aggregated ingredient requirements, issues WAC stock and writes order/payment/consumption/register/audit in a single transaction; rollback any error.
- [x] Persist request key for pending checkout; disable repeats, preserve cart on failure, reconcile lost response with same key/payload. Clear only after committed result; show receipt/order number/new order.
- [x] Orders search/date/payment/cashier/status filters and pagination, own cashier scope, immutable detail, owner-only cost fields and 80mm/standard operational receipt printing.
- [x] Owner full/partial actual refund in original payment method, reason and cumulative cap, idempotency and posting-date impact. Prepared food defaults to no stock/COGS reversal. Cash refund requires open drawer shift.
- [x] Explicit safe unopened return capped at original consumption less returns, original issue cost and audited actor; never automatic refund restock.
- [x] Test Cash/GCash fixture, shared ingredient oversell, last-serving concurrency, checkout/shift-close races, price/version conflicts, payment failures, lost response, injected rollback, excess/replayed refund and returns.
- [x] Exit gate: real Cash/GCash sale, receipt, refund and shift close reconcile; oversell and duplicate requests reject safely.

## M4 — Expenses, dashboards and reports

M3 exit verification (2026-12-20): **253 database assertions, 38 unit/component tests, 14 real-backend Chromium tests pass**. M1/M2/M3 API scripts pass. M3 API concurrency verifies final-serving exclusion, simultaneous identical keys, checkout/close serialization, concurrent refund/return caps, safe nested financial projections and cashier cost isolation. Browser tests commit and deliberately drop checkout/refund/return responses, reload and replay the same saved requests with one effect; checkout additionally survives a rejected authorization retry. Browser PDF verifies one 80 mm operational receipt page; actual hardware remains unverified. Unpaid-cart cancellation creates no order. Desktop/mobile receipt/POS and owner correction screenshots inspected. Lint, strict TypeScript via production build, Prettier, SQL lint and security advisor pass. Build app chunk ~710 kB remains an M5 splitting task. No dependencies added.

Review fixes: recovery keys survive authorization/key conflicts and component remounts; financial command payloads are validated before persistence; return value uses cumulative proportional allocation. Tiny-value real-ledger regression failed three assertions before the fix and now reconciles the full original issue value. Owner multi-line discretionary discount allocates exactly three centavos; GCash never affects drawer cash. Full mandatory purchase/expense/refund numerical report fixture remains M4 work. New migrations are append-only; no reset or remote/production action performed.

M4 execution plan: (1) owner expense categories, immutable postings/reversals and private receipts, optional actual drawer movements; (2) exact owner-only sales/COGS/expense/purchase/cash-flow aggregations with Manila windows and posting-date refunds/returns; (3) reachable responsive expense/report/dashboard UI using real Query data, Recharts and TanStack Table; (4) filter-consistent escaped CSV; (5) mandatory financial and batch fixtures, date/reversal/isolation tests, independent review and all milestone checks. Defaults are configurable labels, never seeded business amounts. Purchases, COGS, losses, operating expense and capital outflows remain separate.

M4 checkpoint (2026-12-20): expenses/categories, immutable reversals and private receipt Storage are implemented, with reachable list/post/detail/reversal UI. Browser expense tests verify an actual private upload/download, denied cashier signed-URL creation, outside/drawer cash and saved-key replay after lost post/reversal responses. Shared recovery/image validation moved into `src/lib/` for actual cross-domain reuse; shared open-drawer queries now belong to Register. Menu growth exposed an unreachable Sign out control; desktop sidebar now scrolls and the full **15-test browser suite passes**. Current **38 unit tests and 299 database assertions pass**. Typecheck/lint passed after expense UI; formatting/build and expanded report checks remain to run.

Report backend applied through 20261220115505: owner-only `report_data`, economic-event aggregation, exact profit derivation, Sales/Products/Inventory/Purchasing/Expenses/Profit/Cash-flow rows and one-snapshot export mode. The mandatory purchase/sale/outside-expense/refund/closing fixture proves net sales250, COGS102, operating expense20, net operating profit128, purchase spending490, inventory388, aggregate business cash flow-260 and a separately disclosed drawer shortage5. Product category snapshots now preserve the original category after later edits; legacy disposable orders honestly say Uncaptured rather than inventing history. Product-union column regression failed before correction, then all report kinds passed. SQL lint passes. Independent M4 review is requested; report/dashboard UI, CSV integration, later-date/refund/batch/reversal cases and final milestone gates are still pending.

M4 second checkpoint (2026-12-20): owner report/dashboard routes now use typed `report_data` through scoped TanStack Query, real Recharts, TanStack Table, date presets/custom dates, variant/flavor/category views, current low/out-stock actions and full filtered CSV. Purchasing now has ingredient received-cost totals (distinct from actual supplier payments). Sales UI and CSV include recorded Cash/GCash payment totals. Migrations through **20261220122400** are applied. Review caught non-monotone proportional penny allocation; monetary refunds now consume original line totals in stable item-ID order, capped per line, and the report help discloses this rule. Three-line 4c/2c/4c and later-date regression cases pass.

Latest verified: **338 DB assertions across 10 files**, including full mandatory batch production → sale → wastage fixture, Manila midnight, split-date refunds, later expense reversal, negative/zero margin, owner-only helpers and pagination/full export. **41 unit tests**, lint/typecheck, production build, SQL lint and security advisor pass. `npm run test:api:m4` verifies concurrent identical expense replay, concurrent independent reversal exclusion, invalid receipt rejection, all report kinds and cashier denial. Full browser run reached report UI/CSV/mobile/empty checks but the final cashier navigation raced asynchronous sign-in; test now waits for the cashier workspace. A rerun is active. One auth case in that run saw a Vite module-load failure while formatting/build were running; isolate the final browser gate from source rewrites/build and diagnose if it recurs. No complete M4 exit claimed yet. Build app chunk is ~1.17 MB after adding Recharts; M5 route splitting remains pending.
Environment interruption: Docker Desktop’s Linux engine stopped between continuations. Restarted it without resetting data, restored the guarded local fixture, then reran all 15 browser tests successfully. Do not count the interrupted backend-unavailable run as an application verification failure or as a pass. Future CLI status checks must filter output; unfiltered status can print local development keys.

Depends on M1–M3 immutable posting records. Financial dates use inclusive local start/exclusive next day Asia/Manila.

- [x] Expense table/categories: description, operating/capital, exact amount, actual method/date, notes, private validated receipt upload. No inventory purchase or duplicate waste expense.
- [x] Owner expense posting and reasoned audited void/reversal; optional actual drawer payout exactly once and reversal drawer effects.
- [x] Owner-only database aggregations: gross sales/discounts/refunds/net sales, order count/AOV/units, historical COGS/gross profit, operating/wastage loss/net operating profit, capital separately, purchase receipt value versus actual payments/outstanding, purchase-return variance and method cash flows.
- [x] Refunds/expenses follow posting/effective timestamps without rewriting original sales date; shift discrepancies are reported, not expensed twice.
- [x] Dashboard Today/Yesterday/7 days/This month/Custom, real daily/hourly Recharts series, top product/flavor units/revenue, payment breakdown, low-stock actions and clear zero/error/loading states.
- [x] Reports Sales/Products/Inventory/Purchasing/Expenses/Profit/Cash flow with date/filter/pagination and real historical snapshots.
- [x] Filter-consistent CSV for every report with quoting/newline/delimiter handling, formula escaping, currency/unit headers and Manila date values.
- [x] Test mandatory financial fixture §12.1 and batch fixture §12.2, Manila midnight and later-date refunds, voids, no purchase/COGS/wastage double counting, zero/negative sales margin and CSV injection.
- [x] Exit gate: UI report totals and exports reconcile exactly with fixtures and date windows.

M4 exit verification (2026-12-20): **17 real-backend browser tests passed** in a clean run, including all seven CSV reports plus ingredient-cost export, exact live net-sales display, payment breakdown, mobile/empty/owner-only states, failed-report retry and module-download reload recovery. Trace analysis identified the earlier startup interruption as Chromium `ERR_NETWORK_CHANGED`, not incorrect configuration; boot failures now show the appropriate recoverable error. Follow-up read-only review verified the three accounting/export corrections; its requested retry controls are implemented and browser-verified. Final lint and production build/typecheck passed. **42 unit tests pass**, including numeric-looking SKU/name preservation and readable exact-small-cost display. Current browser screenshots are in ignored logs. No new direct dependency was added. M4 is complete locally; M5 settings, security/UX and operations remain required.

## M5 — Security, UX and deployment readiness

Depends on all previous gates.

- [x] Complete business settings/contact/logo, receipt header/footer, thresholds, default methods/categories and user administration with actual server permissions.
- [x] Review every public table/view/function/Storage bucket: RLS, least privilege, explicit membership, safe cost projections, private definer helpers, fixed search_path, revoked default EXECUTE, no direct authoritative writes.
- [x] Validate IDs/enums/numbers/text/attachments at server boundaries, normalized meaningful error codes, no leaked credentials or sensitive logs, audit actor/reason/entity for every sensitive change.
- [x] Confirm all cache effects, stale/refetch/error/loading/empty states, identity/store/permission isolation, bounded safe read retry, no blind financial-write retry or optimistic finality.
- [x] Verify desktop/tablet/mobile keyboard and touch, focus/labels/dialogs, AA theme contrast, no critical overflow, useful empty onboarding and honest operational/payment limitations. Theme contrast tests and actual browser workflows pass; no accessibility certification is claimed.
- [x] Run all unit, DB integration/concurrency and real-backend Playwright tests; repair every discovered important issue.
- [x] Run lint, strict TS, formatting, build, dependency/lockfile review, migration replay, DB advisors and security review from a clean npm install. All local CI commands pass.
- [ ] Hosted CI run remains unverified for the locally committed implementation. An origin is configured; publishing/CI execution has not occurred.
- [x] Document setup, Auth redirects/reset/email, first owner/cashier, real measured data entry, migrations/types, troubleshooting and Vercel SPA/HTTPS config.
- [x] Document Supabase plan selection, protected database/Storage backup procedure and non-production restore rehearsal. Local synthetic restore passed; actual production plan/retention/PITR and Storage-file recovery remain unverified until an authorized project is provided.
- [ ] Deploy only to explicitly authorized staging/production; no demo seed in production. Verify URL/HTTPS/routes/Auth and authorized smoke transactions if credentials/authorization arrive.
- [x] Audit every Definition of Done item against current local evidence; preserve explicit external prerequisites.

## Mandatory acceptance tracker (local evidence)

Financial fixture §12.1: paid receipts ₱490; chicken 2000g/value ₱440/WAC ₱0.22; packaging 50/value ₱50; meal ₱100/COGS ₱34. Cash two-meal sale: change ₱50, COGS ₱68, expected drawer ₱700. GCash third meal: cumulative COGS ₱102, drawer ₱700. Outside-drawer expense ₱20. Cash refund ₱50/no restock: net sales ₱250, gross profit ₱148, net operating profit ₱128, drawer ₱650. Close ₱645: difference -₱5. Remaining inventory ₱388. Replay keys: no duplicate effects; changed payload rejects.

Batch fixture §12.2: receive A1000g/₱100 and B500g/₱100; issue A500g/B250g to sauce600g/₱100; sell sauce60g → sauce540g/₱90, COGS₱10 with unchanged raw stocks; waste sauce60g → loss₱10 without duplicate COGS/expense.

- [x] T01 owner/cashier/unauthenticated routes and direct API projections (M0/M5).
- [x] T02 cross-store entity IDs (all command milestones).
- [x] T03 kg and configured pack conversion snapshots (M1).
- [x] T04 unpaid/partial purchase plus later payment (M1).
- [x] T05 stale stock count after sale (M1/M3).
- [x] T06 shared-ingredient cart oversell (M3).
- [x] T07 concurrent last-serving checkouts (M3).
- [x] T08 failure after partial checkout work rolls everything back (M3).
- [x] T09 lost response then identical key (M3).
- [x] T10 changed price/recipe quote conflict (M2/M3).
- [x] T11 insufficient cash/invalid GCash confirmation (M3).
- [x] T12 cancelled unpaid cart has no ledger/financial effect (M3).
- [x] T13 refund excess/replay (M3).
- [x] T14 no-restock prepared refund preserves COGS (M3).
- [x] T15 capped unopened return/original issue cost (M3).
- [x] T16 unchanged historical snapshots after price/recipe/cost changes (M2–M4).
- [x] T17 fractional-cost zero-stock value reconciliation (M1/M2).
- [x] T18 concurrent close/checkout serialization (M3).
- [x] T19 Manila midnight/later refund buckets (M4).
- [x] T20 expense correction and drawer/non-drawer effects (M4).
- [x] T21 discount authorization/revenue and correct change (M3).
- [x] T22 deactivated membership immediately rejected (M0/M5).
- [x] T23 cashier direct costing reads denied (M0–M5).
- [x] T24 archive used entities/cyclic recipes rejected (M1/M2).
- [x] T25 safe CSV delimiters/newlines/formulas (M4).
- [x] T26 insufficient batch/zero normal yield/valid failed batch (M2).
- [x] T27 current WAC return valuation versus supplier credit variance (M1/M4).
- [x] T28 reload/second-device persistence (M3/M5).
- [x] T29 responsive keyboard/touch, empty/error states (all UI/M5).
- [x] T30 refund/purchase/count/expense/user audit trail (all command milestones).
- [x] T31 ledger quantity/value sum equals balances (M1–M5).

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

## M0 verification (2026-12-19, historical)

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

## M5 final local verification (2026-12-20)

- [x] Business profile/contact/address/logo, receipt header/footer, default Cash/GCash and revision-safe edits; owner RPC/RLS and immutable receipt profile snapshots.
- [x] Expense-category administration/default classification/archive with historical snapshots, category ordering and mobile settings routes.
- [x] Route lazy loading, recoverable module errors, all production JS chunks below Vite's warning threshold in the initial M5 build.
- [x] Isolated replay: all 35 migrations, 367 pgTAP assertions, four cross-store UUID races and synthetic backup/restore with ledger reconciliation passed. Existing local store preserved. Storage object-byte restore and production backup setup are not covered.
- [x] Review identified reload recovery gaps in earlier stock/purchase/production/register forms. Ten command-family remount tests failed first, then passed after using validated store/user-scoped saved requests. Recovery remains reachable when the entity changes state; authorization/key conflicts retain the original request.
- [x] Expense category default classification now applies until explicitly overridden. Supplier payments use the configured default method while pristine.
- [x] Finish all local quality gates after fixes: 59 unit tests, 367 DB assertions, all four API integration suites, 18 real-backend Chromium tests, lint, strict typecheck, production build, formatting, SQL lint/security advisor, clean install and zero dependency-audit vulnerabilities. Browser suite includes reload reconciliation for stock/count, supplier payment, production and drawer movement.
- [x] Refresh architecture/operator/release documentation and acceptance evidence; inspect settings screenshots and final receipt. Desktop/tablet settings and mobile captured-profile receipts were visually inspected. Explicit keyboard tab order and tablet/mobile overflow checks pass.
- [x] Complete local Definition of Done sign-off. Independent M5 review found durable-recovery and classification-default defects; fixes are covered by current unit/database/API tests and browser regressions. A follow-up reviewer could not run because its usage limit was reached; do not claim that follow-up review passed.

## Exact next steps for hosted rollout

1. Preserve the healthy local backend and fixture. Run `npm run dev` to open the verified local app; use `npm run local:setup` only to restore guarded disposable credentials. Do not reset or use fixture transactions for the real business.
2. Supabase migrations through 20261220152101 and first-owner setup are deployed to the authorized krunchDB project. Verify the owner's reported hosted CI result and Vercel configuration for that exact project. Follow docs/OPERATIONS.md to verify HTTPS/Auth callbacks, Resend password recovery through actual email receipt/password change, and hosted owner/cashier workflows in an authorized non-production target. The CLI is linked to this hosted project: use explicit --local for local operations and never run resets, seeds or test transactions against production.
3. Record the selected production backup plan/retention/PITR, protect database and Storage object-byte exports separately and rehearse their restoration in the authorized non-production target. The local synthetic restore has passed; actual production backups and Storage-file restoration have not been configured or verified.
4. Complete real measured supplier/item/opening valuation/menu/recipe onboarding with the owner. Physical printer setup and paper/scaling checks are deferred by the owner (2026-12-21); checkout does not require printing. No payment gateway, official tax-invoice compliance or hardware certification is claimed.

## Definition of Done sign-off (verified local release scope)

## 14. Definition of Done — do not declare completion prematurely

Each item below is supported by the current local evidence map and commands. Actual hosted deployment, SMTP, backup settings/Storage-byte recovery and physical hardware remain explicitly unverified; checked items do not assert those external operations occurred:

- [x] An owner can securely sign in, create/configure a cashier, and configure actual store data.
- [x] Every in-scope module has real persistent backend functionality, reachable UI and appropriate permissions.
- [x] An owner can register purchases and payments, inspect stock, adjust/count stock, record waste, prepare batches, activate recipes and estimate accurate menu costs.
- [x] A cashier can open a shift, complete orders with Cash/recorded GCash, receive a reliable order number and print an operational receipt.
- [x] Inventory deductions, costs and payment/financial records are transactional, concurrency-safe and idempotent.
- [x] Posted history persists, remains auditable and cannot be silently rewritten.
- [x] Refund and cancellation workflows reconcile financial and stock effects correctly.
- [x] Reports and the dashboard use real data, show clear financial categories and pass the numerical acceptance fixtures.
- [x] Low-stock alerts are visible, and product availability reflects current required ingredients.
- [x] Responsive layouts follow the owner mockup's visual direction and palette; controls are functional, accessible and readable.
- [x] RLS/security tests verify real protections including cross-store and cashier access.
- [x] All required migrations, local setup, test seed, env template, operations docs and CI are included.
- [x] Lint, typecheck, unit tests, database integration, Playwright E2E and production build pass, or any unrun/failing item is explicitly reported as an incomplete gate.
- [x] No mock-only transactions, dummy charts, dead buttons, TODO placeholders for required behavior, leaked credentials or hardcoded business totals remain.
- [x] Dependency audit confirms the approved stack, consistent shadcn/ui + Tailwind, Lucide icons, Recharts charts and TanStack Query caching; any exceptions have explicit owner approval.
- [x] Feature boundaries and co-location follow AGENTS.md; test cache invalidation after related mutations, stale data protection at checkout and cache isolation on logout/role change.
- [x] Any actual deployment, backup, printer or payment integration claim is backed by verification; external prerequisites not available during implementation are explicitly disclosed.

## Current acceptance evidence map

- T01/T02/T22/T23: identity_security, business_settings and security_catalog pgTAP; real auth/team/role browser tests; M1-M4 API denial tests; four cross-store concurrent UUID collisions in isolated replay.
- T03/T04/T17/T27/T31: inventory_ledger and purchases pgTAP, batch/financial fixtures and M1 API checks; current WAC, original supplier credit, exact zero residual and ledger/balance reconciliation.
- T05-T18/T21: checkout pgTAP, M3 concurrent API checks and POS/register browser workflows. The explicit count-before-paid-sale case rejects STALE_COUNT, and the next assertion confirms the actual post-sale quantity.
- T16/T19/T20/T25: captured price/category/receipt/COGS tests, financial_reports date/refund/reversal fixtures, private-receipt expense browser tests, exact CSV unit/real-download tests and full filtered reports.
- T24/T26: production pgTAP, M2 concurrent API checks and browser measured/failed-batch workflows, active-usage archive protection and recursive cycle rejection.
- T28/T30: independent authenticated API/browser contexts, reloads of posted records/reports and saved-key recovery, append-only audit actor/entity/reason assertions across command suites. No offline or cross-device cart recovery is claimed.
- T29: responsive real-backend browser workflows plus visual review of stored screenshots; new explicit tablet/keyboard checks and theme AA text/control contrast unit test. Physical printer calibration remains external.

Current full-install and build evidence: `npm ci` installed 368 packages/audited 375 with zero vulnerabilities; native CSS file was initially held by the verified Krunch Vite process, which was stopped before retry. Approved manifest/lockfile retained; no direct dependency added. Vitest is limited to two concurrent workers to avoid excessive Windows environment startup. Latest build's largest JS chunks are approximately 435 kB and 433 kB, with no Vite chunk warning. No production deployment, hosted CI result, SMTP setup or Storage-file backup restoration is asserted.

Final local gate results (after clean installation and all fixes):

| Gate                                                            | Actual result                                                                                                                                                        |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                        | Passed; 368 installed / 375 audited, 0 vulnerabilities                                                                                                               |
| `npm run lint`, `npm run typecheck`                             | Passed                                                                                                                                                               |
| `npm test`                                                      | 59 tests / 25 files passed                                                                                                                                           |
| `npm run test:db`                                               | 367 assertions / 12 files passed                                                                                                                                     |
| `npm run test:api`, `test:api:m2`, `test:api:m3`, `test:api:m4` | All passed against real local Auth/PostgREST/Postgres                                                                                                                |
| `npm run test:db:replay`                                        | 35 migrations, 367 assertions, four concurrent cross-store UUID races and synthetic database backup/restore passed; current store preserved                          |
| `npm run test:e2e`                                              | 18 Chromium tests passed in one final full run (3.1 minutes)                                                                                                         |
| `npm run build`                                                 | Passed, strict TS included; all JS chunks below 500 kB                                                                                                               |
| `npm run format:check`                                          | Passed, including final documentation                                                                                                                                |
| Supabase SQL lint / security advisor                            | Passed; no issues                                                                                                                                                    |
| Read-only EXPLAIN ANALYZE                                       | Local POS catalog 8.035 ms; monthly sales report 33.612 ms; order page 1.151 ms. Synthetic local volume, not production load evidence                                |
| Dependency / source review                                      | Pinned manifest matches lockfile; approved stack; no production JS/JSX, client service-role references, mock transactions, required TODO stubs or dummy totals found |

Final review corrections: durable original-payload recovery for ten earlier transaction families; recovery visible after post/close/archive; original drawer selected after replay; expense defaults preserve explicit overrides; stronger interactive borders for theme contrast; catalog regression uses explicit search after reload so accumulated archived fixtures cannot push its result off-page. An initial unit timeout was resolved by bounding worker concurrency. Browser startup network failure is recoverable and specifically tested; successful final suite was run without rewriting application source or building concurrently. No final error is being counted as a passed test.

Final Git correction: `.git` and origin are present (baseline af6587d); earlier no-Git records describe the original inspection and are superseded. `git diff --check` passed on tracked changes. This original checkpoint preceded the owner's commit request; the feature-grouped commit record below supersedes its uncommitted status. No push, branch integration or hosted CI for this implementation is claimed.

## Feature-grouped local commit handoff

The owner authorized committing all implementation changes grouped by feature. The commit series keeps related source, migrations and tests together: shared foundations; inventory; suppliers/purchasing; menu/recipes/production; register; POS/orders/refunds; expenses; reports/dashboard; business settings/team access; application integration; CI/deployment verification; documentation. Cross-domain migrations remain intact rather than rewriting applied history. Shared generated types are committed with foundations and cross-feature recovery coverage with CI verification.

Sensitive local env/fixture metadata, Docker data, node_modules, logs, screenshots, build output and test artifacts remain ignored. Existing commits/remote are preserved; no push is performed. Final commit history and clean working-tree verification are reported in the handoff, without embedding a self-referential documentation commit hash here.

## Hosted Supabase rollout checkpoint (2026-12-20)

- [x] Inspect the exact owner-selected project ldckznefmzvcwkfnbkue (krunchDB). Initially empty application schema/migration history; preserve its one existing Auth account.
- [x] Link CLI, preview and apply all 35 existing migrations, then the focused helper-permission migration 20261220152101. Hosted history now contains 36 migrations and 35 application tables.
- [x] Verify RLS on all 35 tables, no anonymous application RPC access, no browser direct table-write grants, and the three expected Storage buckets including private expense receipts.
- [x] Restrict direct browser execution of the platform-provided public.rls_auto_enable helper without disabling its ensure_rls event trigger. Regression failed on the missing restriction, then passed; replay checks both browser roles, administrator access, enabled trigger and automatic RLS on new tables. An initial SQL include-path harness failure was corrected before the behavioral regression ran.
- [x] With explicit owner authorization, run the reviewed guarded bootstrap-owner.sql for aldrenarcenal.aa@gmail.com, display name Krunch Owner. One Krunch store, one active owner membership, nine default expense categories and one bootstrap audit entry verified. Existing Auth account preserved; no sample orders, stock movements or financial records inserted.
- [x] Verify store visibility, active owner membership and zero initial financial report values under the authenticated role with the actual owner's identity. This is database authorization evidence, not a browser sign-in or email-delivery claim.
- [x] Relevant verification: local pgTAP 367 assertions / 12 files; isolated replay of 36 migrations plus the same 367 assertions, five hosted-helper checks, four concurrent cross-store UUID races, backup/restore and ledger reconciliation; lint, typecheck, formatting and git diff --check passed. No new dependency or frontend behavior change. Unit, browser and production-build suites were not repeated for this SQL-permission/test-script-only change; their earlier full local results remain recorded above.
- [ ] Hosted Auth still reports leaked-password protection disabled. Enable when supported by the selected plan: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.
- [ ] Security advisor also flags 29 intentionally authenticated SECURITY DEFINER application RPCs. These retain explicit store/role checks and tested transactional boundaries; revoking them would break the intended API. Keep this deliberate exposure under review: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable.
- [ ] Verify the deployed Vercel app, Auth Site URL/allowed recovery callback, and Resend receipt-to-password-change workflow. Missing application tables did not establish the cause of the earlier SMTP error.
- [ ] Confirm production backup plan and Storage-byte restore, and actual measured business onboarding. No hosted transaction tests or production resets were performed.

## Owner scope clarification (2026-12-21)

### Real-time kitchen implementation verified locally

- Approved plan: `docs/superpowers/plans/2026-12-21-realtime-kitchen-orders.md`; branch `feat/realtime-kitchen-orders`. Existing uncommitted hosted-helper migration and replay-script changes are preserved.
- Task 1: kitchen membership, shared owner-only staff configuration, explicit commerce role checks and kitchen route restriction implemented. New SQL tests failed before implementation, then passed (390 total assertions before additional checkout projection checks).
- Task 2: transactional immutable kitchen tickets, RLS, Realtime publication and safe date/paginated kitchen projection implemented locally. Fresh replay of 37 migrations / 390 assertions plus existing restore/race checks passed before additional projection tests.
- Task 3: board/subscription/reconnect/invalidation implemented; subscription regression failed before module creation then passed. UI follows the inspected Orders reference and existing palette/components.
- Task 4: real local two-device browser test passed, including delivery within 3 seconds, 14-second outage, reconnect catch-up, replay without duplicate stock deduction, portrait/landscape overflow and live membership revocation. Initial Playwright spawn EPERM was resolved using approved execution permission. All 19 browser tests passed in 3.2 minutes.
- Ruling: combine role and ticket SQL in one additive migration so a deploy cannot expose a kitchen role before its restrictions/projection exist. Preserve configure_cashier via the shared private.configure_staff helper; explicit role selection supports safe owner-managed cashier/kitchen conversion.
- Fresh final gates: lint/typecheck/format passed; 71 unit tests / 29 files passed; 396 pgTAP assertions / 13 files passed; 37-migration isolated replay with all 396 assertions, helper checks, four UUID races and backup/restore passed; all M1-M4 API suites passed; production build passed; local SQL lint and security advisors report no issues. Manifest/lockfile unchanged; no dependency added.
- Independent read-only review completed. Its important asynchronous channel-reuse finding was reproduced with the real installed SDK, then fixed using unique subscription topics; the test passed. Transient access-refresh failure was reproduced in an access-guard unit test, then fixed to retain the last verified board with a stale warning while confirmed revocation still clears it. The minor false-new-order indicator was fixed by distinguishing subscription catch-up from actual INSERT arrivals, with a failing-then-passing regression. The final full unit/browser suites passed after these fixes.
- Visual review: `logs/kitchen-tablet.png` captured and inspected at 768x1024; same-store safe fields, refund badges, wrapping, date/page controls and restricted navigation visible. Screenshot artifacts remain ignored. WebKit is not installed; actual iPad Safari lock/resume and physical-device testing remain unverified.
- Hosted dry run passed against the selected krunchDB project and lists only `20261221035408_kitchen_access_and_realtime_orders.sql`. No hosted apply, Vercel push/deploy or production kitchen account was performed. Next: authorize/apply that exact migration, deploy this branch, provision a confirmed kitchen Auth account via Team access, then verify a legitimate hosted order and iPad Safari connection recovery. No production test sale should be invented.
- The feature stays internet-dependent and read-only. Payment lifecycle changes, offline operation, preparation-state buttons, alerts/audio and printer setup remain outside this approved change.

- The owner chose internet-dependent operation, then approved implementation of `docs/superpowers/plans/2026-12-21-realtime-kitchen-orders.md`. The restricted kitchen role and read-only live board are now implemented and verified locally. Offline/PWA/local-server proposals, preparation-state controls and payment-lifecycle changes remain separate scope.

- Physical printer setup/calibration is deferred, not a current release blocker. Preserve the optional browser receipt print action; checkout already works without a printer, as required by the specification. Earlier hardware-pending notes are historical and superseded by this decision.
- Tablet support: responsive menu cards, horizontally scrollable categories, 44px shared buttons/inputs and a 48px checkout action. The cart stacks below the menu below the xl breakpoint (1280px with the current default theme); simultaneous menu/cart columns begin at that breakpoint.
- Existing browser evidence uses Chromium, including a 768x1024 settings check and a mobile order/receipt check. A dedicated iPad Safari/touch POS checkout run has not been performed; do not claim physical-device certification.
