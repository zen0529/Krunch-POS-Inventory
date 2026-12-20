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
  users: Record<'owner' | 'cashier', { email: string; id: string }>;
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local POS test.');

test('Cash receipt, GCash confirmation and lost-response reload preserve one authoritative sale', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const owner = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const cashier = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  for (const [client, role] of [
    [owner, 'owner'],
    [cashier, 'cashier'],
  ] as const)
    expect(
      (
        await client.auth.signInWithPassword({
          email: fixture.users[role].email,
          password: fixture.password,
        })
      ).error,
    ).toBeNull();
  expect(
    (
      await owner
        .from('stores')
        .select('name')
        .eq('id', fixture.storeId)
        .single()
    ).data?.name,
  ).toBe('Krunch M0 Test');
  const previous = await cashier
    .from('register_summary')
    .select('*')
    .eq('store_id', fixture.storeId)
    .eq('status', 'open')
    .maybeSingle();
  expect(previous.error).toBeNull();
  if (previous.data)
    expect(
      (
        await cashier.rpc('close_shift', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_shift_id: previous.data.id,
          p_counted: (previous.data.current_expected_minor / 100).toFixed(2),
          p_note: 'Close prior disposable drawer',
        })
      ).error,
    ).toBeNull();
  const shift = await cashier.rpc('open_shift', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_opening: '100',
  });
  expect(shift.error).toBeNull();
  const shiftId = (shift.data as { id: string }).id;
  const itemId = crypto.randomUUID(),
    categoryId = crypto.randomUUID(),
    productId = crypto.randomUUID(),
    variantId = crypto.randomUUID(),
    recipeId = crypto.randomUUID();
  const productName = `Browser POS ${productId.slice(0, 8)}`;
  const rpc = async (name: string, args: Record<string, unknown>) =>
    expect((await owner.rpc(name, args)).error).toBeNull();
  await rpc('save_inventory_item', {
    p_store_id: fixture.storeId,
    p_item_id: itemId,
    p_input: {
      name: productName,
      sku: itemId,
      type: 'raw',
      baseUnit: 'pcs',
      reorderPoint: '0',
      active: true,
      conversions: [],
    },
  });
  await rpc('post_stock', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_input: {
      itemId,
      kind: 'opening',
      quantity: '10',
      value: '50',
      reason: 'Disposable browser sale fixture',
    },
  });
  await rpc('save_category', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_id: categoryId,
    p_version: 0,
    p_input: { name: productName, active: true },
  });
  await rpc('save_product', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_id: productId,
    p_version: 0,
    p_input: {
      categoryId,
      name: productName,
      description: '',
      imagePath: '',
      active: true,
    },
  });
  await rpc('save_variant', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_id: variantId,
    p_version: 0,
    p_input: {
      productId,
      name: 'Serving',
      sku: `V-${variantId}`,
      flavor: 'Original',
      portionSize: '1 piece',
      price: '10',
      active: true,
    },
  });
  await rpc('save_recipe', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_id: recipeId,
    p_revision: 0,
    p_input: {
      name: productName,
      kind: 'sale',
      targetId: variantId,
      yield: '1',
      lines: [{ itemId, quantity: '1', unit: 'pcs' }],
    },
  });
  await rpc('activate_recipe', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_id: recipeId,
    p_revision: 1,
  });
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(fixture.users.cashier.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'POS', exact: true })
    .click();
  await page.getByLabel('Search menu').fill(productName);
  await page
    .getByRole('button', { name: `Add ${productName} Serving`, exact: true })
    .click();
  await page.getByLabel('Cash tendered (PHP)').fill('20');
  await page
    .getByRole('button', { name: 'Confirm paid order', exact: true })
    .click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  await expect(page.getByText('Change: ₱10.00', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Owner cost snapshot', { exact: true }),
  ).toHaveCount(0);
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printed = 'yes';
    };
  });
  await page
    .getByRole('button', { name: 'Print receipt', exact: true })
    .click();
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'yes');
  await page.getByRole('link', { name: 'New order', exact: true }).click();
  await page.getByLabel('Search menu').fill(productName);
  await page
    .getByRole('button', { name: `Add ${productName} Serving`, exact: true })
    .click();
  await page
    .getByLabel('Payment method', { exact: true })
    .selectOption('GCash');
  await page
    .getByRole('button', { name: 'Confirm paid order', exact: true })
    .click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Confirm actual receipt' }),
  ).toBeVisible();
  await page
    .getByLabel('I confirmed actual GCash receipt', { exact: true })
    .check();
  await page
    .getByLabel('GCash reference (optional)')
    .fill('manual-browser-reference');
  await page
    .getByRole('button', { name: 'Confirm paid order', exact: true })
    .click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  await expect(
    page.getByText('Reference: manual-browser-reference', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'New order', exact: true }).click();
  await page.getByLabel('Search menu').fill(productName);
  await page
    .getByRole('button', { name: `Add ${productName} Serving`, exact: true })
    .click();
  await page
    .getByRole('button', {
      name: `Increase ${productName} · Serving`,
      exact: true,
    })
    .click();
  await page.getByLabel('Cash tendered (PHP)').fill('20');
  await page.route(
    '**/rest/v1/rpc/post_checkout',
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page
    .getByRole('button', { name: 'Confirm paid order', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Retry saved checkout', exact: true }),
  ).toBeEnabled();
  await page.reload();
  await page.route(
    '**/rest/v1/rpc/post_checkout',
    (route) =>
      route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({
          code: '42501',
          message: 'STORE_ACCESS_REQUIRED',
        }),
      }),
    { times: 1 },
  );
  await page
    .getByRole('button', { name: 'Retry saved checkout', exact: true })
    .click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'STORE_ACCESS_REQUIRED' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Retry saved checkout', exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole('button', { name: 'Clear draft', exact: true }),
  ).toBeDisabled();
  await page
    .getByRole('button', { name: 'Retry saved checkout', exact: true })
    .click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
  const stock = await owner
    .from('inventory_balances')
    .select('qty,inventory_value')
    .eq('store_id', fixture.storeId)
    .eq('item_id', itemId)
    .single();
  expect(stock.error).toBeNull();
  expect(stock.data).toEqual({ qty: 6, inventory_value: 30 });
  const orders = await cashier
    .from('orders')
    .select('id')
    .eq('store_id', fixture.storeId)
    .eq('register_shift_id', shiftId);
  expect(orders.error).toBeNull();
  expect(orders.data).toHaveLength(3);
  const register = await cashier
    .from('register_summary')
    .select('current_expected_minor')
    .eq('store_id', fixture.storeId)
    .eq('id', shiftId)
    .single();
  expect(register.error).toBeNull();
  expect(register.data?.current_expected_minor).toBe(13000);
  const paidOrderId = page.url().split('/').at(-1)!;
  const ownerContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  ownerPage.on('dialog', (dialog) => dialog.accept());
  try {
    await ownerPage.goto('http://127.0.0.1:5173/sign-in');
    await ownerPage.getByLabel('Email').fill(fixture.users.owner.email);
    await ownerPage
      .getByLabel('Password', { exact: true })
      .fill(fixture.password);
    await ownerPage
      .getByRole('button', { name: 'Sign in', exact: true })
      .click();
    await expect(
      ownerPage.getByRole('navigation', { name: 'Store navigation' }),
    ).toBeVisible();
    await ownerPage.goto(`/orders/${paidOrderId}`);
    await ownerPage.getByLabel('Refund amount (PHP)').fill('5');
    await ownerPage
      .getByLabel('Refund reason', { exact: true })
      .fill('Actual five-peso partial refund');
    await ownerPage
      .getByLabel('Actual refund drawer', { exact: true })
      .selectOption(shiftId);
    await ownerPage
      .getByLabel('I made and confirmed this actual refund', { exact: true })
      .check();
    await ownerPage.route(
      '**/rest/v1/rpc/post_order_refund',
      async (route) => {
        await route.fetch();
        await route.abort('failed');
      },
      { times: 1 },
    );
    await ownerPage
      .getByRole('button', { name: 'Record refund', exact: true })
      .click();
    await expect(
      ownerPage.getByRole('button', {
        name: 'Retry saved refund',
        exact: true,
      }),
    ).toBeEnabled();
    await ownerPage.reload();
    await expect(
      ownerPage.getByRole('button', { name: 'Record refund', exact: true }),
    ).toBeDisabled();
    await ownerPage
      .getByRole('button', { name: 'Retry saved refund', exact: true })
      .click();
    await expect(
      ownerPage.getByRole('button', {
        name: 'Retry saved refund',
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      ownerPage.getByText('Actual five-peso partial refund', { exact: true }),
    ).toBeVisible();
    const issued = await owner
      .from('order_items')
      .select('id')
      .eq('store_id', fixture.storeId)
      .eq('order_id', paidOrderId)
      .single();
    expect(issued.error).toBeNull();
    await ownerPage
      .getByLabel('Original consumption', { exact: true })
      .selectOption(`${issued.data!.id}:${itemId}`);
    await ownerPage
      .getByLabel('Return quantity in base units', { exact: true })
      .fill('1');
    await ownerPage
      .getByLabel('Stock return reason', { exact: true })
      .fill('Actual unopened disposable fixture return');
    await ownerPage
      .getByLabel('I verified an actual safe unused unopened return', {
        exact: true,
      })
      .check();
    await ownerPage.route(
      '**/rest/v1/rpc/post_order_stock_return',
      async (route) => {
        await route.fetch();
        await route.abort('failed');
      },
      { times: 1 },
    );
    await ownerPage
      .getByRole('button', { name: 'Record stock return', exact: true })
      .click();
    await expect(
      ownerPage.getByRole('button', {
        name: 'Retry saved stock return',
        exact: true,
      }),
    ).toBeEnabled();
    await ownerPage.reload();
    await ownerPage
      .getByRole('button', { name: 'Retry saved stock return', exact: true })
      .click();
    await expect(
      ownerPage.getByRole('button', {
        name: 'Retry saved stock return',
        exact: true,
      }),
    ).toHaveCount(0);
    const refunded = await owner
      .from('order_refunds')
      .select('amount_minor')
      .eq('store_id', fixture.storeId)
      .eq('order_id', paidOrderId);
    expect(refunded.error).toBeNull();
    expect(refunded.data).toEqual([{ amount_minor: 500 }]);
    const returned = await owner
      .from('inventory_balances')
      .select('qty,inventory_value')
      .eq('store_id', fixture.storeId)
      .eq('item_id', itemId)
      .single();
    expect(returned.error).toBeNull();
    expect(returned.data).toEqual({ qty: 7, inventory_value: 35 });
    await ownerPage.screenshot({
      path: 'logs/refund-owner.png',
      fullPage: true,
    });
    await ownerPage.emulateMedia({ media: 'print' });
    const receiptPdf = await ownerPage.pdf({
      path: 'logs/operational-receipt.pdf',
      width: '80mm',
      height: '297mm',
      printBackground: true,
    });
    expect(
      receiptPdf.toString('latin1').match(/\/Type\s*\/Page\b/g),
    ).toHaveLength(1);
    await ownerPage.emulateMedia({ media: 'screen' });
  } finally {
    await ownerContext.close();
  }
  await page.getByRole('link', { name: 'Order history', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Orders', exact: true }),
  ).toBeVisible();
  const savedOrder = await cashier
    .from('orders')
    .select('order_no')
    .eq('store_id', fixture.storeId)
    .eq('id', paidOrderId)
    .single();
  expect(savedOrder.error).toBeNull();
  await page
    .getByLabel('Order number', { exact: true })
    .fill(String(savedOrder.data!.order_no));
  await page
    .getByLabel('Financial status', { exact: true })
    .selectOption('partially_refunded');
  await expect(page.getByRole('link', { name: /^Order \d+$/ })).toHaveCount(1);
  await page.getByRole('link', { name: /^Order \d+$/ }).click();
  await page.screenshot({ path: 'logs/receipt-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.goto('/pos');
  await page.getByLabel('Search menu').fill(productName);
  await expect(
    page.getByRole('button', {
      name: `Add ${productName} Serving`,
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({ path: 'logs/pos-mobile.png', fullPage: true });
  await page
    .getByRole('button', { name: `Add ${productName} Serving`, exact: true })
    .click();
  await page.getByRole('button', { name: 'Clear draft', exact: true }).click();
  await expect(
    page.getByText('Add a menu variant to begin.', { exact: true }),
  ).toBeVisible();
  const afterCancel = await cashier
    .from('orders')
    .select('id')
    .eq('store_id', fixture.storeId)
    .eq('register_shift_id', shiftId);
  expect(afterCancel.error).toBeNull();
  expect(afterCancel.data).toHaveLength(3);
  expect(
    (
      await cashier.rpc('close_shift', {
        p_store_id: fixture.storeId,
        p_key: crypto.randomUUID(),
        p_shift_id: shiftId,
        p_counted: '125',
        p_note: '',
      })
    ).error,
  ).toBeNull();
  await owner.auth.signOut();
  await cashier.auth.signOut();
});
