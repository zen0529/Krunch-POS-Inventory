# Krunch POS & Inventory — Implementation Specification

**Document purpose:** Build a complete, working, production-oriented point-of-sale and inventory system for Krunch, a Korean boneless fried chicken business in the Philippines.

## Approved extension: real-time kitchen board (2026-12-21)

The owner approved an internet-dependent, read-only `/kitchen` board for a second tablet. Add a restricted `kitchen` membership, configured by the owner for an existing confirmed Auth account. Kitchen may view only same-store order numbers, Manila timestamps, order type, item/variant/flavor/portion/quantity snapshots, notes and refund badges. Kitchen cannot read financial amounts, costs, payment references or full order/payment tables; it cannot post sales, manage accounts or operate drawers. Owner may view the board; existing cashier own-order visibility remains unchanged.

Each committed paid checkout creates one immutable kitchen notification ticket inside the same transaction. Failed sales and unpaid drafts create no ticket. Use Supabase Realtime INSERT notifications to invalidate safe TanStack Query reads, never to post financial effects. Recover missed orders on subscription confirmation, reconnect, focus/resume and visible online 30-second reconciliation. Show explicit connection/staleness and error states, manual refresh, a Manila date selector and 20-order pagination. Retain historical orders, including pre-feature orders without notification tickets. Target new-order visibility within three seconds on a healthy local test connection; network delivery time is not guaranteed.

This extension does not add offline checkout, local servers, pending-payment lifecycle, Online Payment renaming, kitchen preparation controls, sounds, push notifications or physical printing. Cash/recorded GCash transactions and authoritative inventory/accounting rules remain unchanged. Implementation plan: `docs/superpowers/plans/2026-12-21-realtime-kitchen-orders.md`.

**Audience:** A coding agent or developer responsible for the entire implementation.

**Target:** A single-store, browser-based system that can be operated daily by an owner and cashier, including actual database persistence, accurate inventory deductions, ingredient and recipe costing, sales, expenses, reports, and secure access.

**Project status:** Greenfield unless an existing repository is supplied. The UI mockup supplied by the owner is the design reference. All example prices, quantities, branding artwork and transactions in this document are placeholders, not confirmed business data.

---

## 1. Instructions to the implementation agent

1. Read this entire document and the root `AGENTS.md` before editing. The spec defines product scope, functional behavior, business rules and acceptance criteria; AGENTS.md defines engineering conventions, approved dependencies, module boundaries and day-to-day agent workflow. Keep both consistent.
2. Inspect the repository, existing components, database migrations, package manager, environment files and tests. Preserve working code and respect existing architecture where compatible.
3. If empty, initialize the approved stack below. Do not replace an existing functioning project without a good reason. Ask the owner before introducing non-approved direct dependencies or substituting required libraries.
4. Locate and inspect the UI mockup provided by the owner. It may be in the repository or attached separately. Use it as the visual reference for the Overview, POS, Inventory and Recipes screens. If it is missing, proceed using Section 4; do not invent a claim that it was inspected.
5. Create a tracked implementation plan in `IMPLEMENTATION_PROGRESS.md`. List every milestone, dependency, test, blocker and unfinished requirement. Update it as work progresses.
6. Work in small, independently testable vertical slices. Build real database migrations and backend operations, then their actual UI and tests. Do not build disconnected screens or a frontend-only prototype.
7. Continue through all milestones until the Definition of Done is satisfied. Do not stop after scaffolding, after creating a plan, after completing one screen, or after making a visually attractive mockup.
8. Run lint, type checking, tests and production builds regularly; fix failures before proceeding. Test realistic workflows and failure cases rather than only the happy path.
9. Use existing project conventions where possible. Prefer simple, maintainable solutions; avoid premature microservices, excessive abstractions or paid dependencies.
10. Make reasonable reversible decisions without blocking on minor details. Document technical assumptions. Ask the owner only when a missing business decision, credential, deployment authorization or irreversible operation genuinely prevents completion.
11. Never fabricate credentials, test results, deployment URLs, live payment processing or database integration. If external credentials are unavailable, implement and verify against local Supabase and document the exact owner setup steps. Do not claim production deployment is complete until it is verified. Do not run destructive database actions against production.
12. Keep secrets out of commits, client bundles, logs and screenshots. Never expose a service-role key to the browser. Use sample data only in the development/test environment unless the owner explicitly requests it.
13. Provide a final delivery summary with completed modules, actual test commands/results, remaining limitations, setup instructions and any deployment steps still required.

## 2. Product goals and scope

The owner should be able to answer these questions without a separate spreadsheet:

- How much money have I spent on chicken, flour, oil, sauces, packaging and other purchases?
- How much stock is left, and which items need replenishment?
- What is the actual cost of a 2-piece or 3-piece meal, each flavor and add-on?
- How many products have I sold today, and how much revenue did I receive?
- What are gross profit, operating expenses and net operating profit?
- What items/flavors sell best? Which ingredients are being wasted?
- Do counted cash and recorded sales agree?
- Who recorded, adjusted, cancelled or refunded a transaction?

### 2.1 In scope for the first complete release

- Owner and cashier authentication, role-based authorization and audit history.
- Dashboard, POS, order history, menu and pricing management.
- Inventory items, units, opening stock, movement ledger, suppliers, purchases, stock counts and wastage.
- Product recipes, prepared ingredient sub-recipes, production batches, recipe versioning, weighted-average costing.
- Cash and manually confirmed GCash payments, payment records, cash change, discounts, cancellation and refunds, simple operational receipt printing.
- Daily cash register opening/closing and discrepancy reporting.
- Operating expenses, sales/cost/profit reports, purchase spending, CSV export.
- Settings, business timezone, thresholds, owner onboarding, backups and setup documentation.
- Responsive desktop/tablet interface, with usable mobile management screens.

### 2.2 Explicitly out of scope

Multi-branch/franchise support, online ordering, delivery marketplace integration, automated GCash/payment-gateway API, payroll, accounting ledger/tax filing, BIR-accredited fiscal invoicing, automatic tax or statutory discount compliance, hardware-specific printer SDK, barcode scanner integration, offline checkout, and advanced forecasting are future enhancements. Do not simulate them or add nonfunctional buttons for them. The operational receipt is not represented as an official tax invoice. Obtain separate compliance review before relying on the system for statutory invoicing, taxation or mandatory discounts.

## 3. Stack and architecture

### 3.1 Mandatory approved libraries

The following stack is mandatory. The root `AGENTS.md` governs engineering conventions and dependency management. Use compatible stable versions and commit the package lockfile. Do not install alternative libraries for an already covered capability or add new direct dependencies without owner approval. Required dependencies of officially selected shadcn/ui components and the approved toolchain are allowed; document them and avoid duplicate implementations.

| Layer | Approved implementation |
|---|---|
| Frontend | React + Vite + strict TypeScript |
| UI component system | shadcn/ui (components owned in `src/components/ui/`) |
| Styling and design tokens | Tailwind CSS + CSS custom properties |
| Icons | Lucide React (`lucide-react`) only |
| Charts | Recharts only |
| Data tables | TanStack Table (`@tanstack/react-table`) |
| Server state and caching | TanStack Query (`@tanstack/react-query`) for reads, mutations, cache invalidation and refetching |
| Forms and validation | React Hook Form + Zod, with approved resolver integration |
| Notifications | Sonner |
| Routing | React Router |
| Font | Inter, with system sans-serif fallback |
| Backend | Supabase Postgres, Auth, RLS, RPC/database functions; `@supabase/supabase-js`; Storage for images/receipts if needed |
| Tests | Vitest, React Testing Library, Playwright, local database integration tests |
| Deployment | Vercel frontend + separate Supabase development/staging and production projects |
| Tooling | ESLint, Prettier, TypeScript, a single package manager and lockfile, CI |

Do not introduce Material UI, Ant Design, Bootstrap, Chakra UI, Font Awesome, Heroicons, Chart.js, ApexCharts, Axios, Redux or another overlapping dependency. Use shadcn/ui + Tailwind for UI, Lucide React for icons, Recharts for charts, and TanStack Query for server-data caching. No ad hoc charting, icon sets or secondary component frameworks. Standard browser APIs and project-owned helpers are acceptable where appropriate.

### 3.2 Architecture

Use a modular monolith with feature-first boundaries, not microservices. Critical business logic lives in transactional PostgreSQL functions, not the browser. Supabase Edge Functions are optional for workflows that truly need them. Use an explicit server-side transaction boundary for accounting and inventory operations.

Default project structure:

```text
AGENTS.md              # engineering rules for all coding agents
KRUNCH_SYSTEM_SPEC.md  # product requirements and acceptance criteria
src/
  app/                 # router, providers, layouts
  components/ui/       # shadcn/ui primitives
  components/shared/   # reusable domain-neutral components
  features/
    auth/
    dashboard/
    pos/
    orders/
    catalog/
    inventory/
    suppliers/
    purchases/
    recipes/
    production/
    expenses/
    register/
    reports/
    settings/
  lib/                 # Supabase client, shared helpers, query client
  types/               # generated database types
supabase/
  migrations/
  seed.sql             # dev only
  tests/
tests/
  e2e/
docs/
  ui-references/       # extracted owner-provided image reference pack
  ARCHITECTURE.md
  OPERATIONS.md
README.md
IMPLEMENTATION_PROGRESS.md
.env.example
```

Follow the feature module structure and co-location rules in AGENTS.md. Use domain-oriented feature folders rather than duplicating a feature under owner/cashier roles. Add role checks in routing, view projections and server-side permissions; do not use folder names as a security boundary. Keep code DRY, KISS and SOLID pragmatically, with meaningful abstractions and no empty mandatory folders.

### 3.3 Data access and TanStack Query caching

Use one configured QueryClient per authenticated application session. All normal server-state reads and mutations must flow through TanStack Query via feature hooks; feature Supabase modules contain typed asynchronous data-access/RPC functions with no React or cache logic. Use TanStack Query's built-in cache, lifecycle, request deduplication, freshness and invalidation, not custom API caches. React local state is appropriate for ephemeral UI state, such as the unpaid POS cart.

- Use centralized query-key factories, scoped to store, relevant user/role/access projection, resource and filters. Never reuse owner-only cached financial data for cashier views.
- Set intentional freshness by resource: initial target approximately 30–60 seconds for catalog/settings and 0–10 seconds for availability/register balances; adapt to real usage. Use cache garbage-collection settings appropriate to session memory.
- Invalidate/refetch all affected keys only after a successful mutation: e.g. checkout updates orders, inventory, POS availability, register, dashboard and reports; purchase updates stock, costing, purchases, supplier balances and relevant reports.
- Use targeted invalidation, optional prefetch for useful navigation, stable query parameters, paginated list queries and consistent error/loading states. Avoid unnecessary polling, waterfall requests and broad cache invalidation.
- Always validate current prices, recipe versions, available stock, shift status and permissions in the authoritative checkout RPC. Cached inventory is an estimate, not an authorization or reservation.
- Do not optimistically show posted sales, stock balances, refunds or payment finality before server confirmation. On ambiguous network failures, resolve via the same idempotency key.
- Cancel in-flight requests and clear sensitive cache on logout, identity/store switch or role/access changes. Do not persist sensitive queries to localStorage or use cached values as the accounting source of truth.
- Retry safe transient reads with bounded backoff. Critical mutations must use an idempotency key and explicitly handle uncertain outcomes; do not blindly retry permanent errors or non-idempotent operations.

Generate database types from actual migrations. Validate forms in the client for usability and again at the database boundary for correctness.

## 4. UI/UX and visual design

### 4.1 Reference mockup

The owner will copy or attach the Krunch design reference pack. Extract `KRUNCH_UI_REFERENCES.zip` into `docs/` so its images reside in `docs/ui-references/` (or use the actual supplied path). Inspect the original four-screen mockup and all ten individual references for Orders, Purchases, Suppliers, Menu, Production, Expenses, Register, Reports, Settings and Sign-in before building their corresponding pages. Follow the spec for functionality and the approved palette for exact tokens; mockup figures, contacts and images are illustrative. The original mockup shows four desktop views:

- Overview: sidebar, sales/cost/profit stat cards, daily sales graph, top-selling flavors, low-stock table.
- Point of Sale: product categories, searchable photo cards, right-hand cart with quantities, payment buttons and checkout.
- Inventory: search, filters, ingredient table, stock amounts/units, average cost, status, add-stock action.
- Recipes: product selector, ingredient quantity/cost table and a costing/margin summary panel.

Treat it as visual inspiration, not a database schema, authoritative prices, exact totals or pixel-perfect requirement. Build functional components and improve usability where needed. Extend the same design language to the remaining screens. Use the actual owner-supplied logo and product photography when available; otherwise use a text wordmark and neutral product placeholders. Never pretend placeholder photos are actual Krunch products.

### 4.2 Color palette

Use an orange-led palette reflecting the mockup and the food brand. The precise hex values below are proposed implementation tokens, not owner-confirmed official brand standards. Do not introduce blue/purple as the primary theme; retain blue only where useful for an existing payment brand such as GCash.

| CSS token | Hex | Use |
|---|---|---|
| --primary | #F36B21 | Brand orange, accents, active states |
| --primary-solid | #C5420A | Main CTA background with white text |
| --primary-hover | #A93608 | Hover/pressed main CTA |
| --primary-soft | #FFF1E6 | Active sidebar and soft orange surfaces |
| --background | #F8F8F6 | App background |
| --surface | #FFFFFF | Cards, panels, tables |
| --surface-muted | #F3F4F6 | Table heads and subtle backgrounds |
| --foreground | #171717 | Main text |
| --muted-foreground | #5B626D | Secondary readable text |
| --border | #E2E4E8 | Dividers and outlines |
| --success | #15803D | Healthy stock, positive performance |
| --success-soft | #DCFCE7 | Success badges |
| --warning | #92400E | Low-stock/warning text |
| --warning-soft | #FEF3C7 | Warning surfaces |
| --danger | #B91C1C | Errors, destructive actions |
| --danger-soft | #FEE2E2 | Error surfaces |
| --info | #1D4ED8 | Neutral information/GCash where applicable |
| --focus | #9A3412 | Keyboard focus |

Use brand orange for charts and decoration; use dark orange for white-text primary controls to maintain contrast. Verify WCAG AA contrast including disabled, focused, selected and error states. Never rely on color alone: include clear status labels and icons.

Typography: Inter or a similar clean sans-serif, system fallback. Keep typography readable; typical body 14–16 px, page titles 24–30 px, metric values 26–32 px. Use tabular numerals for costs, amounts and quantities.

Spacing: 4/8 px grid, 20–24 px desktop content padding, 12–16 px card padding, 8–12 px corner radii, subtle borders rather than heavy shadows. Avoid gradients, oversized hero text, decorative badges, unnecessary copy, or generic marketing landing-page styling.

### 4.3 Application shell and navigation

- Desktop: left fixed/collapsible sidebar around 220–240 px; content to the right; page title and relevant actions; scrollable main area.
- Tablet: collapsible sidebar/drawer; POS keeps cart visible if width permits. Otherwise cart opens as a clearly labeled full-height panel.
- Mobile: drawer navigation; tables become horizontally scrollable or compact cards; checkout remains operable.
- Sidebar order: Overview, Point of Sale, Orders, Inventory, Purchases, Menu, Recipes, Production, Expenses, Register, Reports, Settings. Suppliers accessible from Purchases.
- Show only permitted modules to the logged-in role, but enforce authorization independently of the UI.
- Provide route-specific loading skeletons, empty screens with useful next actions, validation messages, retryable network errors and explicit confirmations for destructive actions.
- Forms have visible labels, keyboard support, focus indicators and accessible dialogs. Use minimum touch target ~44 px for POS controls.
- Use Philippine peso formatting (PHP, ₱), local dates in Asia/Manila, and consistent quantities. Never display raw UUIDs as primary user-facing identifiers.
- Show meaningful status labels (In stock, Low stock, Out of stock; Posted, Draft, Voided; Paid, Refunded, Partially refunded). Only display actions actually available.
- Receipt print layout: narrow 80 mm-style and standard print fallback with print CSS. The browser print dialog is sufficient. Do not require a physical printer for checkout.

## 5. Authentication and authorization

Use Supabase Auth with email/password, sign-in, sign-out, password reset, session restoration and protected routes.

For initial setup, provide a documented, secure owner bootstrap command or migration-assisted procedure binding an existing Auth user to the store. Do not allow public signup to assign ownership. Owner can invite or provision cashier accounts through an authorized server-side mechanism (or documented Auth admin setup), activate/deactivate membership and reset credentials via the configured Auth workflow.

| Capability | Owner | Cashier |
|---|---|---|
| POS checkout, own register shift | Yes | Yes |
| View active product prices/availability | Yes | Yes |
| View sales history | All store orders | Own orders/current shift |
| Manage menu/recipes, inventory, purchases, suppliers | Yes | No |
| View ingredient cost, margins, full financial reports | Yes | No |
| Record expenses, manual stock adjustments | Yes | No |
| Refund paid order, apply discretionary discounts | Yes | No |
| Cancel own unpaid cart/order | Yes | Yes |
| Open/close own shift, view own shift summary | Yes | Yes |
| User administration and settings | Yes | No |

All business data is store-scoped even though the first release supports one store. Add store membership records, store_id on business tables, appropriate scoped unique constraints and foreign-key rules preventing cross-store references.

Enable RLS on every exposed business table. Use membership and role checks for reads, and restricted RPCs for authoritative writes. Do not expose cost-bearing columns/tables to cashiers merely because they can read products or sales. Use explicit safe views/RPC projections with appropriate grants and security semantics. Test direct API access, not just hidden buttons.

For privileged database functions, explicitly validate caller, active membership, store, role, and all entity IDs; use a safe fixed search_path and schema-qualified objects where appropriate. Revoke inappropriate default execution privileges. Never accept a client-supplied user ID as authoritative.

## 6. Units, money, dates and financial rules

### 6.1 Quantity normalization

Store inventory in one base unit per item, chosen at creation:
- Weight: g (purchase kg -> g using 1000).
- Volume: mL (purchase L -> mL using 1000).
- Count: pcs (packs/cartons/bottles as defined by item-specific conversion).

All stock calculations use normalized base units. UI can display kg/L for readability. Allow decimal quantities for mass/volume; count-based consumption must be integral unless a defined item uses a divisible base unit. Reject negative or zero transaction quantities where not allowed.

Gallon/pack/bottle/cup sizes must be explicitly configured or measured. Do not assume US gallon versus another local container or convert cups into grams using a generic ratio. For actual production, weigh flour, rice and chicken; record usable yields. Never convert mass to volume without an explicit measured conversion.

An item's base unit cannot be changed after posted movements without a controlled migration. Preserve conversion factor snapshots on purchase and recipe lines.

### 6.2 Currency and cost

- Currency: PHP only. Store payable amounts in integer centavos (bigint) or exact fixed-point numeric with two decimal places. Use exact decimal math, not binary floating point for authoritative calculations.
- Inventory quantities: fixed precision numeric (e.g. numeric(20,6)); unit costs and inventory values use sufficient precision internally (e.g. numeric(24,8)).
- Round final currency amounts to centavos consistently; use a deterministic rounding/residual policy so transaction totals and reports reconcile.
- Weighted average cost (WAC) is per inventory item per store: new average = (existing stock value + receipt cost) / (existing quantity + received quantity).
- A stock issue consumes quantity at its current weighted average cost and records immutable cost snapshots. Historical order COGS does not change when supplier price or recipe changes.
- Do not permit negative stock. When stock reaches zero, clear remaining inventory value deterministically; retain last known cost for estimates, not as available stock value.
- Menu costing estimates use current ingredient costs and active recipe; historical realized margins use the consumption snapshots at checkout.
- Discounts reduce sales revenue; do not reduce COGS. Expenses and wastage must not be double-counted.

### 6.3 Financial definitions

- Gross sales = sum of original paid order line totals before discounts.
- Net sales = gross sales - discounts - refunds (report them as separate fields).
- COGS = value of inventory issued to fulfill paid orders, less an explicitly authorized valid inventory return at original issue cost. Default for prepared food refunds is no restock and no COGS reversal.
- Gross profit = net sales - COGS.
- Gross margin = gross profit / net sales × 100, undefined when net sales is zero or negative.
- Inventory purchase spending = actual posted supplier payment outflows; distinguish this from quantity/value received and from COGS.
- Operating expenses = posted business expenses plus separately classified inventory wastage/loss where applicable; excludes ingredient purchases already capitalized into stock.
- Net operating profit = gross profit - operating expenses. This is an operational metric, not statutory accounting or tax profit.
- Cash flow = actual receipts minus supplier payments, operating cash payments and refunds, by payment method. Do not treat card/GCash payments as physical cash.
- Equipment purchases are separately classified capital expenditure/cash outflow, not automatically ordinary operating expense; no depreciation engine in this release.
- Store financial timestamps as timestamptz. Reports use Asia/Manila business dates (inclusive local start, exclusive next local day/end boundary). Record immutable effective/posting timestamps and actor for financial transactions; historical dates may be selected for reporting but disallow backdating inventory operations in V1 to avoid corrupting sequential WAC.

## 7. Database model

Implement SQL migrations with database-level constraints, indexed foreign keys, appropriate numeric precision, uniqueness and timestamps. Use UUID internal IDs and separate human-readable document numbers. Use non-destructive schema evolution. The following is the required logical model; table names can vary if the relationships and invariants are preserved.

| Table | Essential fields / relationships |
|---|---|
| stores | id, name, currency, timezone, contact/settings |
| profiles | auth user id, display name, timestamps |
| store_memberships | store_id, user_id, role, active |
| categories | store_id, name, sort_order, active |
| products | store_id, category_id, name, description, image_path, active |
| product_variants | product_id, store_id, SKU, name, flavor, portion_size, price_minor, active |
| inventory_items | store_id, name, SKU, type (raw/prepared/packaging), base_unit, reorder_point, active |
| item_unit_conversions | item_id, label, factor_to_base_unit, active |
| suppliers | store_id, name, contact, notes, active |
| inventory_balances | store_id, item_id, qty, inventory_value, last_known_unit_cost, updated_at; unique item/store |
| inventory_movements | store_id, item_id, signed_qty, signed_value, unit_cost_snapshot, movement_type, reference_type/id, actor, posted_at, reversal_of, reason |
| purchases | store_id, supplier_id, document_no, status, total_minor, supplier_reference, actor, posted_at |
| purchase_items | purchase_id, item_id, entered_qty, entered_unit, conversion_snapshot, base_qty, line_total_minor |
| supplier_payments | purchase_id, amount_minor, method, paid_at, reference, status/reversal |
| recipes | store_id, kind (sale/production), target_variant_id or output_item_id, name, version, yield_base_qty, status, activated_at |
| recipe_items | recipe_id, input_item_id, base_qty (per recipe yield), conversion_snapshot |
| production_batches | store_id, recipe_id/version, output_item_id, planned_qty, actual_yield_qty, actual_total_cost, document_no, status, actor, posted_at |
| production_batch_inputs | batch_id, item_id, actual_qty, cost_snapshot, movement_id |
| stock_counts | store_id, document_no, status, counted_at, posted_at, reason, actor |
| stock_count_items | count_id, item_id, expected_qty, counted_qty, difference_qty, expected_balance_version |
| orders | store_id, register_shift_id, order_no, status, subtotal_minor, discount_minor, total_minor, cogs snapshot, source/fulfillment type, actor, paid_at, optional notes |
| order_items | order_id, variant_id, recipe_version_id, name/flavor/portion snapshot, quantity, unit_price_minor, line_total_minor, discount allocation, cogs snapshot |
| order_item_consumptions | order_item_id, item_id, qty, unit_cost_snapshot, value_snapshot, movement_id |
| payments | order_id, method, amount_minor, cash_tendered_minor, change_minor, external_reference, actor, posted_at |
| refunds | store_id, order_id, payment_id, amount_minor, reason, actor, posted_at, request key |
| expenses | store_id, expense_no, category, classification (operating/capital), description, amount_minor, payment_method, paid_at, receipt_path, status, actor |
| register_shifts | store_id, cashier_id, opened_at, opening_cash_minor, closed_at, counted_cash_minor, expected_cash_minor, difference_minor, status |
| register_movements | shift_id, type (cash sale/refund/pay-in/pay-out), amount_minor, linked transaction, reason, actor |
| audit_logs | store_id, actor, action, entity_type/id, safe before/after data, reason, timestamp |
| operation_requests | store_id, operation, idempotency_key, payload_fingerprint, result reference, actor, created_at |

Use constrained status values and meaningful foreign keys. Exactly one recipe target is allowed: sellable variant or prepared output item. Unique active recipe per target. Preserve recipes and catalog history referenced by transactions; archive instead of deleting. Never hard-delete posted financial/stock records.

Ledger movement types: opening, purchase_receipt, purchase_return, production_input, production_output, sale_issue, authorized_return, wastage, adjustment_in, adjustment_out, reversal. Signed values follow the direction of stock/value; prohibit arbitrary client-authored movement rows.

Use inventory_movements as the append-only source of truth, with inventory_balances as a transactional aggregate for efficient reads. Provide a reconciliation query/test ensuring sum(qty/value movements) equals balances. Index store+date, status, supplier and item identifiers for commonly filtered screens; paginate large histories.

## 8. Core modules and workflows

### 8.1 Owner onboarding / settings

Initial setup: store name Krunch, PHP, Asia/Manila, optional logo and contact details. Configure categories, items, units, thresholds, suppliers, recipes, menu prices and opening stock. Show clear setup empty states. Opening stock requires quantity and known valuation; if truly unknown, require explicit owner acknowledgment of zero valuation or estimated cost. Record opening stock via a ledger movement.

Settings include user management, business profile, receipt header/footer, threshold management, expense categories and default payment methods. Provide owner guidance to verify actual prices/yields before launch.

### 8.2 Dashboard (`/overview`)

Date filter Today, Yesterday, Last 7 days, This month, Custom. Display net sales, order count, COGS, gross profit, operating expenses, net operating profit, and purchase spending separately. Display daily/hourly sales chart as appropriate for range, best-selling products/flavors by units or revenue, payment breakdown, low stock table and links to actionable modules.

Use real aggregated queries; no hardcoded KPIs. Comparing prior period is optional; if shown, compute it correctly and hide percentage when baseline is zero. Show zero/empty values clearly.

### 8.3 Catalog (`/menu`)

Manage categories, products, variants, photos, portion size, flavor, SKU, price and active state. Suggested seed variants: 2pc and 3pc rice meals for Yangnyeom, Sweet Sriracha, Soy Garlic and Honey Butter; chicken-only group sizes and add-ons (rice, extra sauce) configurable. Do not assume actual portion weights/prices. Each sellable variant must have a valid active recipe before becoming available at POS, including packaging and add-ons where applicable.

Archive variants instead of destroying history. Product pricing changes apply only to subsequent checkout; existing order snapshots remain unchanged. Validate prices and prevent accidental duplicate SKUs. Owner can preview current estimated cost and price/margin before activation.

### 8.4 Inventory (`/inventory`, item detail)

Table includes name, type, on-hand, display unit, weighted average cost, stock value, threshold and stock status. Search, filter raw/prepared/packaging and low/out of stock, sort and paginate. Item detail shows movements, current stock and recipe usage.

Stock status: out of stock when qty=0, low when qty>0 and <= threshold, otherwise in stock.

Actions:
- Create/edit or archive item; configure allowed purchase units and conversion.
- Direct owner opening stock or adjustment with quantity and reason; inbound adjustment must have explicit cost, outbound uses current WAC.
- Record waste/spoilage with type, reason, quantity and timestamp; reduce inventory at WAC and classify loss as operating expense once.
- Stock count: capture expected quantity, actual count, variance. Post all differences atomically after confirming no conflicting movements since count started; if stale, require review/recount. Do not silently reset balance.
- View ledger and export filtered movements.

Inventory item archived only when no active recipe references it and stock is zero (or after approved disposition). Do not offer direct editing of current stock.

### 8.5 Suppliers and purchases (`/purchases`, `/suppliers`)

Purchase form: supplier, reference, receipt date metadata, multiple ingredient lines, quantity, unit/conversion, line cost, optional notes. Draft does not change inventory. Finalize purchase posts receipt, increases stock/value and recomputes WAC in one transaction.

Support all of the following: fully paid at receipt, unpaid or partial payment; payment log and outstanding balance; Cash, GCash and Other recorded methods. A supplier payment does not increase inventory again. Record actual outflows separately.

Require confirmation before posting; prevent duplicate submit with idempotency. Posted records cannot be freely edited. Support owner purchase return for remaining available stock, consuming stock at current WAC and recording original supplier refund/credit separately; disclose valuation difference as a signed purchase-return gain/loss in operational reports. A void/reversal of an erroneous receipt is allowed only when safe and no subsequent affected movements or payments conflict; otherwise use compensating return/adjustment with reason. No negative stock. Preserve audit trail.

### 8.6 Recipes and costing (`/recipes`)

A sale recipe specifies inventory consumption per standard number of servings (typically 1). A production recipe specifies ingredients consumed to produce a planned yield of a prepared item.

- Recipe editor: select target, yield, multiple inputs, quantities/units, packaging and relevant add-ons. No duplicate inputs unless aggregated unambiguously.
- Display each input normalized quantity, current cost/unit and estimate subtotal. Show total estimated serving cost, product price, gross profit and gross margin. Target margin price = estimated cost / (1 - target margin) for 0 <= margin < 1. Round selling price as owner chooses.
- Separate recipe drafts and active versions; edits create new immutable versions once activated. An order references the exact active version used at checkout.
- Prepared items are consumed as stock, not automatically expanded into raw ingredients at sale. Avoid deducting raw ingredients twice. Reject self-reference/cyclic production recipes.
- Clearly warn when a recipe's costs or conversions are unset, rather than treating unknown costs as free.
- Availability estimate for a product = minimum floor(on-hand / per-serving ingredient qty) over required inputs. The estimate is not a reservation and can change before checkout.

Example only: a 3pc Yangnyeom Rice Meal uses weighed chicken, prepared batter or raw coating ingredients (choose one), prepared rice or raw rice allocation (choose one), prepared Yangnyeom sauce and one package. Real quantities must be measured and configured by the owner.

### 8.7 Batch production (`/production`)

Prepare sauce, batter mix, rice, portioned chicken or cooked chicken if the owner uses batch preparation.

1. Choose active production recipe and target quantity.
2. Calculate expected inputs; allow recorded actual consumed quantities and actual output yield.
3. Preview costs; reject insufficient inputs. Require positive measured output for normal batch.
4. In one transaction: consume inputs at WAC, add output quantity with total input value, compute output WAC, save snapshots and movements.
5. If actual yield is lower than expected, input cost remains allocated to usable output. A fully failed batch is logged as input wastage with no fabricated output.
6. Batch history shows planned/actual yield, cost, actor and timestamp. Corrections to finalized batches require controlled reversal or explicit adjustments, never destructive editing.

Oil tracking: choose one documented costing mode per oil item. For initial release, owner may allocate measured oil consumption through a batch recipe or a dedicated wastage/usage adjustment for oil replaced/discarded. If oil is already allocated in production/product recipes, do not expense the same oil again. Do not assume a gallon lasts an exact number of cooking sessions. Per-sale oil estimates must be reconciled via stock count. Record actual usage and distinguish normal production consumption from abnormal wastage.

Do not imply stock tracking validates food safety; expiration, holding time and temperature controls are outside this software's initial scope.

### 8.8 POS (`/pos`)

Layout: category/filter tabs, search, product cards with image/name/portion/flavor/price/availability, right cart. Large touch-friendly quantity buttons and primary checkout action.

- Require active cashier register shift before checkout.
- Add variants, quantity controls, notes, order type (pickup/delivery/dine-in if enabled). Add-ons are independent variants with their own recipe.
- Display order subtotal, owner-authorized discount if applicable, final total; use clear currency.
- Choose Cash or GCash. Cash: enter tendered amount >= due, show change, record only sale total as net cash inflow. GCash: confirm receipt manually outside app, record optional reference and explicitly mark as recorded, not gateway-verified.
- V1 one payment method per order (no split payments). No online payment simulation.
- Unpaid cart is a draft and does not consume stock, reserve stock or change sales; can be cleared/cancelled. Do not store financial processing state solely in browser; optional persistent draft must not be counted as sold.
- At checkout server validates active user/shift, variant/recipe status, quantities, current prices, discount permissions, inventory, payment and all references. Recalculate totals on server. If price or recipe changed since quote, return a clear conflict and request review before paying.
- Atomically insert order, items, payment, stock movements, consumption snapshots, register cash movement (Cash) and audit data. Assign unique human-readable order number.
- If any item is insufficient or any write fails, roll back entire checkout. Preserve cart and show exact problem. No partial sale and no duplicate charge/stock deduction.
- Disable repeated submission while loading; use persisted idempotency key for retry after network timeout. If response is lost, reconcile using same key rather than immediately creating a new order.
- On success show order number, receipt, print action and New order. Clear cart only after confirmed successful response.
- For a paid but unfulfilled order, owner uses refund procedure. Paid is not synonymous with delivered/fulfilled; optionally track kitchen/fulfillment status separately (received/preparing/ready/completed) without affecting financial stock logic.
- Do not claim offline processing; network interruption must clearly prevent posting until connectivity returns.

### 8.9 Orders and refunds (`/orders`)

Filter by business date, order number, cashier, payment method and financial/fulfillment status. Order detail includes immutable order item/price/discount snapshots, recorded payment, receipt, refund history and owner-only costs.

Refund (owner only): full or partial amount with original payment method, reason and recorded actual refund. Enforce cumulative refunds <= original received amount. Default is no restock for prepared food, so original COGS remains. For an actual safe return of unused unopened items only, offer explicit owner stock-return workflow with original consumption references and original issue cost, capped by original issued quantity less previous returns. Never automatically restock a refund.

Refunds adjust net sales on the refund posting date; original sales date and original order snapshots remain unchanged. Label partially refunded/refunded based on total refunds. A refund is a recorded financial action, not an automatic GCash transfer.

Cash refunds from an open shift affect that shift's expected cash. Require an open shift for cash refunds, and record the shift and actor. Preserve audit and reason. Prevent duplicate refund replay.

### 8.10 Expenses (`/expenses`)

Record description, category, paid amount, payment method, date, optional receipt photo/file and notes. Categories include electricity (actual allocated amount), water, LPG, transport, labor, rent, marketing, other operating costs and equipment/capital purchases. Require owner action and confirmation for corrections; use a void/reversal with audit rather than deleting history.

Purchases of inventory go through Purchases, not ordinary Expenses; avoid duplication. Wastage is generated from inventory movements and shown as a derived operating loss, not another manually entered expense. Cash-paid expenses can be linked to the current register shift only if money actually leaves that drawer; record matching shift pay-out, not an additional expense. Receipt uploads must be access-controlled and validated for type/size.

### 8.11 Register (`/register`)

- One active shift per cashier; open with counted starting cash.
- Cash sales increase expected drawer cash by paid amount, not tendered amount.
- Cash refunds and authorized drawer pay-outs reduce it. Manual pay-ins/pay-outs require reason; owner approval for discretionary adjustments.
- GCash sales appear in payment summary but never affect physical drawer amount.
- Close shift with counted closing cash; calculate expected cash = opening cash + cash sales + pay-ins - cash refunds - pay-outs. Difference = counted - expected.
- Record immutable close snapshot, actual count, actor and discrepancy note when nonzero. Prevent checkout after closure. Shift open/close and checkout lock the same shift record to avoid races. Owner can view previous shifts and discrepancies.

### 8.12 Reports (`/reports`)

Use actual database-backed aggregations with business date filters, owner-only financial access, consistent formulas and pagination/export.

- Sales summary: gross sales, discounts, refunds, net sales, paid orders, average order value, units sold, payment breakdown.
- Products: by variant/flavor/category, quantity sold, revenue, historical COGS, gross profit. Do not use current prices/recipes to restate old sales.
- Inventory: on-hand, value, movements, low stock, wastage, usage by item, count variances.
- Purchasing: receipts, supplier spending, payment history, outstanding amounts, purchase returns.
- Expenses: category totals, operating/capital split, cash vs GCash.
- Profit: net sales, COGS, gross profit, operating costs (including derived waste/loss), net operating profit.
- Cash flow/register: recorded inflows/outflows by actual payment method, shift reconciliation.
- CSV export of each report: consistent selected filters, escape formulas and CSV fields, include currency/unit headers and timezone-aware date values.

Show definitions/help only where necessary to distinguish purchasing spend, COGS and cash flow. No tax-return or official accounting claims.

## 9. Transactions, concurrency and correctness

Required transactional command boundaries (names illustrative):
- post_purchase, record_supplier_payment, return_purchase
- post_opening_stock, post_adjustment, post_stock_count, post_waste
- activate_recipe, post_production_batch
- open_shift, post_checkout, close_shift
- post_refund, post_authorized_return
- post_expense, reverse_expense, post_register_movement

For every authoritative command:
1. Authenticate and authorize the caller.
2. Validate every store/entity relationship and input; enforce allowed status transitions.
3. Claim an idempotency key unique for store and operation. Reject identical key with different canonical payload; return prior committed result for identical replay. Protect concurrency with unique constraints and transaction-safe locking.
4. Acquire row locks for affected balance records in stable item-ID order (and shift/other records in a globally consistent order). Ensure balance rows exist without races.
5. Compute values using server-side precision. Check aggregate required stock across the entire cart/batch, not each line independently.
6. Insert all related snapshots, ledger rows, update balances and record audit entries in one atomic transaction.
7. Return identifiers, totals and useful resulting statuses. Any failure rolls back all effects.

Implement explicit error codes for validation, unauthorized, insufficient stock, stale quote/count, invalid state and idempotency conflicts. Client maps these to readable messages. Retry transient failures safely with bounded backoff and same request key; never retry permanent validation failures blindly.

Sensitive write operations must not be bypassable by direct table INSERT/UPDATE/DELETE. Test concurrent checkouts for last available serving, duplicate purchase posting, stock-count staleness, concurrent shift closure, and repeated refunds.

## 10. Security, reliability and operations

- RLS and least-privilege DB grants on all business data; enforce roles in functions as well as API/UI. Use private storage buckets or appropriate limited access for receipts; public product images only if intended.
- Secrets via environment/deployment config; frontend only public/publishable Supabase config. Environment template uses placeholders; ignore real env files.
- Validate input size, IDs, quantities, enum choices and text length; escape display and exports. Do not store card numbers, PINs, GCash passwords or unrelated customer personal data.
- Log actionable errors without credentials or unnecessary personal data. Audit sensitive mutations with actor, entity, reason and safe before/after snapshots. Cashiers cannot mutate audit records.
- Separate dev/test/staging/prod data; no demo seeds in production.
- Document backup capability for the selected Supabase plan, schedule owner backups when needed, and document a restore rehearsal to a non-production database. Never claim backup configured unless verified.
- Provide migration/setup commands, Auth callback/reset URL configuration, production bootstrap steps, build/deploy guidance, and operational restore/troubleshooting notes.
- Avoid unnecessary realtime subscriptions; invalidate/refetch on mutation and refresh critical stock at checkout. Paginate lists, aggregate reports in database and verify key query performance.
- No destructive reset button in production. Use explicit confirmations for refunds, counts, reversals, shifts and adjustments.

## 11. Implementation milestones (execute in order)

For each milestone: update progress file, implement migration/domain logic, connect the UI to actual data, add tests, run checks, record results, and only then proceed. Refactor earlier work if later dependencies reveal defects.

### M0 — Repository and foundations
- [ ] Inspect repository and supplied UI mockup; record architecture and any assumptions.
- [ ] Configure TypeScript, approved libraries, shadcn/ui + Tailwind design tokens, Lucide React, Recharts, TanStack Query and QueryClient defaults, lint, app shell, routing, errors and env validation.
- [ ] Start local Supabase, implement initial migrations, generated types and seed procedure.
- [ ] Add CI for lint, typecheck, unit tests, database integration and build.
- [ ] Implement owner/cashier auth and secure bootstrap.
- **Exit gate:** clean local startup, login/logout, correct protected routes, role isolation and cross-store DB tests.

### M1 — Items, suppliers, purchases and stock ledger
- [ ] Complete item CRUD/archive, conversion editor, supplier UI and opening stock.
- [ ] Implement append-only ledger/balance logic, movement views, stock adjustments and counts.
- [ ] Implement draft/post purchase, WAC, supplier payment, return and outstanding balances.
- [ ] Add stock warnings, wastage, inventory and purchase history.
- **Exit gate:** purchase and adjust real stock, verify balance and value reconcile, reject unauthorized/stale/duplicate writes.

### M2 — Menu, recipes and production
- [ ] Implement product/variant management, category, image, pricing.
- [ ] Version sale and production recipes, calculate live costs and estimated margins.
- [ ] Implement batch production actual input/output yield, failed batch wastage and history.
- [ ] Prevent double-deduction and invalid/cyclic recipes.
- **Exit gate:** produce prepared sauce, verify raw stock deduction and output value, activate a costed meal recipe.

### M3 — POS, shifts and orders
- [ ] Complete register open/close, expected cash and discrepancy.
- [ ] Build reference-inspired POS UI with search, cart, quantity, notes and payment.
- [ ] Implement atomic checkout with authoritative totals, stock deduction, snapshots and idempotency.
- [ ] Build order history/detail, print receipt, refunds and authorized returns.
- **Exit gate:** complete Cash and GCash sales using real stock, retry safely, reject oversell, print receipt, refund and close shift with correct cash reconciliation.

### M4 — Expenses, dashboards and reports
- [ ] Implement expense capture, categories/classification and auditable correction.
- [ ] Implement actual date-filtered sales, ingredient spend, stock, profit and cash flow queries.
- [ ] Build charts, low stock and top flavors dashboard; report screens and CSV exports.
- **Exit gate:** all totals reconcile with seeded transaction fixture and report date boundaries.

### M5 — Security, UX, deployment readiness
- [ ] Complete RLS/grant/access review, input validation and audit verification.
- [ ] Finish loading, empty, error, no-stock, stale-quote and responsive states.
- [ ] Test owner/cashier scenarios and concurrent database operations.
- [ ] Run all quality gates, repair issues, verify production build and CI.
- [ ] Document install, env, owner bootstrap, migration, data entry, backup/restore and deployment.
- [ ] If owner provides authorized staging/production credentials, deploy as directed and smoke-test the actual deployed app; otherwise mark production deployment pending, not verification complete.
- **Exit gate:** all Definition of Done items satisfied for local/staging system, with deployment status honestly documented.

## 12. Test strategy and mandatory acceptance scenarios

Unit tests must cover unit conversion, rounding, price/margin formula, order status, cash change, local-date ranges and report helper logic. Database integration tests must use actual migrations and transaction functions under appropriate authenticated roles. Playwright tests must use real backend test data (not mocked as the sole E2E backend).

Seed isolated test stores and users with deterministic test-only credentials through a safe setup script. Never include live credentials. Test setup/teardown must refuse a production database.

### 12.1 Worked financial/stock fixture (mandatory)

Use this simplified artificial fixture to validate the numbers independently of UI and real Krunch recipes. All costs in PHP. Ignore labor and tax in fixture.

1. Receive and pay cash for 1,000 g chicken at ₱200 and 50 packaging pieces at ₱50.
2. Receive and pay cash for another 1,000 g chicken at ₱240.
3. Verify: chicken 2,000 g, inventory value ₱440, WAC ₱0.22/g; packaging 50 pcs, value ₱50, WAC ₱1/pc; paid purchase spending ₱490.
4. Create test meal variant selling for ₱100, recipe 150 g chicken + 1 packaging piece. Estimated COGS ₱34, gross margin 66%.
5. Open a shift with ₱500 physical cash. Sell two meals in one Cash checkout, tender ₱250, charge ₱200, change ₱50.
6. Verify chicken 1,700 g value ₱374; packaging 48 pcs value ₱48; COGS ₱68; net sales ₱200; gross profit ₱132; expected cash ₱700.
7. Sell one meal via GCash for ₱100. Verify chicken 1,550 g value ₱341; packaging 47 pcs value ₱47; total gross/net sales ₱300; COGS ₱102; gross profit ₱198; expected cash remains ₱700.
8. Record ₱20 operating expense paid from outside the drawer. Net operating profit ₱178; expected cash unchanged.
9. Record a ₱50 partial refund against the first cash order from this shift, no restock. Verify net sales ₱250, COGS ₱102, gross profit ₱148, operating expense ₱20, net operating profit ₱128, expected cash ₱650.
10. Close shift with counted ₱645; discrepancy -₱5. The discrepancy is reported, not automatically duplicated as an operating expense.
11. Verify stock value remaining ₱388, total received value ₱490 minus COGS ₱102. Purchase spending remains ₱490 and is not subtracted again from net profit.
12. Replay original checkout/refund requests with same keys and identical payload; no additional orders, refunds or movements. Different payload with same key is rejected.

### 12.2 Batch production fixture

1. Receive 1,000 g ingredient A worth ₱100 and 500 g ingredient B worth ₱100.
2. Produce 600 g of prepared sauce using 500 g A (₱50) and 250 g B (₱50) with actual yield 600 g.
3. Verify remaining A 500 g, B 250 g, sauce 600 g valued ₱100; raw value remaining ₱100, total inventory value still ₱200.
4. Create product recipe consuming 60 g sauce only. Sell one serving.
5. Verify sauce 540 g, value ₱90, COGS ₱10; raw A/B stocks unchanged by sale. Total inventory value ₱190. This must work despite fractional sauce unit cost.
6. Record 60 g sauce wastage. Verify value reduction ₱10, operating wastage loss ₱10, no extra sale COGS; do not duplicate in manual expenses.

### 12.3 Required additional cases

| ID | Scenario | Expected |
|---|---|---|
| T01 | Sign in as owner, cashier, unauthenticated user | Correct routes, direct API authorization and data projections |
| T02 | Cross-store IDs supplied to functions | Rejected; no mutation |
| T03 | 2 kg purchase normalized to grams; configured pack conversion | Correct base units, historical conversion snapshot |
| T04 | Partial/unpaid purchase with later payment | Inventory received once; outstanding/payment reports correct |
| T05 | Stock count stale after intervening sale | Reject/review; no incorrect balance overwrite |
| T06 | Oversell due to shared ingredient across cart lines | Entire checkout rejected; no partial movement/payment |
| T07 | Concurrent buyers for last available serving | Exactly one commits; no negative stock |
| T08 | Simulated checkout failure after partial work | All changes rolled back |
| T09 | Network response lost then repeat checkout key | Exactly one order/payment/stock effect |
| T10 | Menu price or recipe changed after adding to cart | Conflict/review; no silent unexpected charge |
| T11 | Cash insufficient tender or invalid GCash confirmation | Checkout rejected |
| T12 | Cancel unpaid draft | No stock, payment, sales or register effect |
| T13 | Refund more than paid or repeat refund | Excess rejected; no duplicate side effect |
| T14 | Prepared food refund | No restock and original COGS preserved |
| T15 | Authorized actual unopened item return | Cap original quantity; correct original-cost return |
| T16 | Change purchase cost or active recipe after historical sale | Historical cost/price/profit unchanged |
| T17 | Stock reaches zero with fractional unit costs | Quantity/value reconcile exactly, no phantom residual |
| T18 | Cashier closes shift simultaneously with checkout | Serialized valid outcome; no sale on closed shift |
| T19 | Local midnight date boundary; refunds on later dates | Correct Manila date bucketing, no double counting |
| T20 | Expense void/reversal, drawer-linked and non-drawer expense | Correct report/drawer effects and immutable audit |
| T21 | Discount validation and cash change | Revenue reduced, COGS unchanged, correct cash amount |
| T22 | Owner cashier account deactivated | Subsequent restricted actions rejected |
| T23 | Cashier direct reads of protected costing fields | Denied |
| T24 | Archive used ingredient/product; cyclic recipe | Invalid archive/cycle rejected, past data preserved |
| T25 | CSV export with delimiter/newline/formula-like input | Safe, correctly formatted export |
| T26 | Production batch insufficient inputs or zero normal output | Rejected atomically; valid failed-batch wastage supported |
| T27 | Purchase return after WAC changes | Correct current valuation, supplier credit and explicit variance |
| T28 | Reload app and sign in on another device | Saved inventory, orders and reports persist |
| T29 | Desktop/tablet/mobile keyboard/touch and empty/error states | Usable, no critical layout overflow or dead controls |
| T30 | Refund, purchase, count, expense and user changes | Audit log identifies authorized actor, reason and entity |
| T31 | Reconcile all movement quantities and values with balances | No unexplained difference |

## 13. Development and deployment documentation

README must include actual supported commands; typical scripts to expose (adapt to project package manager):

```bash
npm ci
# Start local Supabase using the project's pinned CLI workflow
npm run dev
npm run lint
npm run typecheck
npm run test
npm run test:db
npm run test:e2e
npm run build
```

Provide a reproducible dev reset/seed command restricted to local or disposable test DB. Document how to install/start dependencies, apply migrations, regenerate types, create first owner, create cashier, configure real inventory/menu/recipes and run the full tests.

Example public client config (replace with project-supported naming):

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Do not include service role, database password or secret payment credentials in VITE-prefixed variables. Keep admin-only bootstrap credentials in separate protected server/local environment.

Document production rollout:
1. Create/select authorized production Supabase project, region chosen by owner (Singapore is a reasonable preference if available).
2. Apply reviewed migrations and verify RLS; no demo data.
3. Configure Auth site URL and redirect/reset URLs, actual email delivery configuration and owner account.
4. Configure Vercel build settings and public client env; verify SPA route fallback and HTTPS.
5. Register actual products/suppliers, inventory opening quantities/costs, verified recipes and prices.
6. Walk through a staging sale/refund and reports; production smoke tests use authorized test transactions that are clearly handled.
7. Document backups, incident recovery and any compliance limitations. Supply only verified deployment URL when available.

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

## 15. Owner decisions and configurable defaults

These are implementation assumptions that can be revised without redesigning the system:

- Use single-store browser app, owner and cashier roles, PHP, Asia/Manila.
- Use weighted-average inventory costing, strict non-negative stock, sale deductions at paid checkout, and production batches for prepared stock.
- Manual GCash recording (not payment gateway), cash register shifts, manual operational receipts, no offline checkout.
- Use orange/off-white brand palette and the supplied reference mockup. Real logo/colors can replace proposed tokens.
- Confirm actual ingredient purchase units, supplier prices, conversions, recipe yields, sale portions, packaging, oil usage, prices and target margins during onboarding. No example business figures in the spec are authoritative.
- No official invoicing/tax calculation until a specific compliance requirement and verified implementation are supplied.

**End objective:** Deliver a system the owner can use to operate Krunch from the first purchase through the last sale of the day, with reliable stock, spending, sales and profitability records — not just UI screens.
