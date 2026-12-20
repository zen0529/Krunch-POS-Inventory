import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { createClient } = createRequire(import.meta.url)(
  '@supabase/supabase-js',
) as typeof import('@supabase/supabase-js');
const fixture = JSON.parse(readFileSync('.local-test.json', 'utf8')) as {
  url: string;
  key: string;
  storeId: string;
  password: string;
  users: Record<'owner' | 'cashier', { id: string; email: string }>;
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local inventory test target.');

test('owner manages persistent inventory, movements, counts and mobile navigation', async ({
  page,
}) => {
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/sign-in');
  await page
    .getByLabel('Email address', { exact: true })
    .fill(fixture.users.owner.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Inventory', exact: true }).click();
  const suffix = crypto.randomUUID().slice(0, 8);
  const name = `E2E chicken ${suffix}`;
  await page.getByRole('button', { name: 'Add item', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('SKU', { exact: true }).fill(`E2E-${suffix}`);
  await page
    .getByLabel('Reorder point (base units)', { exact: true })
    .fill('500');
  await page.getByRole('button', { name: 'Add conversion' }).click();
  await page.getByLabel('Unit label', { exact: true }).fill('kg');
  await page.getByLabel('Base units per unit', { exact: true }).fill('1000');
  await page.getByRole('button', { name: 'Save item', exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await page.getByLabel('Quantity (g)', { exact: true }).fill('1000');
  await page.getByLabel('Total stock value (PHP)', { exact: true }).fill('200');
  await page.getByLabel('Reason', { exact: true }).fill('Measured opening');
  await page.route(
    '**/rest/v1/rpc/post_stock',
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page
    .getByRole('button', { name: 'Post movement', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Retry same request', exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole('button', { name: 'Retry same request', exact: true })
    .click();
  await expect(page.getByText('1000 g', { exact: true })).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Movement', exact: true })
    .selectOption('wastage');
  await page.getByLabel('Quantity (g)', { exact: true }).fill('150');
  await page.getByLabel('Reason', { exact: true }).fill('Spoiled portion');
  await page
    .getByRole('button', { name: 'Post movement', exact: true })
    .click();
  await expect(page.getByText('850 g', { exact: true })).toBeVisible();
  await page
    .getByLabel('Count reason', { exact: true })
    .fill('Physical stock check');
  await page.getByRole('button', { name: 'Start count', exact: true }).click();
  await page.getByLabel('Actual counted (g)', { exact: true }).fill('800');
  await page.route(
    '**/rest/v1/rpc/post_stock_count',
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page
    .getByRole('button', { name: 'Confirm count', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Retry same request', exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole('button', { name: 'Retry same request', exact: true })
    .click();
  await expect(page.getByText('800 g', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('800 g', { exact: true })).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Movement type', exact: true })
    .selectOption('wastage');
  const downloading = page.waitForEvent('download');
  await page
    .getByRole('button', {
      name: 'Export filtered movements (CSV)',
      exact: true,
    })
    .click();
  const downloaded = await downloading;
  const downloadPath = await downloaded.path();
  expect(downloadPath).toBeTruthy();
  const output = readFileSync(downloadPath!, 'utf8');
  expect(output).toContain('Spoiled portion');
  expect(output).not.toContain('Measured opening');
  expect(output).toContain('-30.00000000');
  await page
    .getByRole('combobox', { name: 'Movement type', exact: true })
    .selectOption('');
  await page.getByRole('button', { name: 'Edit item', exact: true }).click();
  await expect(
    page.getByRole('combobox', { name: 'Base unit', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Close editor', exact: true }).click();
  await page.screenshot({
    path: 'logs/m1-inventory-item-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole('button', { name: 'Open navigation', exact: true })
    .click();
  await page.getByRole('link', { name: 'Inventory', exact: true }).click();
  await page.getByLabel('Search items', { exact: true }).fill(name);
  await expect(
    page.getByRole('link', { name: new RegExp(name) }),
  ).toBeVisible();
  await page.screenshot({
    path: 'logs/m1-inventory-mobile.png',
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('concurrent stock issues serialize and identical request replays have one effect', async () => {
  const owner = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const login = await owner.auth.signInWithPassword({
    email: fixture.users.owner.email,
    password: fixture.password,
  });
  expect(login.error).toBeNull();
  const itemId = crypto.randomUUID();
  const created = await owner.rpc('save_inventory_item', {
    p_store_id: fixture.storeId,
    p_item_id: itemId,
    p_input: {
      name: 'Concurrency test packaging',
      sku: `TEST-${itemId}`,
      type: 'packaging',
      baseUnit: 'pcs',
      reorderPoint: '0',
      active: true,
      conversions: [],
    },
  });
  expect(created.error).toBeNull();
  const input = {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_input: {
      itemId,
      kind: 'opening',
      quantity: '1',
      value: '0.01',
      reason: 'Test only',
      zeroAcknowledged: false,
    },
  };
  const replay = await Promise.all([
    owner.rpc('post_stock', input),
    owner.rpc('post_stock', input),
  ]);
  expect(replay.map((result) => result.error)).toEqual([null, null]);
  expect(replay[0].data).toEqual(replay[1].data);
  const issues = await Promise.all(
    [1, 2].map(() =>
      owner.rpc('post_stock', {
        p_store_id: fixture.storeId,
        p_key: crypto.randomUUID(),
        p_input: {
          itemId,
          kind: 'wastage',
          quantity: '1',
          reason: 'Concurrent final piece',
        },
      }),
    ),
  );
  expect(issues.filter((result) => !result.error)).toHaveLength(1);
  expect(issues.find((result) => result.error)?.error?.message).toBe(
    'INSUFFICIENT_STOCK',
  );
  const balance = await owner
    .from('inventory_balances')
    .select('qty,inventory_value')
    .eq('store_id', fixture.storeId)
    .eq('item_id', itemId)
    .single();
  expect(balance.data).toEqual({ qty: 0, inventory_value: 0 });
  await owner.auth.signOut();
});
