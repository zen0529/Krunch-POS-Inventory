# Operations

M0 is a local auth/access foundation. No business transactions, deployment, production email delivery or backup setup is claimed.

## Local stack

Use Node 22.17.1, npm/lockfile, Supabase CLI 2.90.0 and Docker Linux containers. `supabase start` applies migrations. Krunch ports are API 55321, Postgres 55322, Studio 55323, email 55324; frontend is `http://127.0.0.1:5173`.

`npm run local:setup` creates reusable disposable fixtures only. It validates the exact local API/DB ports, checks the existing store marker before Auth writes and refuses unrelated `.env.local` configuration. It uses the local service-role key only in process memory. `npm run local:stop` validates the stack before stopping this project's containers while retaining data. pgTAP fixtures roll back. Browser fixtures remain available for inspection; setup restores their password/access rather than deleting audit history.

Never run fixtures, resets or arbitrary SQL on production. To replay migrations, explicitly approve discarding this local test stack's data, then use `supabase db reset --local`, `npm run test:db`, `npm run local:setup`. Do not reset an unrelated local project.

## First business owner

Skip test fixture setup for a real store.

1. Create and confirm the intended email/password Auth account using the selected project's Supabase Auth administration. Public signup is disabled.
2. Configure the public URL/key in ignored `.env.local`; never put secret/service-role keys in VITE variables.
3. Review `supabase/admin/bootstrap-owner.sql` and explicitly identify the intended database. It creates the first store, profile, owner membership and audit, and refuses any existing store.
4. Use an authenticated postgres administrator connection configured privately, with no password in command history:

   ```sh
   psql -v owner_user_id=EXISTING_AUTH_UUID -v "owner_display_name=Owner name" -f supabase/admin/bootstrap-owner.sql
   ```

   If psql is unavailable on Windows, use `docker exec -i supabase_db_Krunch-POS-Inventory psql -U postgres -d postgres` with the same psql variables and the reviewed SQL on stdin, for the local stack only.

5. Sign in and confirm the store/workspace. Do not delete existing records to rerun bootstrap. Initial bootstrap and repeat rejection were exercised by the local fixture setup.

## Cashiers and deactivation

Provision/invite and confirm an account in Supabase Auth administration. As store owner, open **Team access**, enter the existing Auth UUID, display name and reason, then save active cashier access. For existing cashiers, Deactivate/Reactivate fills the form for review; enter a reason and save. The backend validates ownership/current membership, protects owner records, and records an audit. Retrying an identical state has no duplicate effect.

The cashier uses Forgot password for credential recovery. Disabling store access takes effect on backend requests immediately despite existing JWTs. Open tabs clear their access/cache on the next successful 10-second refresh or focus/reconnect. Auth administration may additionally revoke sessions when an account itself is disabled. No costs or financial projections exist in M0; each later module must add its own cashier-safe grants/projections and tests.

## Auth configuration

Top-level `auth.enable_signup = false` blocks public signup. `[auth.email].enable_signup = true` enables the email provider for existing-user sign-in in CLI 2.90.0. Keep both settings as configured; disabling the latter prevents email login. Minimum password length is 12 for new passwords. Local site URL is `http://127.0.0.1:5173`, reset callback exactly `/auth/reset-password` on that origin. Local recovery mail is available in the email viewer at port 55324.

Hosted projects require their own actual HTTPS site/callback URLs, production email delivery and password policy. Local settings and email tests do not configure or verify hosted email.

## Deployment and backups (pending)

Obtain an explicitly authorized staging/production Supabase project and Vercel target. Finish M1–M5, review migrations/RLS, configure HTTPS/Auth redirects/email, and enter measured business prices, units, yields, recipes and opening valuations. Do not seed artificial fixtures into production. Verify SPA route reloads and authorized staging sale/refund/register/report workflows before operational use.

Record actual backup retention/PITR for the selected Supabase plan. Define operator, protected export/storage coverage, retention and incident steps; perform a restore rehearsal in an authorized non-production database. No backup or restore is currently configured or verified.

## Troubleshooting

- npm user cache or Docker socket access may require environment permission; use the normal approval mechanism.
- Port conflict: retain Krunch's 5532x config instead of stopping another project.
- Missing Linux engine: start Docker Desktop; do not reset databases as a workaround.
- Fixture setup refuses an initialized store: use another disposable stack. Never rename real data to bypass the guard.
- Playwright uses the SDK's CommonJS entry in tests to avoid the Node 22.17 ESM loader's circular WebAuthn-module error; the browser uses the regular SDK module.
- No `.git` exists: files are saved, but no commit/hosted CI run is claimed.
