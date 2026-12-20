import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import type { Database, Json } from '../src/types/database.ts';
const fixture = JSON.parse(readFileSync('.local-test.json', 'utf8')) as {
  url: string;
  key: string;
  storeId: string;
  password: string;
  users: Record<'owner' | 'cashier', { email: string }>;
};
assert.equal(
  fixture.url,
  'http://127.0.0.1:55321',
  'Refusing non-local M4 target.',
);
const owner = createClient<Database>(fixture.url, fixture.key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const cashier = createClient<Database>(fixture.url, fixture.key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
for (const [client, role] of [
  [owner, 'owner'],
  [cashier, 'cashier'],
] as const)
  assert.ifError(
    (
      await client.auth.signInWithPassword({
        email: fixture.users[role].email,
        password: fixture.password,
      })
    ).error,
  );
const store = await owner
  .from('stores')
  .select('name')
  .eq('id', fixture.storeId)
  .single();
assert.ifError(store.error);
assert.equal(store.data?.name, 'Krunch M0 Test', 'Refusing a business store.');
const category = await owner
  .from('expense_categories')
  .select('id')
  .eq('store_id', fixture.storeId)
  .eq('name', 'Electricity')
  .single();
assert.ifError(category.error);
const id = crypto.randomUUID(),
  key = crypto.randomUUID();
const input = {
  categoryId: category.data!.id,
  classification: 'operating',
  description: `Concurrent actual test expense ${id}`,
  amount: '1.23',
  method: 'Cash',
  paidAt: 'now',
  notes: '',
  receiptPath: '',
  confirmed: true,
  shiftId: null,
} satisfies Json;
const post = () =>
  owner.rpc('post_expense', {
    p_store_id: fixture.storeId,
    p_key: key,
    p_expense_id: id,
    p_input: input,
  });
const posts = await Promise.all([post(), post(), post()]);
posts.forEach((result) => assert.ifError(result.error));
assert.deepEqual(posts[0].data, posts[1].data);
assert.deepEqual(posts[1].data, posts[2].data);
const expenses = await owner
  .from('expenses')
  .select('id')
  .eq('store_id', fixture.storeId)
  .eq('id', id);
assert.ifError(expenses.error);
assert.equal(expenses.data?.length, 1);
const reversals = await Promise.all(
  [1, 2].map(() =>
    owner.rpc('reverse_expense', {
      p_store_id: fixture.storeId,
      p_key: crypto.randomUUID(),
      p_expense_id: id,
      p_reason: 'Actual concurrency fixture correction',
      p_confirmed: true,
      p_shift_id: undefined,
    }),
  ),
);
assert.equal(
  reversals.filter((result) => !result.error).length,
  1,
  'Only one independent reversal can commit.',
);
assert.equal(
  (
    await owner
      .from('expense_reversals')
      .select('id')
      .eq('store_id', fixture.storeId)
      .eq('expense_id', id)
  ).data?.length,
  1,
);
const denied = await cashier.rpc('post_expense', {
  p_store_id: fixture.storeId,
  p_key: crypto.randomUUID(),
  p_expense_id: crypto.randomUUID(),
  p_input: input,
});
assert.equal(denied.error?.code, '42501');
const invalid = await owner.rpc('post_expense', {
  p_store_id: fixture.storeId,
  p_key: crypto.randomUUID(),
  p_expense_id: crypto.randomUUID(),
  p_input: { ...input, receiptPath: `${fixture.storeId}/${id}/missing.pdf` },
});
assert.ok(invalid.error, 'Missing receipt evidence must fail validation.');
const day = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());
assert.equal(
  (
    await cashier.rpc('report_data', {
      p_store_id: fixture.storeId,
      p_kind: 'profit',
      p_from: day,
      p_through: day,
    })
  ).error?.code,
  '42501',
);
for (const kind of [
  'sales',
  'products',
  'inventory',
  'purchasing',
  'expenses',
  'profit',
  'cashflow',
] as const) {
  const result = await owner.rpc('report_data', {
    p_store_id: fixture.storeId,
    p_kind: kind,
    p_from: day,
    p_through: day,
    p_export: true,
  });
  assert.ifError(result.error);
  assert.equal((result.data as { timezone: string }).timezone, 'Asia/Manila');
}
await owner.auth.signOut();
await cashier.auth.signOut();
console.log(
  'M4 API checks passed: concurrent expense replay, one reversal, receipt validation, all report kinds and cashier denial.',
);
