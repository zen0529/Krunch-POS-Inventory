# Real-time Kitchen Orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A committed POS order appears automatically on a second, kitchen-only tablet while both devices are online.

**Architecture:** Supabase remains the authoritative database. A minimal, RLS-protected kitchen ticket table is populated in the existing checkout transaction and published through Supabase Postgres Changes. Notifications invalidate TanStack Query reads; authorized database reads supply the actual order details and recover missed events.

**Tech Stack:** Existing React/Vite/strict TypeScript, Supabase JS/Auth/Postgres/Realtime, TanStack Query, shadcn/ui/Tailwind, Lucide, Vitest, pgTAP and Playwright. No new dependency or separate WebSocket server.

**Spec:** `KRUNCH_SYSTEM_SPEC.md`, `AGENTS.md`, and the design below. The owner approved implementation on 2026-12-21. Local implementation and release gates are complete; hosted apply/deployment and actual iPad Safari testing remain pending. See `IMPLEMENTATION_PROGRESS.md` for evidence and review corrections.

## Proposed design and scope

- Internet-dependent operation is retained. No offline database, offline sales, PWA cache, local server or synchronization queue.
- One cashier device creates orders; one kitchen device signs in with its own restricted account and opens `/kitchen`.
- Version one is a read-only live order board. Display order number, Manila order time, order type, item/variant/flavor/portion, quantities, notes and recorded refund status. Do not show prices, payment references, costs, margins or customer/account administration.
- Board defaults to the current Manila business date, newest orders first, with a date selector and bounded pagination (20 orders/page). Historical orders remain accessible; new arrivals on a historical date do not reset the selected date. Previous-day orders are available through the date selector, including around midnight.
- Owner can view the board. Cashiers retain their existing own-order permissions; they do not acquire all-store order visibility. Kitchen gets only its store's kitchen projection, not access to full order/payment tables.
- Existing paid Cash/GCash checkout is the source of tickets. Unpaid drafts, failed checkouts and rolled-back sales never appear. The previously discussed Online Payment rename, pending payments and reference-number requirements are a separate change, not implicitly included here.
- Preparation buttons, automatic cancellation, sounds, push notifications and printer setup are deferred. Refund badges come from existing records; refunds do not silently delete kitchen tickets or instruct staff to stop preparation.
- Show `Connecting`, `Live`, or `Updates interrupted` honestly. Keep the last data visible with an explicit stale warning when disconnected. Manual Refresh remains available.
- On first subscription confirmation, resubscription, browser focus and return from iPad suspension, refetch the selected board page and its count. Realtime is an invalidation signal, never an assumed durable queue.
- Acceptance target: a committed order appears on page one of the current-day board within 3 seconds on a healthy local test connection. This is a tested target, not a guaranteed network SLA.

## Global constraints

- "Use feature-first modules organized by business domain, not by user role." Kitchen display belongs to `src/features/orders/`; do not create a second orders implementation under a kitchen-role folder.
- "Do not require a physical printer for checkout."
- "Do not claim offline processing; network interruption must clearly prevent posting until connectivity returns."
- All financial/stock writes remain in the existing transactional checkout. A notification or kitchen read must never repeat payment or stock deduction.
- Append new CLI-generated migrations; never edit applied migrations. Use explicit `--local` for local commands because this repository is linked to hosted krunchDB.
- No production test data, destructive actions or additional dependencies. Preserve existing working changes.
- Plan approval includes the proposed new `kitchen` role and kitchen-only projection. Do not grant kitchen staff owner or cashier credentials as a shortcut.

## Review focus

1. Adding a third role must not make generic member checks grant checkout/register/catalog access to kitchen users; Task 1 adds negative authorization tests.
2. An order inserted before its line items must become visible only as a complete committed order; Task 2 tests rollback and full projection.
3. A sale between initial fetch and channel subscription, or during iPad suspension, must appear after catch-up; Tasks 3 and 4 cover both races.
4. Duplicate notifications and subscription retries must not duplicate cards, channels or financial writes; Tasks 3 and 4 test cleanup and idempotency.
5. Midnight, pagination and new arrivals while browsing history must not hide records or unexpectedly reset navigation; Tasks 3 and 4 cover these conditions.

## Task 1: Restricted kitchen account

**Files:** new CLI-generated migration under `supabase/migrations/`; `supabase/tests/identity_security.test.sql`; `supabase/tests/security_catalog.test.sql`; `src/features/auth/types.ts`; `src/features/auth/supabase/auth.ts`; `src/features/settings/{schemas.ts,supabase/team.ts,hooks/use-team.ts,page/TeamPage.tsx}`; `src/app/App.tsx`; regenerated `src/types/database.ts`.

**Interfaces:** `StoreAccess.role` becomes `'owner' | 'cashier' | 'kitchen'`. Preserve `configure_cashier` and its existing public contract; add owner-only `configure_kitchen(p_store_id uuid, p_user_id uuid, p_display_name text, p_active boolean, p_reason text) returns void`, following the existing confirmed-Auth-user, owner-protection, locking and audit conventions.

- [ ] Add failing SQL tests: owner may activate/deactivate a confirmed kitchen account; cashier/kitchen/anonymous and cross-store requests are rejected; owner membership cannot be replaced; membership changes are audited.
- [ ] Add failing authorization tests proving kitchen cannot call checkout, open/close a register, post refunds, read financial data or use unrelated inventory/catalog APIs. Enumerate all current `private.require_member`, `private.store_role(...) is not null`, and non-owner UI branches before changing the role constraint.
- [ ] Run `npm run test:db`; establish behavioral failures, then add the migration. Keep existing commerce helper `private.require_member` restricted to owner/cashier. Give kitchen APIs their own explicit active-role checks. Review all existing generic-member RLS/read functions and restrict business surfaces as needed; retain only identity/store/profile reads necessary for sign-in.
- [ ] Extend team UI with a kitchen-account action using existing React Hook Form/Zod and confirmed Auth account provisioning. Preserve cashier behavior and display accurate role-specific labels. Restrict routes/navigation so kitchen can reach only the kitchen board and its necessary account/sign-out UI; direct URL attempts are denied too.
- [ ] Add schema/unit tests for kitchen configuration and access parsing, regenerate database types using `npm run db:types`, and rerun affected tests plus lint/typecheck. Commit this feature slice separately when implementation is authorized.

## Task 2: Transactional kitchen ticket and safe read projection

**Files:** new CLI-generated migration; new `supabase/tests/kitchen_orders.test.sql`; `src/types/database.ts`; `src/features/orders/{types.ts,supabase/kitchen.ts,tanstack/kitchen.ts}`; `src/lib/sale-cache.ts`.

**Interfaces:**

- `public.kitchen_tickets`: `order_id uuid` primary key, `store_id uuid`, `created_at timestamptz`; composite foreign key `(store_id, order_id)` to orders. Contains no financial data, notes or user-identifying fields.
- Private trigger on `orders` INSERT creates one ticket within the checkout transaction. Replays of an existing checkout do not insert a second ticket. Trigger function has fixed search path and no browser EXECUTE privileges. No historical ticket backfill in this release.
- Publish only `kitchen_tickets` in `supabase_realtime`, with idempotent publication membership checks. SELECT grant plus RLS allows active owner/kitchen for the same store; no anonymous or direct browser writes. No DELETE stream or public channel.
- `public.kitchen_orders(p_store_id uuid, p_date date, p_page integer default 0, p_page_size integer default 20) returns jsonb`: allow active owner/kitchen only; validate date/page/page-size, limit page-size to 100; return `{rows,total}` with the safe board fields above. Query persisted orders/items by Manila date, ordered by `paid_at desc,id desc`. Include historical orders without tickets so existing sales are visible without rewriting posted history. Compute full/partial refund badge without financial amounts.
- `readKitchenOrders(storeId: string, date: string, page: number, signal: AbortSignal)` returns a runtime-validated typed projection. Query key: `['orders',storeId,userId,role,'kitchen',date,page]`; stale time 5 seconds.

- [ ] Write failing SQL tests for successful sale -> one ticket with full item projection, identical-key replay -> same ticket, failed/rolled-back checkout -> no ticket, safe field allowlist, wrong-role/cross-store/anonymous denial, no browser writes, and publication membership.
- [ ] Run `npm run test:db`; implement migration and typed service/query options; regenerate types. Keep original posted orders, items, payments and stock ledger immutable.
- [ ] Include sale-cache invalidation for kitchen keys through the existing orders prefix. Ticket creation is additive; do not change checkout payload or payment rules.
- [ ] Run DB tests and `npm run test:db:replay`; verify clean migration replay, restored permissions and no stock/financial regressions. Commit the slice separately.

## Task 3: Live board and reconnect recovery

**Files:** new `src/features/orders/supabase/kitchen-realtime.ts`; `hooks/use-kitchen-orders.ts`; `hooks/use-kitchen-realtime.ts`; `tanstack/kitchen.ts`; `page/KitchenPage.tsx`; `components/KitchenOrderCard.tsx`; `index.ts`; `src/app/App.tsx`; corresponding `*.test.ts(x)` files. Inspect `docs/ui-references/` before UI implementation.

**Interfaces:** `subscribeKitchenTickets(access: StoreAccess, onChange: () => void, onStatus: (status: 'connecting' | 'live' | 'interrupted') => void): () => void` owns the Supabase channel and returns cleanup. `useKitchenOrders(access,date,page)` owns TanStack reads; `useKitchenRealtime(access)` owns lifecycle and targeted invalidation. Components never call Supabase directly.

- [ ] Add failing tests for INSERT invalidating only that identity/store's kitchen prefix, every `SUBSCRIBED` status causing catch-up refetch, initial subscription/fetch race, interrupted connection showing stale state, repeated events rendering one record, and cleanup on unmount/logout/store/role changes.
- [ ] Subscribe to `postgres_changes` INSERT on `public.kitchen_tickets`, filtered by store ID. RLS supplies authorization; the filter is not a security boundary. Do not merge raw payloads into the board or assume every event arrived.
- [ ] Implement connection status, channel cleanup, bounded reconnect behavior using the SDK, refetch on visibility/focus/online recovery, and a 30-second reconciliation refetch only while the board is visible and online. Keep manual Refresh. Observe existing session/token management; no separate credential cache. Refetch projection even when channel is healthy to recover a silent missed event and refresh refund badges.
- [ ] Build `/kitchen` with date/page controls, newest-first cards, loading/error/empty/stale states and 44px minimum targets. Preserve selected historical date and page; show a new-orders indicator when arrivals affect the current-day page one while another page is selected. Use Manila date rollover logic and offer an explicit switch to the new day without hiding the previously selected day.
- [ ] Add tests for page/date persistence, long notes/product names, empty state, query errors, midnight behavior, logout cache isolation and denied kitchen navigation. Run targeted unit tests, lint, typecheck and build; commit the slice separately.

## Task 4: Cross-device acceptance and rollout documentation

**Files:** new `tests/e2e/kitchen.spec.ts`; guarded local fixture setup in `scripts/local-setup.ts` as necessary; `scripts/check-replay.ts` only if replay expectations require it; `docs/OPERATIONS.md`; `docs/ARCHITECTURE.md`; `KRUNCH_SYSTEM_SPEC.md`; `IMPLEMENTATION_PROGRESS.md`.

- [ ] Use independent cashier and kitchen browser contexts against local Supabase. Seed only through existing guarded local fixture machinery. Subscribe kitchen, post a real sale from cashier, assert complete order appears within 3 seconds without reload and without a duplicate card/stock deduction.
- [ ] Disconnect kitchen, post another order, reconnect and assert catch-up. Repeat after hiding/resuming the page; test startup subscription race, resubscription and repeated checkout replay. Confirm refund badge refresh on reconciliation without removing the order.
- [ ] Assert a kitchen account cannot read payment/cost APIs, another store's projection or its ticket stream. Revoke membership while connected and verify subsequent reads/events stop exposing new data and the board clears after authorization failure. Exercise actual realtime delivery, not only a mocked callback.
- [ ] Test kitchen board at 768x1024 and 1024x768, with long content and no horizontal overflow. Run available WebKit coverage if installed; separately record physical iPad Safari lock/resume testing as pending until actually performed. Audio permissions and printing are outside acceptance.
- [ ] Run all release gates: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run test:db`, `npm run test:db:replay`, all four existing API scripts, `npm run test:e2e`, and `npm run build`. Fix regressions; inspect grants, RLS and advisors before delivery.
- [ ] Update system spec with approved kitchen role/read-only board requirements, operations guide with publication/realtime diagnostics and account setup, architecture with channel/query ownership, and progress checklist with actual test evidence.
- [ ] Prepare hosted migration dry run and production configuration instructions for the exact selected project. Production apply is a separately reviewed action; do not run fixtures/E2E against hosted production. Verify hosted realtime with an authorized real workflow, without inventing a sale. Record hosted and physical-device checks honestly if unavailable.

## Definition of done

- A kitchen-only account sees complete, committed same-store orders automatically; failed checkouts never appear.
- Reconnect/startup/focus recovery restores missed orders without duplicate cards or financial effects.
- Kitchen cannot access financial records, post sales or change team access; cashier permissions remain unchanged.
- Tablet layout and connection warnings work; all local release gates pass.
- Internet remains required. No offline, payment-lifecycle, preparation-workflow or physical-device verification claim is implied.

## Sources checked

- Supabase Postgres Changes: https://supabase.com/docs/guides/realtime/postgres-changes (publication configuration, RLS-authorized delivery and INSERT subscriptions).
- Existing checkout schema/permissions: `supabase/migrations/20261219173617_orders_and_checkout.sql`; latest checkout body in `20261220124500_receipt_profile_snapshots_and_category_order.sql`.
- Existing access/team/query contracts: `src/features/auth/`, `src/features/settings/`, `src/features/orders/`, `src/lib/sale-cache.ts`, and `src/app/App.tsx`.

Plan self-review: all proposed scope items map to the four tasks; the five failure classes have explicit checks. No new production code, migration or dependency is created by this planning step.

## Execution checkpoint (2026-12-21)

- [x] Task 1: restricted kitchen role, shared owner staff command, protected commerce APIs, route/auth/team integration and authorization tests.
- [x] Task 2: transactional tickets, safe projection, RLS/publication, generated types and checkout rollback/replay assertions. Role/ticket SQL combined into one migration to make security activation atomic.
- [x] Task 3: read-only tablet board, identity-scoped cache, Realtime cleanup, reconnect/focus/visible reconciliation, date/page/error states and regression tests.
- [x] Task 4 local acceptance: all 19 browser tests; 71 unit tests; 396 SQL assertions; all four API suites; 37-migration replay/restore; lint/typecheck/format/build and SQL security gates passed. Independent review fixes are covered by failing-then-passing tests. Tablet screenshot inspected.
- [x] Hosted dry run: only the new kitchen migration is pending; no production write performed.
- [ ] Hosted migration apply, frontend deployment, real kitchen account provisioning and legitimate hosted-order verification.
- [ ] Physical iPad Safari lock/resume verification. WebKit is not installed locally; Chromium viewport checks are not device certification.

Rulings: use one atomic role/ticket migration and retain existing cashier API through a shared staff helper; fix asynchronous teardown with unique channel topics; preserve previously verified access on transient refresh failure while clearing on confirmed revocation. No new dependency or payment/stock rule was introduced.
