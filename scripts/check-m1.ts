import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/types/database.ts';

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
  'Refusing non-local API test target.',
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
] as const) {
  const login = await client.auth.signInWithPassword({
    email: fixture.users[role].email,
    password: fixture.password,
  });
  assert.ifError(login.error);
}
const store = await owner
  .from('stores')
  .select('name')
  .eq('id', fixture.storeId)
  .single();
assert.ifError(store.error);
assert.equal(
  store.data?.name,
  'Krunch M0 Test',
  'Refusing tests in an actual business store.',
);
const storeId = fixture.storeId;
const itemId = crypto.randomUUID();
const supplierId = crypto.randomUUID();
const item = {
  name: 'M1 integration chicken',
  sku: `TEST-${itemId}`,
  type: 'raw',
  baseUnit: 'g',
  reorderPoint: '2000',
  active: true,
  conversions: [{ label: 'kg', factor: '1000' }],
};
assert.ifError(
  (
    await owner.rpc('save_inventory_item', {
      p_store_id: storeId,
      p_item_id: itemId,
      p_input: item,
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('save_supplier', {
      p_store_id: storeId,
      p_supplier_id: supplierId,
      p_input: {
        name: 'M1 integration supplier',
        contact: '',
        email: '',
        phone: '',
        address: '',
        notes: '',
        active: true,
      },
    })
  ).error,
);
const ids: string[] = [];
for (const [cost, paid] of [
  ['200', '100'],
  ['240', '240'],
]) {
  const id = crypto.randomUUID();
  ids.push(id);
  assert.ifError(
    (
      await owner.rpc('save_purchase', {
        p_store_id: storeId,
        p_purchase_id: id,
        p_version: 0,
        p_input: {
          supplierId,
          reference: 'M1 integration',
          receiptDate: '2026-12-19',
          notes: 'Disposable local fixture',
          lines: [{ itemId, quantity: '1', unit: 'kg', cost }],
        },
      })
    ).error,
  );
  const request = {
    p_store_id: storeId,
    p_key: crypto.randomUUID(),
    p_purchase_id: id,
    p_version: 1,
    p_payment: paid,
    p_method: 'Cash',
  };
  const responses = await Promise.all([
    owner.rpc('post_purchase', request),
    owner.rpc('post_purchase', request),
  ]);
  responses.forEach((response) => assert.ifError(response.error));
  assert.deepEqual(responses[0].data, responses[1].data);
}
const balance = await owner
  .from('inventory_balances')
  .select('qty,inventory_value,last_known_unit_cost')
  .eq('store_id', storeId)
  .eq('item_id', itemId)
  .single();
assert.ifError(balance.error);
assert.deepEqual(balance.data, {
  qty: 2000,
  inventory_value: 440,
  last_known_unit_cost: 0.22,
});
const list = await owner
  .rpc(
    'inventory_list',
    { p_store_id: storeId, p_status: 'low' },
    { count: 'exact' },
  )
  .select('*,inventory_balances!inner(*)')
  .eq('id', itemId);
assert.ifError(list.error);
assert.equal(list.data?.length, 1);
assert.ifError(
  (
    await owner.rpc('record_supplier_payment', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_purchase_id: ids[0],
      p_input: {
        amount: '100',
        kind: 'payment',
        method: 'GCash',
        reference: '',
        reason: 'Balance actually paid',
      },
    })
  ).error,
);
const returned = await owner.rpc('return_purchase', {
  p_store_id: storeId,
  p_key: crypto.randomUUID(),
  p_purchase_id: ids[0],
  p_item_id: itemId,
  p_quantity: '500',
  p_reason: 'Unused stock returned',
});
assert.ifError(returned.error);
assert.deepEqual(
  Object.fromEntries(
    Object.entries(returned.data as Record<string, unknown>).filter(
      ([key]) => key !== 'id',
    ),
  ),
  { creditMinor: 10000, stockValue: 110, valuationVariance: -10 },
);
const detail = await owner
  .from('purchase_balances')
  .select(
    '*,suppliers(name),purchase_items(*,inventory_items(name,base_unit),purchase_returns(*)),supplier_payments(*)',
  )
  .eq('store_id', storeId)
  .eq('id', ids[0])
  .single();
assert.ifError(detail.error);
assert.equal(detail.data?.outstanding_minor, 0);
assert.equal(detail.data?.supplier_credit_minor, 10000);
assert.equal(detail.data?.purchase_items[0].purchase_returns.length, 1);
const counted = await owner
  .from('purchase_balances')
  .select('purchase_items(purchase_returns(count)),supplier_payments(count)')
  .eq('store_id', storeId)
  .eq('id', ids[0])
  .single();
assert.ifError(counted.error);
assert.equal(counted.data?.supplier_payments[0]?.count, 2);
assert.equal(counted.data?.purchase_items[0].purchase_returns[0]?.count, 1);
const searched = await owner
  .rpc('purchase_list', {
    p_store_id: storeId,
    p_search: 'M1 integration supplier',
  })
  .select('*,suppliers(name)')
  .eq('supplier_id', supplierId);
assert.ifError(searched.error);
assert.equal(searched.data?.length, 2);
assert.ifError(
  (
    await owner.rpc('record_supplier_payment', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_purchase_id: ids[0],
      p_input: {
        amount: '100',
        kind: 'refund',
        method: 'Cash',
        reference: '',
        reason: 'Actual supplier refund received',
      },
    })
  ).error,
);
const countId = crypto.randomUUID();
assert.ifError(
  (
    await owner.rpc('start_stock_count', {
      p_store_id: storeId,
      p_count_id: countId,
      p_item_ids: [itemId],
      p_reason: 'Concurrency snapshot',
    })
  ).error,
);
const issues = await Promise.all(
  [1, 2].map(() =>
    owner.rpc('post_stock', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_input: {
        itemId,
        kind: 'wastage',
        quantity: '1500',
        reason: 'Concurrent last stock test',
      },
    }),
  ),
);
assert.equal(issues.filter((result) => !result.error).length, 1);
assert.equal(
  issues.find((result) => result.error)?.error?.message,
  'INSUFFICIENT_STOCK',
);
const stale = await owner.rpc('post_stock_count', {
  p_store_id: storeId,
  p_key: crypto.randomUUID(),
  p_count_id: countId,
  p_lines: [{ itemId, quantity: '0', value: '0' }],
});
assert.equal(stale.error?.message, 'STALE_COUNT');
const movements = await owner
  .from('inventory_movements')
  .select('signed_qty,signed_value')
  .eq('store_id', storeId)
  .eq('item_id', itemId);
assert.ifError(movements.error);
assert.equal(movements.data?.length, 4);
assert.equal(
  movements.data?.reduce((sum, row) => sum + row.signed_qty, 0),
  0,
);
assert.equal(
  movements.data?.reduce((sum, row) => sum + row.signed_value, 0),
  0,
);
const exported = await owner.rpc('export_inventory_movements', {
  p_store_id: storeId,
  p_item_id: itemId,
  p_kind: 'wastage',
});
assert.ifError(exported.error);
assert.ok(Array.isArray(exported.data));
assert.equal(exported.data.length, 1);
assert.equal(
  (exported.data[0] as Record<string, unknown>).signed_value,
  '-330.00000000',
);
assert.equal(
  (
    await cashier.rpc('post_stock', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_input: {},
    })
  ).error?.message,
  'OWNER_REQUIRED',
);
const cashierRead = await cashier
  .from('purchase_balances')
  .select('*')
  .eq('store_id', storeId);
assert.ifError(cashierRead.error);
assert.equal(cashierRead.data?.length, 0);
assert.equal(
  (await cashier.from('inventory_balances').select('*').eq('store_id', storeId))
    .data?.length,
  0,
);
await Promise.all([owner.auth.signOut(), cashier.auth.signOut()]);
console.log(
  'M1 local API checks passed: real receipts/WAC, replay, partial/later payments, return variance, supplier refund, nested projections, concurrent issues, stale count and cashier isolation.',
);
