import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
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
  'Refusing non-local checkout integration target.',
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
  assert.ifError(
    (
      await client.auth.signInWithPassword({
        email: fixture.users[role].email,
        password: fixture.password,
      })
    ).error,
  );
}
const storeId = fixture.storeId;
const store = await owner
  .from('stores')
  .select('name')
  .eq('id', storeId)
  .single();
assert.ifError(store.error);
assert.equal(
  store.data?.name,
  'Krunch M0 Test',
  'Refusing financial tests in a business store.',
);
const shifts: string[] = [];
for (const client of [owner, cashier]) {
  const own = await client.auth.getUser();
  assert.ifError(own.error);
  const current = await client
    .from('register_summary')
    .select('*')
    .eq('store_id', storeId)
    .eq('cashier_id', own.data.user!.id)
    .eq('status', 'open')
    .maybeSingle();
  assert.ifError(current.error);
  if (current.data)
    assert.ifError(
      (
        await client.rpc('close_shift', {
          p_store_id: storeId,
          p_key: crypto.randomUUID(),
          p_shift_id: current.data.id!,
          p_counted: ((current.data.current_expected_minor ?? 0) / 100).toFixed(
            2,
          ),
          p_note: 'Close prior disposable test drawer',
        })
      ).error,
    );
  const opened = await client.rpc('open_shift', {
    p_store_id: storeId,
    p_key: crypto.randomUUID(),
    p_opening: '0',
  });
  assert.ifError(opened.error);
  shifts.push(z.object({ id: z.uuid() }).parse(opened.data).id);
}
const itemId = crypto.randomUUID();
const categoryId = crypto.randomUUID();
const productId = crypto.randomUUID();
const variantId = crypto.randomUUID();
const recipeId = crypto.randomUUID();
assert.ifError(
  (
    await owner.rpc('save_inventory_item', {
      p_store_id: storeId,
      p_item_id: itemId,
      p_input: {
        name: 'M3 final packaged serving',
        sku: `M3-${itemId}`,
        type: 'raw',
        baseUnit: 'pcs',
        reorderPoint: '0',
        active: true,
        conversions: [],
      },
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('post_stock', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_input: {
        itemId,
        kind: 'opening',
        quantity: '1',
        value: '5',
        reason: 'Last-serving concurrency fixture',
      },
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('save_category', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_id: categoryId,
      p_version: 0,
      p_input: { name: `M3 ${categoryId}`, active: true },
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('save_product', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_id: productId,
      p_version: 0,
      p_input: {
        categoryId,
        name: 'M3 concurrency product',
        description: '',
        imagePath: '',
        active: true,
      },
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('save_variant', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_id: variantId,
      p_version: 0,
      p_input: {
        productId,
        name: 'Serving',
        sku: `SALE-${variantId}`,
        flavor: '',
        portionSize: '1 piece',
        price: '10',
        active: true,
      },
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('save_recipe', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_id: recipeId,
      p_revision: 0,
      p_input: {
        name: 'M3 sale recipe',
        kind: 'sale',
        targetId: variantId,
        yield: '1',
        lines: [{ itemId, quantity: '1', unit: 'pcs' }],
      },
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('activate_recipe', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_id: recipeId,
      p_revision: 1,
    })
  ).error,
);
const catalog = await cashier
  .rpc('pos_catalog', { p_store_id: storeId })
  .eq('variant_id', variantId)
  .single();
assert.ifError(catalog.error);
assert.equal(catalog.data?.availability, 1);
assert.equal(
  Object.keys(catalog.data!).some((key) => /cost|ingredient|value/.test(key)),
  false,
  'Cashier catalog exposes no costing fields.',
);
const checkout = (shiftId: string) => ({
  shiftId,
  orderType: 'pickup',
  notes: 'M3 concurrent checkout',
  discount: '0',
  payment: { method: 'Cash', tendered: '10', reference: '', received: true },
  lines: [{ variantId, quantity: 1, priceMinor: 1000, recipeId }],
});
const clients = [owner, cashier];
const keys = [crypto.randomUUID(), crypto.randomUUID()];
const attempts = await Promise.all(
  clients.map((client, index) =>
    client.rpc('post_checkout', {
      p_store_id: storeId,
      p_key: keys[index],
      p_input: checkout(shifts[index]),
    }),
  ),
);
assert.equal(
  attempts.filter((result) => !result.error).length,
  1,
  'Exactly one cashier can sell the final serving.',
);
assert.equal(
  attempts.find((result) => result.error)?.error?.message,
  'INSUFFICIENT_STOCK',
);
const winner = attempts.findIndex((result) => !result.error);
const winnerOrder = z.object({ id: z.uuid() }).parse(attempts[winner].data).id;
assert.deepEqual(
  (
    await clients[winner].rpc('post_checkout', {
      p_store_id: storeId,
      p_key: keys[winner],
      p_input: checkout(shifts[winner]),
    })
  ).data,
  attempts[winner].data,
);
const orderRead = await owner
  .from('orders')
  .select('*,order_items(*),payments(*)')
  .eq('store_id', storeId)
  .eq('id', winnerOrder)
  .single();
assert.ifError(orderRead.error);
assert.equal(orderRead.data?.order_items.length, 1);
assert.equal(orderRead.data?.payments?.change_minor, 0);
assert.ifError(
  (
    await owner.rpc('post_stock', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_input: {
        itemId,
        kind: 'adjustment_in',
        quantity: '2',
        value: '10',
        reason: 'Identical checkout fixture',
      },
    })
  ).error,
);
const replayKey = crypto.randomUUID();
const duplicate = await Promise.all(
  [1, 2].map(() =>
    owner.rpc('post_checkout', {
      p_store_id: storeId,
      p_key: replayKey,
      p_input: checkout(shifts[0]),
    }),
  ),
);
duplicate.forEach((result) => assert.ifError(result.error));
assert.deepEqual(
  duplicate[0].data,
  duplicate[1].data,
  'Concurrent identical checkout returns one order.',
);
const beforeClose = await owner
  .from('register_summary')
  .select('current_expected_minor')
  .eq('store_id', storeId)
  .eq('id', shifts[0])
  .single();
assert.ifError(beforeClose.error);
const expectedBefore = beforeClose.data!.current_expected_minor!;
const [sale, close] = await Promise.all([
  owner.rpc('post_checkout', {
    p_store_id: storeId,
    p_key: crypto.randomUUID(),
    p_input: checkout(shifts[0]),
  }),
  owner.rpc('close_shift', {
    p_store_id: storeId,
    p_key: crypto.randomUUID(),
    p_shift_id: shifts[0],
    p_counted: (expectedBefore / 100).toFixed(2),
    p_note: 'Concurrent closing fixture count',
  }),
]);
assert.ifError(close.error);
assert.ok(!sale.error || sale.error.message === 'SHIFT_CLOSED');
const final = await owner
  .from('register_shifts')
  .select('*')
  .eq('store_id', storeId)
  .eq('id', shifts[0])
  .single();
assert.ifError(final.error);
assert.equal(final.data?.status, 'closed');
assert.equal(
  final.data?.expected_minor,
  expectedBefore + (sale.error ? 0 : 1000),
);
assert.equal(final.data?.difference_minor, sale.error ? 0 : -1000);
const stock = await owner
  .from('inventory_balances')
  .select('qty,inventory_value')
  .eq('store_id', storeId)
  .eq('item_id', itemId)
  .single();
assert.ifError(stock.error);
assert.deepEqual(
  stock.data,
  sale.error ? { qty: 1, inventory_value: 5 } : { qty: 0, inventory_value: 0 },
);
const hiddenCosts = await cashier
  .from('order_costs')
  .select('*')
  .eq('store_id', storeId);
assert.ifError(hiddenCosts.error);
assert.equal(hiddenCosts.data?.length, 0);
const otherDrawer = await cashier
  .from('register_summary')
  .select('current_expected_minor')
  .eq('store_id', storeId)
  .eq('id', shifts[1])
  .single();
assert.ifError(otherDrawer.error);
assert.ifError(
  (
    await cashier.rpc('close_shift', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_shift_id: shifts[1],
      p_counted: (otherDrawer.data!.current_expected_minor! / 100).toFixed(2),
      p_note: '',
    })
  ).error,
);
const financialRead = await owner
  .from('order_financials')
  .select(
    '*,payments!inner(method),store_memberships!orders_store_id_actor_fkey(profiles(display_name))',
  )
  .eq('store_id', storeId)
  .eq('id', winnerOrder)
  .single();
assert.ifError(financialRead.error);
assert.equal(financialRead.data?.financial_status, 'paid');
const refundDrawer = await owner.rpc('open_shift', {
  p_store_id: storeId,
  p_key: crypto.randomUUID(),
  p_opening: '100',
});
assert.ifError(refundDrawer.error);
const refundShiftId = z.object({ id: z.uuid() }).parse(refundDrawer.data).id;
const refundAttempts = await Promise.all(
  [1, 2].map(() =>
    owner.rpc('post_order_refund', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_order_id: winnerOrder,
      p_amount: '10',
      p_reason: 'Actual concurrent full refund fixture',
      p_confirmed: true,
      p_shift_id: refundShiftId,
    }),
  ),
);
assert.equal(
  refundAttempts.filter((result) => !result.error).length,
  1,
  'Concurrent refunds cannot exceed original paid total.',
);
assert.equal(
  refundAttempts.find((result) => result.error)?.error?.message,
  'EXCESS_REFUND',
);
const issued = await owner
  .from('order_items')
  .select('id')
  .eq('store_id', storeId)
  .eq('order_id', winnerOrder)
  .single();
assert.ifError(issued.error);
const returnAttempts = await Promise.all(
  [1, 2].map(() =>
    owner.rpc('post_order_stock_return', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_order_item_id: issued.data!.id,
      p_item_id: itemId,
      p_quantity: '1',
      p_reason: 'Actual concurrent safe unopened fixture',
      p_safe_unopened: true,
    }),
  ),
);
assert.equal(
  returnAttempts.filter((result) => !result.error).length,
  1,
  'Concurrent returns cannot exceed original issued quantity.',
);
assert.equal(
  returnAttempts.find((result) => result.error)?.error?.message,
  'EXCESS_RETURN',
);
const returned = await owner
  .from('order_return_availability')
  .select('qty,returned_qty,returned_value,available_qty')
  .eq('store_id', storeId)
  .eq('order_id', winnerOrder)
  .single();
assert.ifError(returned.error);
assert.deepEqual(returned.data, {
  qty: 1,
  returned_qty: 1,
  returned_value: 5,
  available_qty: 0,
});
const hiddenReturns = await cashier
  .from('order_return_availability')
  .select('*')
  .eq('store_id', storeId);
assert.ifError(hiddenReturns.error);
assert.equal(
  hiddenReturns.data?.length,
  0,
  'Cashier cannot inspect original/returned costs.',
);
assert.ifError(
  (
    await owner.rpc('close_shift', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_shift_id: refundShiftId,
      p_counted: '90',
      p_note: '',
    })
  ).error,
);
await owner.auth.signOut();
await cashier.auth.signOut();
console.log(
  'M3 API checks passed: final-serving exclusion, identical replay, checkout/close serialization, concurrent refund/return caps, exact ledger and safe cashier projections.',
);
