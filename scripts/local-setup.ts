import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  createClient,
  type User,
  type UserResponse,
} from '@supabase/supabase-js';
import { localBackend, localSql } from './local-backend.ts';

const status = localBackend();
if (existsSync('.env.local')) {
  assert.match(
    readFileSync('.env.local', 'utf8'),
    /^VITE_SUPABASE_URL=http:\/\/127\.0\.0\.1:55321\s*$/m,
    'Refusing to overwrite an unrelated .env.local.',
  );
}
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: stores, error } = await admin.from('stores').select('id,name');
assert.ifError(error);
assert.ok(
  stores &&
    (stores.length === 0 ||
      (stores.length === 1 && stores[0].name === 'Krunch M0 Test')),
  'Refusing fixtures in an initialized business store. Use a separate disposable local stack.',
);
const password = 'Krunch-local-test-only-123!';
const users: Record<string, { id: string; email: string }> = {};
const { data: existing, error: listError } = await admin.auth.admin.listUsers();
assert.ifError(listError);
for (const role of ['owner', 'cashier', 'kitchen', 'outsider']) {
  const email = `${role}-m0@example.invalid`;
  const found: User | undefined = existing.users.find(
    (user) => user.email === email,
  );
  const result: UserResponse = found
    ? await admin.auth.admin.updateUserById(found.id, {
        password,
        email_confirm: true,
      })
    : await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
  assert.ifError(result.error);
  assert.ok(result.data.user);
  users[role] = { id: result.data.user.id, email };
}
if (stores.length === 0) {
  const bootstrap = readFileSync('supabase/admin/bootstrap-owner.sql', 'utf8');
  localSql(bootstrap, [
    '-v',
    `owner_user_id=${users.owner.id}`,
    '-v',
    'owner_display_name=M0 Test Owner',
  ]);
  assert.throws(
    () =>
      localSql(bootstrap, [
        '-v',
        `owner_user_id=${users.owner.id}`,
        '-v',
        'owner_display_name=M0 Test Owner',
      ]),
    /STORE_ALREADY_INITIALIZED/,
  );
  localSql("update public.stores set name = 'Krunch M0 Test';");
}
const { data: store, error: storeError } = await admin
  .from('stores')
  .select('id')
  .single();
assert.ifError(storeError);
assert.ok(store);
const owner = createClient(status.API_URL, status.ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const login = await owner.auth.signInWithPassword({
  email: users.owner.email,
  password,
});
assert.ifError(login.error);
const access = await owner.rpc('configure_cashier', {
  p_store_id: store.id,
  p_user_id: users.cashier.id,
  p_display_name: 'M0 Test Cashier',
  p_active: true,
  p_reason: 'Local M0 fixture setup',
});
assert.ifError(access.error);
const kitchenAccess = await owner.rpc('configure_kitchen', {
  p_store_id: store.id,
  p_user_id: users.kitchen.id,
  p_display_name: 'M0 Test Kitchen',
  p_active: true,
  p_reason: 'Local kitchen fixture setup',
});
assert.ifError(kitchenAccess.error);
await owner.auth.signOut();
writeFileSync(
  '.env.local',
  `VITE_SUPABASE_URL=${status.API_URL}\nVITE_SUPABASE_PUBLISHABLE_KEY=${status.ANON_KEY}\n`,
);
writeFileSync(
  '.local-test.json',
  JSON.stringify({
    url: status.API_URL,
    key: status.ANON_KEY,
    storeId: store.id,
    password,
    users,
  }),
);
console.log(
  'Local-only M0 fixture ready; public env written. No remote target accepted.',
);
