# Operations

## Kitchen tablet

Create and confirm a separate kitchen user in Supabase Auth. As owner, open Settings > Team access, select Kitchen as Staff role, enter that user's UUID and an audit reason, and save staff access. Sign into that account on the kitchen tablet; navigation is restricted to `/kitchen`. Never share the owner's credentials with kitchen staff.

The read-only board shows committed orders for the selected Asia/Manila business date, newest first, 20 per page. It contains preparation details and refund badges, not financial amounts. There are no preparation-state controls in this release. A refund badge instructs staff to check with the cashier; it does not automatically cancel food preparation.

`Live` means the Realtime channel is subscribed. `Updates interrupted` means displayed records may be stale. Keep the app visible and online; after tablet wake/unlock the board refetches, as it does after reconnecting and every 30 seconds while visible/online. Manual Refresh is available. New orders do not move a user away from a selected historical date/page. Use View today when the Manila date changes. Internet is required; no offline sale or local-server functionality is supplied.

Migration `20261221035408_kitchen_access_and_realtime_orders` adds a restricted role, safe kitchen projection, transactional tickets and publication membership. Apply first to local/staging and run the recorded release gates. For production, inspect the exact linked project and `supabase db push --linked --dry-run` before an authorized apply. The prior hosted-helper migration is already applied to krunchDB; do not rewrite its history. Never run local fixtures, E2E or resets on hosted production.

If the board is not updating, confirm the kitchen account's active membership, working HTTPS/WebSocket access and Realtime service, and check `pg_publication_tables` for `supabase_realtime/public/kitchen_tickets`. Keep RLS enabled; do not grant kitchen access to orders/payments or disable RLS to troubleshoot. Check browser subscription errors and Supabase Realtime logs. Notifications are hints; refresh the safe projection to recover missed events. The kitchen ticket trigger must remain in the checkout transaction.

All business modules use local Supabase persistence. Final release verification is tracked in IMPLEMENTATION_PROGRESS.md. No production deployment, SMTP delivery, physical printer or production backup configuration is claimed.

## Local stack

Use Node 22.17.1, npm/lockfile, Supabase CLI 2.90.0 and Docker Linux containers. `supabase start` applies migrations. Krunch ports are API 55321, Postgres 55322, Studio 55323, email 55324; frontend is `http://127.0.0.1:5173`.

`npm run local:setup` creates reusable disposable fixtures only. It validates the exact local API/DB ports, checks the existing store marker before Auth writes and refuses unrelated `.env.local` configuration. It uses the local service-role key only in process memory. `npm run local:stop` validates the stack before stopping this project's containers while retaining data. pgTAP fixtures roll back. Browser fixtures remain available for inspection; setup restores their password/access rather than deleting audit history.

Never run fixtures, resets or arbitrary SQL on production. Use `npm run test:db:replay` to replay migrations and test restore in separately named scratch databases without resetting the current store. The script validates the local target, creates synthetic data, tests cross-store concurrent UUID collisions and ledger reconciliation, and drops only its own scratch databases/files. It does not restore Storage object bytes. A destructive `supabase db reset --local` requires explicit authorization to discard the named disposable stack; it is unnecessary for routine tests.

## First business owner

Skip test fixture setup for a real store.

For inventory workflows, create inventory items with measured units/conversions and suppliers through the owner UI. Receive known opening stock or post a purchase; never edit balances directly. Drafts do not affect stock. Record supplier payments only for actual outflows and supplier refunds only when received. Waste is a derived inventory loss and must not be duplicated as an expense. Return variance is shown separately from original supplier credit.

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

The cashier uses Forgot password for credential recovery. Disabling store access takes effect on backend requests immediately despite existing JWTs. Open tabs clear their access/cache on the next successful 10-second refresh or focus/reconnect. Auth administration may additionally revoke sessions when an account itself is disabled. Cashiers have safe menu/availability projections and their own order/register history; ingredient costs, supplier finances, expenses, reports and settings remain owner-only.

## Auth configuration

Top-level `auth.enable_signup = false` blocks public signup. `[auth.email].enable_signup = true` enables the email provider for existing-user sign-in in CLI 2.90.0. Keep both settings as configured; disabling the latter prevents email login. Minimum password length is 12 for new passwords. Local site URL is `http://127.0.0.1:5173`, reset callback exactly `/auth/reset-password` on that origin. Local recovery mail is available in the email viewer at port 55324.

Hosted projects require their own actual HTTPS site/callback URLs, production email delivery and password policy. Local settings and email tests do not configure or verify hosted email.

## Release to an authorized project

1. Obtain the owner's named Supabase project and Vercel target. Choose the region and backup plan with the owner. Never link an arbitrary connected project.
2. Run `npm ci`, lint, typecheck, unit, database, isolated replay, API integration, Playwright, format and production-build commands from README. Review migrations, grants/RLS and dependency audit. Keep a release record with the tested migration head.
3. Apply reviewed migrations to staging first with the Supabase CLI. Select/link the authorized project explicitly; review pending migrations before `supabase db push`. Do not use local fixtures, resets or seeded financial values there. Regenerate types and compare the schema.
4. Configure the actual HTTPS Auth site URL/reset redirects, production SMTP, confirmed owner account and disabled public signup. Bootstrap the first owner using the reviewed admin procedure above. Verify real recovery delivery before use.
5. Import the repository into the authorized Vercel project. `vercel.json` specifies Vite, `npm ci`, `npm run build`, `dist` and SPA routing. Set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as browser configuration, then build. Never expose service-role or database passwords. Confirm HTTPS and direct reloads of `/orders`, `/inventory` and `/auth/reset-password`.
6. Enter measured business settings, real suppliers/items/conversions/opening values, menu prices and recipe yields. Check owner/cashier isolation. Walk through a staging purchase, production, Cash/recorded-GCash sale, refund, receipt, expense, reports and drawer close. Production test transactions require explicit owner authorization and an agreed audit treatment.
7. Record the verified deployment URL and release/rollback operator. Hosted CI and deployment remain pending until those actual targets are supplied. Roll back frontend releases when appropriate; repair posted data with audited compensating commands. Do not reverse applied financial migrations or overwrite posted ledgers casually.

Vercel's [Vite deployment guidance](https://vercel.com/docs/frameworks/frontend/vite) describes SPA fallback requirements.

## Backup and incident recovery

Assign a named owner/operator, recovery time and acceptable data-loss interval before production use. Record the selected plan's actual retention/PITR settings and verify that backups are being created. Encrypt exports, restrict access, keep copies separately from the project and test restoration periodically. Keep secrets out of commands, logs and Git.

Supabase database backups do not include Storage object bytes. Include private expense receipts and any public product/store branding files in a separate protected Storage backup with their original object paths; receipts refer to immutable branding paths. Protect exported Auth data as sensitive. Follow the official [backup guidance](https://supabase.com/docs/guides/platform/backups) and [project restore procedure](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) for the selected plan, including managed Auth/Storage schemas, roles, grants and extensions. A default public-schema dump alone is insufficient.

For an incident, pause posting, preserve evidence and identify the latest confirmed request/ledger state before retrying uncertain commands. Restore into an explicitly authorized isolated target first; restore database and Storage objects, configure secrets/Auth callbacks, then verify login, owner/cashier RLS, attachment retrieval, ledger/balance reconciliation, financial reports and a staging workflow. Record timestamps, recovered migration head, gaps and acceptance before redirecting users. Do not point production clients at an unverified restore.

`npm run test:db:replay` has verified a local synthetic schema/data dump and restore with 35 application migrations, cross-store isolation, audit and ledger reconciliation. It is a development regression check, not evidence of a configured production backup or a Storage-file recovery rehearsal.

## Business settings and expense categories

Open Settings to maintain business name/contact/address, public raster logo, receipt header/footer and the initial Cash/GCash method. Saving uses the revision captured when editing began; reload the saved profile after a conflict before making another edit. Uploaded branding is public and retained for historical receipts. New orders snapshot the profile; later profile edits do not rewrite old receipts. Legacy orders with no captured profile retain an explicit legacy fallback.

Settings links to Team access, Expense categories, Inventory thresholds and Menu. Category default classification starts new expense entry until the owner explicitly chooses an override. Archive categories rather than deleting history; old expenses keep their captured name/classification. Category display order in Menu sorts the POS catalog consistently.

## Expenses and reports

Record only actual payments in Expenses, choose operating versus capital classification, actual payment date and method, and optionally attach a private JPEG/PNG/WebP/PDF receipt up to 5 MB. Cash can be linked to the actual drawer source; outside cash does not change its ledger. Do not duplicate purchases, inventory consumption or wastage as an expense. Correct an erroneous posted expense using a reasoned reversal and record any real restored drawer cash once.

Reports and Overview read real posted data with Asia/Manila inclusive date filters. Sales refunds and expense reversals are recognized on their posting dates; product refund allocation follows stable original item order and does not invent returned units. COGS, waste/count loss, operating expenses, capital spending, paid supplier flows and valuation variance stay separate. Inventory/current payable figures are labeled current rather than historical closing balances. Received cost by ingredient is distinct from actual supplier payments. CSV exports include every filtered row, exact decimal values, spreadsheet escaping and the Cash/GCash sales breakdown.

## Troubleshooting

- npm user cache or Docker socket access may require environment permission. When managed-session approval is unavailable, start the project from the owner's normal terminal; do not bypass the denied access.
- After a disposable reset, verify Auth health before fixture setup. If `/auth/v1/health` returns 502, restore the local stack before API/browser tests. The M1 stopped-stack issue was resolved by the owner's restart on 2026-12-20; health, fixture setup and real API/browser tests subsequently passed.

## Menu and measured production setup

Create actual categories, products and priced variants in Menu. Add optional product photos only when intended for public viewing; uploads accept JPEG/PNG/WebP up to 5 MB and 16 million pixels. Archive rather than delete catalog history. Close and reopen an editor after a revision conflict to review current data.

In Recipes, select a sellable variant or prepared inventory output, record measured standard yield and each input once, then save the draft to inspect normalized quantities and current costs. Unknown valuation is explicitly flagged. Activate only after reviewing actual portions, packaging and owner prices. Changes to active recipes require a new draft version; retirement removes a version from future use while preserving history. Retire all active references and bring inventory to zero before archiving an item.

In Production, choose the active recipe, enter planned output, use expected inputs as a starting point and replace them with actual measured consumption. Record actual usable output and notes, then confirm posting. A fully failed batch requires zero output and records the inputs as wastage. Do not also enter that loss as a manual expense. If the response is uncertain, use Retry same request; changing recipes is disabled until reconciliation. For corrections, record reasoned stock adjustments explicitly referencing the batch number; never overwrite the original batch.

Initial oil policy: allocate measured normal consumption through the recipe that actually uses each oil item, including per-sale allocation only where measured and reconciled by stock counts. If prepared stock already includes that oil cost, do not allocate it again in the sale recipe. Record replaced/discarded oil once as wastage. Inventory purchases and oil consumption are not additional manual operating expenses. Actual quantities and replenishment periods must be measured by the owner.

## Register, sales and corrections

Each operator opens their own drawer with actual counted cash and closes it with a final count. The owner can review all shifts and authorize actual pay-ins/pay-outs. Explain any closing difference; the closing snapshot cannot be edited. Recorded GCash sales appear separately and never increase expected cash.

At POS, review the active menu, add variants and quantities, then record the order type/notes and payment. Cash requires sufficient tender and records net sale cash, with change shown. For GCash, verify actual receipt in the external account before confirming the checkbox; this app does not verify or transfer GCash. Owner discretionary discounts are not statutory discount/tax compliance. A changed price or recipe requires reviewing the current menu and replacing the affected draft line. Clearing an unpaid draft changes no stock or sales.

Pending stock/count, purchase/payment/return/reversal, production, register, expense and checkout/refund/stock-return requests are saved in sessionStorage scoped to store and operator before posting. If the response is lost, keep the browser tab open or reload that tab and use its saved-request retry. Do not clear browser storage, close the tab or record another transaction to guess the outcome. Authorization failures preserve the original key; restore authorized access before retrying. Server request records, not browser storage, determine whether the operation committed. If saved data is unreadable or storage is unavailable, posting is blocked until the owner reconciles the request/history. Sensitive Query data and owner costs are not persisted.

Order history supports Manila date, number, payment and financial-state filters; owners can also filter by operator. The original receipt names, portions, prices, discount allocations and payment remain immutable. Print uses the browser dialog with a narrow operational-receipt layout; verify paper size/scaling and the actual printer before use. No physical printer or official tax invoice is verified.

Owners record actual full/partial refunds against the original method, with a reason and cumulative payment cap. Cash refunds select the actual currently open drawer used; GCash refunds record an external action and never make a transfer. Prepared food is not automatically restocked and its original COGS remains. Only actual safe unused unopened items qualify for a separate explicit stock return against an original consumption; quantities are capped and the original issue value is allocated cumulatively to preserve exact residuals. A stock return does not refund money. Never overwrite a posted transaction.

- Port conflict: retain Krunch's 5532x config instead of stopping another project.
- Missing Linux engine: start Docker Desktop; do not reset databases as a workaround.
- Fixture setup refuses an initialized store: use another disposable stack. Never rename real data to bypass the guard.
- Playwright uses the SDK's CommonJS entry in tests to avoid the Node 22.17 ESM loader's circular WebAuthn-module error; the browser uses the regular SDK module.
- Git/origin exist: implementation changes are recorded in feature-grouped local commits. Publish them when authorized and verify hosted CI before release; no push or hosted result is claimed.
