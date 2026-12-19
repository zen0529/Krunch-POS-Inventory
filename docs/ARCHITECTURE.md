# Architecture

Authority: root AGENTS.md and KRUNCH_SYSTEM_SPEC.md. Only M0 is implemented; inventory, catalog, sales, register and financial reporting remain subsequent milestones.

## Foundation

React/Vite strict TypeScript uses `@/` for source imports, domain features, React Router, shadcn/ui Button/Input primitives and Tailwind CSS tokens. Lucide icons, Sonner and locally served Inter follow the references. Recharts and TanStack Table are pinned for subsequent modules; no placeholder charts or tables pretend to contain live business data.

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

Authoritative financial/stock commands must validate identity, store/entity relationships, state and idempotency; serialize locks in stable order; compute exact PostgreSQL quantities/values; and atomically post immutable ledgers, snapshots and audit. Cached browser values never authorize checkout or stock changes. Supplier payments, inventory receipts, COGS, waste and operating/capital expense remain separate categories. No such transactions are implemented yet.
