# Architecture

Authority: root AGENTS.md and KRUNCH_SYSTEM_SPEC.md. M0-M5 are implemented and locally verified; exact gate evidence and external rollout prerequisites are tracked in IMPLEMENTATION_PROGRESS.md.

## Foundation

React/Vite strict TypeScript uses `@/` for source imports, domain features, React Router, shadcn/ui Button/Input primitives and Tailwind CSS tokens. Lucide icons, Sonner and locally served Inter follow the references. Recharts and TanStack Table render actual charts and paginated tables; no placeholder charts or tables pretend to contain live business data.

Pages compose feature UI/hooks. Feature `supabase/` modules contain typed asynchronous operations, `tanstack/` owns scoped keys/options, and `hooks/` bridges Query and services. Feature public barrels expose deliberate APIs. Forms use React Hook Form/Zod.

One application QueryClient is cleared between authenticated identities. Access keys include user; team keys include store/user/role. Safe reads have bounded transient retries; writes never retry automatically. Membership is revalidated every 10 seconds, on focus/reconnect and same-user Auth events. Role/store changes cancel/remove protected queries; identity/logout cancels and clears all query/mutation caches. No business cache is persisted. Backend RLS remains authoritative during a stale UI interval.

## Database security

Migrations define stores, profiles, store_memberships and append-only audit_logs. Every public foundation table has RLS and read-only browser table grants. Membership checks use current rows and auth.uid(), never user metadata. Private definer helpers avoid recursive RLS, use empty search paths, and have explicit execute grants. `private` is excluded from API schemas.

`public.configure_cashier` is an invoker wrapper for a private definer command. It checks owner membership, serializes team changes on the store row, rechecks access, validates a confirmed unbanned Auth user, prevents modification of owner memberships, and atomically writes cashier state/audit. Repeating an already-applied state is a no-op. Profiles are global; configuring a store membership does not rename an existing profile.

First-owner setup uses explicit postgres administration, binds an existing confirmed user, serializes initial setup, and refuses any initialized store. No public owner signup or arbitrary browser role writes exist. Generated types come from the actual local migrated database.

## Dependency support

Approved support packages: `@tailwindcss/vite` for Tailwind's official Vite integration; `typescript-eslint` for TS lint; `@hookform/resolvers` for Zod forms; `jsdom` and Testing Library packages for DOM tests; `@types/*` for strict typing; `clsx`, `tailwind-merge`, `class-variance-authority`, `@radix-ui/react-slot` for the shadcn Button/Input pattern; `@fontsource/inter` to serve the required font locally. No substitute UI/cache/chart/backend framework was added.

All direct npm versions and the lockfile are pinned. Supabase CLI 2.90.0 is an external prerequisite pinned in CI; the npm CLI package was removed because its old archive dependency had advisories. The unused Vite starter devtools/Babel compiler packages were removed.

## Following milestones

Authoritative financial/stock commands validate identity, store/entity relationships, state and idempotency; serialize locks in stable order; compute exact PostgreSQL quantities/values; and atomically post immutable ledgers, snapshots and audit. Cached browser values never authorize checkout or stock changes. Supplier payments, inventory receipts, COGS, waste and operating/capital expense remain separate categories.

## Inventory and purchasing (M1)

Owner-only management tables have RLS and SELECT-only client grants; all commands recheck and lock current active owner membership. Quantities use numeric(20,6); internal PHP inventory values use numeric(24,8); payables/payments use bigint centavos. Issues consume current WAC with eight-place rounding and take the whole remaining value when the quantity reaches zero. Opening stock requires known value or explicit zero-value acknowledgement. Counts snapshot balance versions and reject intervening movements. Reconciliation sums immutable movement quantities and values against balances.

Purchase drafts snapshot normalized quantities, entered units, conversion factors and base units. Posting checks the reviewed draft revision and base dimension, receives all lines and records optional actual supplier payment atomically. Payments never receive stock again. Purchase returns remove current WAC value and separately record original-price credit and signed valuation variance. Supplier refunds are actual received money records against available credit. An unpaid receipt may be reversed only with no later affected stock movement, payment or return; reversal restores exact original receipt values, preserving snapshots and audit.

Idempotency keys are store/operation scoped; transaction-safe request rows serialize duplicate calls, return the committed result for identical actor/payload replay and reject changed payload. UI controls freeze ambiguous transactions and retry their original request. Query keys include store/user/role and affected domains invalidate after confirmed writes. CSV exports use one database statement snapshot, exact decimal strings, Manila dates and spreadsheet-safe escaping. The guarded `test:api` script exercises real local Auth/PostgREST, WAC, concurrent issues and cashier isolation; it refuses any store other than the disposable M0 fixture.

## Catalog, recipes and production (M2)

Catalog is a separate domain; products own variants, while category/product/variant archives preserve referenced history. Prices are integer centavos. Catalog commands serialize per store, check the originally loaded revision, scope conflict updates to the owning store, retain before/after configuration in audit, and replay identical command keys safely. Editors preserve their original revision even when background queries refresh. Product photos are deliberately public raster images; the bucket limits MIME/size, owner uploads are store-prefixed and product saves verify the stored object/path. The client additionally checks signatures and decodes images before upload. Expense receipts use a separate private bucket.

Recipe drafts normalize measured units and snapshot base dimensions/conversions. Activation locks referenced items in UUID order, validates current status/dimensions, assigns the next target version and retires its predecessor atomically. A recursive active-production graph rejects self/indirect cycles. Active/retired recipe content and finalized batch inputs/output are immutable; independent retirement enables discontinuation without deleting history. Active recipe inputs/outputs prevent item archive or unit/type changes. Inventory item detail lists recipe usage with direct links.

Production commands serialize recipe state and acquire all stock locks in UUID order. Actual inputs issue at current WAC; usable output receives their exact combined value, regardless of a lower measured yield. Fully failed batches post input wastage and no output. Future sale checkout consumes prepared stock rather than expanding raw ingredients again. Corrections use reasoned compensating inventory adjustments referencing the original batch. Query invalidation refreshes inventory, recipe costing, production history and downstream availability/reports only after confirmation. The browser retry test commits a real batch then drops its response and verifies the same key recovers without another deduction. `test:api:m2` covers real concurrent last-input consumption, simultaneous identical keys and cashier cost/Storage restrictions.

## Sales, drawers and corrections (M3)

Checkout locks active membership and the operator’s open shift, then recipe/catalog configuration and all affected stock items in stable order. It validates immutable quote IDs/prices, aggregates shared ingredient demand over the entire cart, and posts exact centavo totals, proportional discount allocations, WAC issues, order/payment/consumption snapshots, net cash movement and audit in one transaction. The safe POS RPC excludes ingredient/cost data; owner COGS and consumption tables have separate owner-only RLS. Cashiers can read their own orders/payments/refunds only. Financial state derives from append-only refunds, preserving the original sale.

Refunds lock the selected open drawer before the order, preserving checkout/close lock order, and cap aggregate refunds under the order lock. Explicit unopened returns serialize on the stock item, cap aggregate returned quantity and allocate cumulative original issue value to eliminate repeated-rounding overstatement. Neither operation rewrites original history; refund money and stock returns are separate commands. The invoker return projection remains owner-only through its underlying RLS.

Checkout, refund and return requests persist validated operator/store-scoped recovery descriptors before their first call. Retry always uses the same payload/key across remounts. Authorization/key conflicts do not establish the earlier outcome and cannot release the recovery lock; only known post-replay business rejections do. A confirmed command invalidates the shared sale-effects contract in `src/lib/sale-cache.ts`, including stock, orders, register, availability and downstream report/cost/reversal eligibility. RPCs remain authoritative under stale cached estimates.

## Expenses and financial reporting (M4)

Expenses/reversals are immutable owner-only transactions with optional actual drawer movements and private receipt paths. Categories and classifications are captured at posting. Report RPCs aggregate committed events under one database snapshot, use Manila date boundaries, return exact decimal strings, and separate operating profit from supplier/capital/cash flows. Refund product allocations consume original paid line capacity in stable item UUID order; cumulative allocation prevents centavo drift and is computed over all history before date filtering. Reports paginate server-side and export all filtered rows from one snapshot; CSV escaping preserves exact amounts and neutralizes formula-like text. Dashboard charts/tables share report queries and scoped keys.

## Settings, receipts and recovery (M5)

Business settings and menu/expense categories use optimistic revision checks and audited server commands. Editors retain their original revision during background refreshes. Store logos are public raster objects with owner-only insertion and no replacement/deletion; checkout snapshots the receipt profile and branding path. Legacy profiles are not fabricated. Expense-category defaults initialize classification while preserving an explicit override. Payment defaults only update pristine forms.

All financial/stock commands save a validated minimal request descriptor in sessionStorage before submission, scoped by operator/store/operation. `useRecoverableAction` blocks replacement requests and replays the identical key/payload after reload. Successful confirmation/invalidation clears it; known business rejections reached after backend replay lookup permit correction, while authorization and idempotency conflicts retain uncertain history. Storage/read failures block posting. Recovery UI is mounted independently of mutable entity state so posting/closing/archiving does not hide reconciliation. Checkout retains its cart-specific recovery descriptor. Business Query caches and owner cost projections are never persisted. This is same-tab recovery, not offline operation or durable cross-device retry storage; losing the tab requires operator reconciliation against server history.

Feature routes load lazily under a route error boundary and Suspense. The shared app shell retains navigation when a module fails. `test:db:replay` seeds only owned disposable scratch databases, replays application migrations, runs pgTAP and real cross-store UUID races, dumps/restores synthetic data and verifies RLS/audit/ledger totals. It preserves the current local business database and omits managed-role default ACL changes only in the scratch infrastructure foundation. Production backup and Storage-byte recovery remain operator prerequisites.

Theme text and focus colors are checked against WCAG AA ratios. Shared interactive controls use a separate higher-contrast input-border token; card/table separators retain the reference palette's softer border. This is theme coverage, not an accessibility certification. Browser workflows additionally exercise keyboard tab order and desktop/tablet/mobile overflow.

## Real-time kitchen projection

Kitchen is a view of the Orders domain, with its page, card, hooks, typed services and query keys under `src/features/orders/`. The owner provisions a separate `kitchen` membership through the shared, owner-authorized staff command. The commerce membership helper explicitly accepts owner/cashier only. Kitchen routes are restricted at the application boundary and every kitchen read/ticket subscription checks the active database membership and store.

Checkout inserts a minimal immutable `kitchen_tickets` row through a private trigger in the same transaction as order/items/payment/stock. Only that safe ticket table is added to the Realtime publication. Kitchen uses the narrowly projected `kitchen_orders` RPC; it never receives full order or financial event payloads. Query keys contain store/user/role/date/page, and Realtime INSERTs invalidate the kitchen prefix. Subscription catch-up, focus/visibility/network recovery and visible online 30-second reconciliation fetch authoritative records; notification delivery is not treated as durable state. Channel cleanup and session cache isolation prevent identity leakage. Existing paid Cash/GCash checkout and financial immutability remain unchanged.
