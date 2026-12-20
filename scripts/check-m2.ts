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
  'Refusing non-local M2 API tests.',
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
assert.equal(
  store.data?.name,
  'Krunch M0 Test',
  'Refusing tests in a business store.',
);
const storeId = fixture.storeId;
const raw = crypto.randomUUID();
const output = crypto.randomUUID();
const recipe = crypto.randomUUID();
for (const [id, type] of [
  [raw, 'raw'],
  [output, 'prepared'],
])
  assert.ifError(
    (
      await owner.rpc('save_inventory_item', {
        p_store_id: storeId,
        p_item_id: id,
        p_input: {
          name: `M2 ${type}`,
          sku: `M2-${id}`,
          type,
          baseUnit: 'g',
          reorderPoint: '0',
          active: true,
          conversions: [],
        },
      })
    ).error,
  );
const opening = {
  itemId: raw,
  kind: 'opening',
  quantity: '100',
  value: '10',
  reason: 'Concurrency fixture',
};
assert.ifError(
  (
    await owner.rpc('post_stock', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_input: opening,
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('save_recipe', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_id: recipe,
      p_revision: 0,
      p_input: {
        name: `M2 ${recipe}`,
        kind: 'production',
        targetId: output,
        yield: '100',
        lines: [{ itemId: raw, quantity: '100', unit: 'g' }],
      },
    })
  ).error,
);
assert.ifError(
  (
    await owner.rpc('activate_recipe', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_id: recipe,
      p_revision: 1,
    })
  ).error,
);
const batch = {
  recipeId: recipe,
  plannedQty: '100',
  actualYield: '100',
  status: 'posted',
  reason: 'Concurrent preparation',
  inputs: [{ itemId: raw, quantity: '100' }],
};
const keys = [crypto.randomUUID(), crypto.randomUUID()];
const competing = await Promise.all(
  keys.map((key) =>
    owner.rpc('post_production_batch', {
      p_store_id: storeId,
      p_key: key,
      p_input: batch,
    }),
  ),
);
assert.equal(
  competing.filter((result) => !result.error).length,
  1,
  'Only one batch may consume the final input stock.',
);
assert.equal(
  competing.find((result) => result.error)?.error?.message,
  'INSUFFICIENT_STOCK',
);
const winner = competing.findIndex((result) => !result.error);
assert.deepEqual(
  (
    await owner.rpc('post_production_batch', {
      p_store_id: storeId,
      p_key: keys[winner],
      p_input: batch,
    })
  ).data,
  competing[winner].data,
);
assert.ifError(
  (
    await owner.rpc('post_stock', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_input: { ...opening, kind: 'adjustment_in' },
    })
  ).error,
);
const replayKey = crypto.randomUUID();
const replays = await Promise.all(
  [1, 2].map(() =>
    owner.rpc('post_production_batch', {
      p_store_id: storeId,
      p_key: replayKey,
      p_input: batch,
    }),
  ),
);
replays.forEach((result) => assert.ifError(result.error));
assert.deepEqual(
  replays[0].data,
  replays[1].data,
  'Concurrent identical batch requests return one posted result.',
);
const balance = await owner
  .from('inventory_balances')
  .select('qty,inventory_value')
  .eq('store_id', storeId)
  .eq('item_id', output)
  .single();
assert.ifError(balance.error);
assert.deepEqual(balance.data, { qty: 200, inventory_value: 20 });
const history = await owner
  .from('production_batches')
  .select(
    '*,inventory_items:inventory_items!production_batches_store_id_output_item_id_fkey(name),store_memberships(profiles(display_name)),production_batch_inputs(*,inventory_items(name))',
  )
  .eq('store_id', storeId)
  .eq('recipe_id', recipe);
assert.ifError(history.error);
assert.equal(history.data?.length, 2);
assert.equal(history.data?.[0].production_batch_inputs.length, 1);
const detail = await owner
  .from('recipes')
  .select(
    '*,product_variants(name,price_minor,flavor),inventory_items:inventory_items!recipes_store_id_output_item_id_fkey(name),lines:recipe_line_costs(*)',
  )
  .eq('store_id', storeId)
  .eq('id', recipe)
  .single();
assert.ifError(detail.error);
assert.equal(
  detail.data?.lines[0]?.base_qty,
  100,
  'Recipe review includes its inputs in the same server snapshot.',
);
const usage = await owner.rpc('item_recipe_usage', {
  p_store_id: storeId,
  p_item_id: raw,
});
assert.ifError(usage.error);
assert.equal(
  usage.data?.some((row) => row.id === recipe),
  true,
);
for (const table of [
  'recipes',
  'recipe_items',
  'production_batches',
  'production_batch_inputs',
] as const) {
  const hidden = await cashier.from(table).select('*').eq('store_id', storeId);
  assert.ifError(hidden.error);
  assert.equal(hidden.data?.length, 0, `Cashier cannot read ${table}.`);
}
const hiddenCosts = await cashier
  .from('recipe_line_costs')
  .select('*')
  .eq('store_id', storeId);
assert.ifError(hiddenCosts.error);
assert.equal(
  hiddenCosts.data?.length,
  0,
  'Cashier cannot read recipe cost projections.',
);
assert.equal(
  (
    await cashier.rpc('post_production_batch', {
      p_store_id: storeId,
      p_key: crypto.randomUUID(),
      p_input: batch,
    })
  ).error?.message,
  'OWNER_REQUIRED',
);
const deniedImage = await cashier.storage
  .from('product-images')
  .upload(
    `${storeId}/${crypto.randomUUID()}/${crypto.randomUUID()}.png`,
    new Uint8Array([137, 80, 78, 71]),
    { contentType: 'image/png' },
  );
assert.ok(deniedImage.error, 'Cashier cannot upload product photos.');
await owner.auth.signOut();
await cashier.auth.signOut();
console.log(
  'M2 local API checks passed: concurrent final-input batches, identical replay, WAC conservation, real nested projections, recipe usage and cashier cost/upload isolation.',
);
