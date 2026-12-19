# AGENTS.md — Krunch POS & Inventory

## 1. Start here

- Read `KRUNCH_SYSTEM_SPEC.md` in full before implementation; it is the authority on product scope, workflows, accounting/inventory behavior, security and Definition of Done.
- Inspect `docs/ui-references/` (or the actual owner-supplied mockup location) before UI work. Use the images as visual inspiration; business data, prices and calculations must follow the spec, not the mockups.
- Maintain `IMPLEMENTATION_PROGRESS.md`. Work milestone by milestone; do not stop at scaffolding, static UI or mocked database operations.
- Preserve existing working changes and use the repository's package manager and lockfile.
- Keep changes DRY, KISS and SOLID pragmatically. Prefer readable, cohesive, testable code over clever abstractions. Avoid speculative features, duplicated business logic, premature optimization and empty boilerplate.
- Resolve reversible technical details independently. Ask the owner for genuine business decisions, new direct dependencies, irreversible actions or unavailable prerequisites.

## 2. Approved dependencies — mandatory

| Purpose | Library/tool |
|---|---|
| Framework, build and language | React, Vite, strict TypeScript |
| UI and styling | shadcn/ui, Tailwind CSS, CSS custom properties |
| Icons | Lucide React (`lucide-react`) |
| Charts | Recharts |
| Data tables | TanStack Table (`@tanstack/react-table`) |
| Server state and caching | TanStack Query (`@tanstack/react-query`) |
| Forms and validation | React Hook Form, Zod, compatible resolver integration |
| Toasts | Sonner |
| Routing | React Router |
| Font | Inter with system sans-serif fallback |
| Backend | Supabase Postgres, Auth, RLS, RPC, Storage when required, Supabase JS client |
| Tests | Vitest, React Testing Library, Playwright and database integration tests |
| Quality tooling | TypeScript, ESLint, Prettier, CI |

Use these libraries consistently. Choose mutually compatible stable versions and commit the lockfile. Required transitive dependencies and official shadcn/ui component dependencies are permitted; keep them minimal and document why any additional directly installed support package is needed. Obtain owner approval before adding any unrelated direct dependency or substituting an approved library.

Do not mix component frameworks (Material UI, Ant Design, Bootstrap, Chakra UI), icon packs (Font Awesome, Heroicons), chart libraries (Chart.js, ApexCharts), fetch wrappers (Axios), or competing global state/server-cache systems (Redux, SWR, custom caches). Use platform APIs and lightweight local helpers when sufficient. Do not introduce an alternative because of personal preference.

## 3. Architecture and feature boundaries

Use feature-first modules organized by business domain, not by user role. Owner and cashier can share the same Orders or POS feature; permission-specific views are implemented with explicit route, UI and backend authorization, not duplicate folders.

```text
src/
├── app/                 # route configuration, global providers, layouts
├── components/
│   ├── ui/              # shadcn/ui primitives
│   └── shared/          # genuinely reusable app components
├── features/
│   ├── auth/
│   ├── dashboard/
│   ├── pos/
│   ├── orders/
│   ├── inventory/
│   └── ...              # named domains listed in the spec
├── lib/                 # Supabase client, QueryClient, shared utilities
└── types/               # generated DB types and truly shared types
```

### Feature internal structure

Use these subfolders when they contain real functionality. Never create empty folders or pass-through abstractions purely to satisfy the structure.

```text
src/features/[feature-name]/
├── components/          # feature-specific components
├── hooks/               # React hooks for feature state and server queries/mutations
├── supabase/            # typed async Supabase queries and RPC/Edge Function calls
├── tanstack/            # query-key factory, query options, invalidation helpers
├── utils/               # pure local helpers, formatting, calculations
├── page/                # route-level page components
├── types.ts             # feature-specific types when needed
├── schemas.ts           # Zod input schemas when needed
└── index.ts             # public entry point; only intended public exports
```

Respect these dependency boundaries:

- Pages compose feature components and hooks; components render and handle user interactions.
- React hooks bridge the UI with TanStack Query and domain services. Data-connected components must not call Supabase directly. Do not make wrappers for trivial local state without a reuse or clarity benefit.
- `tanstack/` owns query-key factories, reusable query options, cache invalidation helpers and cache coordination. It may import async operations from `supabase/`, never React components.
- `supabase/` owns typed query/RPC calls using the shared client, input/result conversion and normalized service errors. No React hooks, UI, toast or cache logic here.
- `utils/` is pure and side-effect-free wherever practical; never make network calls or import UI. Authoritative money and inventory rules remain server-side.
- Use feature public APIs for cross-feature imports; no cross-feature deep imports if a deliberate public export exists. Move genuinely shared primitives/helpers to the shared layer instead of copying code. Avoid cyclic imports and sibling-feature coupling.
- Use `@/` alias for imports from `src/`; relative imports are appropriate for nearby siblings.
- Use TypeScript `.ts` and `.tsx`; no new `.js` or `.jsx` production source files. Prefer named exports for new modules and explicit barrel exports. Do not use indiscriminate export-star barrels or internal self-imports through a feature's own index.

## 4. Component co-location (parent-specific grouping)

If a child exists solely to serve one parent, keep it with that parent once the group becomes meaningful. As a guideline, when a component folder grows beyond approximately five peer files or has a clear parent/child group, organize that group into a named folder. Do not rigidly split a small coherent folder based solely on file count.

```text
components/
├── TopLevelComponent.tsx
├── ParentComponent/
│   ├── index.ts
│   ├── ParentComponent.tsx
│   ├── ChildHeader.tsx
│   ├── ChildFooter.tsx
│   ├── ChildEmptyState.tsx
│   └── parentHelpers.ts
└── AnotherParent/
    ├── index.ts
    ├── AnotherParent.tsx
    └── AnotherChild.tsx
```

Export the parent from its barrel; keep exclusive children private. For a new named-export component:

```ts
// components/ParentComponent/index.ts
export { ParentComponent } from './ParentComponent';
```

If an existing component uses a default export, retain that public contract:

```ts
// components/ParentComponent/index.ts
export { default } from './ParentComponent';
```

This preserves the folder-path import contract while avoiding unnecessary consumer changes. Inside a co-located component group, use `./ChildHeader`; for feature-level hooks or utils use a relative path or `@/` when clearer. Global shared UI imports remain `@/components/ui/...`.

Shared components should be shared because they are genuinely used across contexts, not merely because they might be reused later. Do not force arbitrary file-size limits or fragment simple components.

## 5. TanStack Query — server state AND caching

- Configure one QueryClient per authenticated application session; all routine API/data reads use TanStack Query hooks and mutations use TanStack Query's mutation lifecycle.
- Feature hooks use stable feature-level key factories. Include store ID, relevant access projection/user or role, resource ID and query filters in keys as appropriate.
- Use intentional freshness: initial target ~30–60s for catalog/settings and 0–10s for live stock/register data; tune according to observed needs. Use reasonable cache garbage-collection and request deduplication. Avoid unnecessary polling.
- Prefer targeted cache invalidation/refetch after confirmed writes. A sale invalidates orders, stock, POS availability, register, dashboard and reports; a purchase invalidates stock, ingredient costing, purchases, supplier balances and reports. Production, refunds, counts, expenses and setting changes must invalidate their affected data too.
- Centralize key definitions and cross-feature invalidation contracts. Do not scatter magic strings, duplicated fetches or duplicated cache update logic.
- UI must handle loading, error, empty, stale and refetching states consistently. Use pagination and optionally prefetch high-value navigation.
- Cached data is not the authoritative inventory, price or payment state. Checkout and stock mutations must be validated and committed by the backend atomically.
- Do not use optimistic updates that make an unconfirmed posted sale, stock deduction, refund or financial balance appear final. Reconcile uncertain responses via idempotency keys.
- On logout or identity/store/permission changes, cancel outstanding queries and clear access-sensitive cached data. Do not persist sensitive business or owner-only financial cache to localStorage.
- Use bounded retries for safe transient reads, not permanent failures. Financial write retries require identical idempotency keys and explicit ambiguity handling.
- Use local React state for transient UI, e.g. an unpaid cart or dialog visibility. Do not mirror Query data into a second global store or implement a custom caching system.

## 6. UI standards

- Use shadcn/ui primitives in `src/components/ui/` and compose them with Tailwind. Use CSS tokens from the palette in the spec; avoid hardcoded arbitrary theme values.
- Use Lucide React for every UI icon. No emoji as substitute UI icons, no mixed icon sets. Use Recharts for all charts and TanStack Table for data-table functionality.
- Use React Hook Form plus Zod for nontrivial forms and validation; use Sonner for transient toasts, plus inline field and operation errors.
- Prefer consistent shared buttons, form controls, dialogs, status badges, tables, layouts and responsive behavior. All UI controls must work and have accessible labels/focus states.
- Use Inter, Philippine peso formatting, Asia/Manila dates, touch-friendly POS targets, and the owner-provided mockups.
- No mocked transactions, decorative filler, dummy charts, fake successful payment states or hardcoded business totals in production.

## 7. Security, correctness and data boundaries

- RLS and backend authorization are mandatory. Never rely on hidden UI or feature folder structure for security. Avoid exposing owner-only costs to cashiers.
- Keep Supabase service-role keys and other secrets out of the client, source, logs, commits and screenshots.
- All authoritative inventory, checkout, purchase, refund, costing, stock-count, batch and financial mutations must use transactional, concurrency-safe server functions with idempotency and audit logging as required by the spec.
- Calculate financial values using exact fixed-point or integer-centavo arithmetic. Never make browser floating-point calculations authoritative.
- Do not overwrite posted history or manually adjust balance tables outside approved ledger transactions. No destructive production actions, migrations or test data without authorization.
- Use typed interfaces, generated Supabase types and meaningful error codes. Validate at server boundaries; client validation is for usability.

## 8. Engineering quality and completion

- Write unit, database integration and Playwright E2E tests for new behavior. Include unauthorized and concurrent scenarios, cash reconciliation, stock ledger checks, idempotency, and cache invalidation/isolation.
- Run lint, typecheck, unit tests, database tests, E2E and production build regularly; fix failures. Use an isolated local/staging DB, never reset production.
- Keep migrations reproducible, README commands accurate and progress checklist current. Document decisions and approved dependency exceptions.
- Before final delivery, review the package manifest/lockfile for unapproved alternatives, audit security boundaries, verify the UI against the references, and satisfy the Definition of Done in the spec.
- Report actual test results and unresolved external prerequisites honestly. Do not claim that a system has been deployed, payment processed or backup configured without verification.
