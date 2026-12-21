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
  users: Record<'owner' | 'cashier' | 'kitchen', { email: string; id: string }>;
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local kitchen tests.');

test('cashier sale reaches restricted kitchen in realtime and reconnect catches missed orders', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const clients = Object.fromEntries(
    await Promise.all(
      (['owner', 'cashier', 'kitchen'] as const).map(async (role) => {
        const client = createClient(fixture.url, fixture.key, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        expect(
          (
            await client.auth.signInWithPassword({
              email: fixture.users[role].email,
              password: fixture.password,
            })
          ).error,
        ).toBeNull();
        return [role, client] as const;
      }),
    ),
  );
  const { owner, cashier, kitchen } = clients;
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const result = await owner.rpc(name, args);
    expect(result.error).toBeNull();
    return result.data;
  };
  const store = fixture.storeId;
  expect(
    (await owner.from('stores').select('name').eq('id', store).single()).data
      ?.name,
  ).toBe('Krunch M0 Test');
  await rpc('configure_kitchen', {
    p_store_id: store,
    p_user_id: fixture.users.kitchen.id,
    p_display_name: 'M0 Test Kitchen',
    p_active: true,
    p_reason: 'Kitchen browser fixture',
  });
  const item = crypto.randomUUID(),
    category = crypto.randomUUID(),
    product = crypto.randomUUID(),
    variant = crypto.randomUUID(),
    recipe = crypto.randomUUID();
  const name = `Kitchen ${product.slice(0, 8)}`;
  await rpc('save_inventory_item', {
    p_store_id: store,
    p_item_id: item,
    p_input: {
      name,
      sku: item,
      type: 'raw',
      baseUnit: 'pcs',
      reorderPoint: '0',
      active: true,
      conversions: [],
    },
  });
  await rpc('post_stock', {
    p_store_id: store,
    p_key: crypto.randomUUID(),
    p_input: {
      itemId: item,
      kind: 'opening',
      quantity: '10',
      value: '50',
      reason: 'Disposable kitchen browser stock',
    },
  });
  await rpc('save_category', {
    p_store_id: store,
    p_key: crypto.randomUUID(),
    p_id: category,
    p_version: 0,
    p_input: { name, active: true },
  });
  await rpc('save_product', {
    p_store_id: store,
    p_key: crypto.randomUUID(),
    p_id: product,
    p_version: 0,
    p_input: {
      categoryId: category,
      name,
      description: '',
      imagePath: '',
      active: true,
    },
  });
  await rpc('save_variant', {
    p_store_id: store,
    p_key: crypto.randomUUID(),
    p_id: variant,
    p_version: 0,
    p_input: {
      productId: product,
      name: 'Serving',
      sku: variant,
      flavor: 'Original',
      portionSize: '1 piece',
      price: '10',
      active: true,
    },
  });
  await rpc('save_recipe', {
    p_store_id: store,
    p_key: crypto.randomUUID(),
    p_id: recipe,
    p_revision: 0,
    p_input: {
      name,
      kind: 'sale',
      targetId: variant,
      yield: '1',
      lines: [{ itemId: item, quantity: '1', unit: 'pcs' }],
    },
  });
  await rpc('activate_recipe', {
    p_store_id: store,
    p_key: crypto.randomUUID(),
    p_id: recipe,
    p_revision: 1,
  });
  const previous = await cashier
    .from('register_summary')
    .select('*')
    .eq('store_id', store)
    .eq('status', 'open')
    .maybeSingle();
  if (previous.data)
    expect(
      (
        await cashier.rpc('close_shift', {
          p_store_id: store,
          p_key: crypto.randomUUID(),
          p_shift_id: previous.data.id,
          p_counted: (previous.data.current_expected_minor / 100).toFixed(2),
          p_note: 'Close prior disposable drawer',
        })
      ).error,
    ).toBeNull();
  const shift = await cashier.rpc('open_shift', {
    p_store_id: store,
    p_key: crypto.randomUUID(),
    p_opening: '0',
  });
  expect(shift.error).toBeNull();
  const shiftId = (shift.data as { id: string }).id;
  const kitchenContext = await browser.newContext({
    viewport: { width: 768, height: 1024 },
  });
  const cashierContext = await browser.newContext();
  const kitchenPage = await kitchenContext.newPage(),
    cashierPage = await cashierContext.newPage();
  try {
    for (const [page, role] of [
      [kitchenPage, 'kitchen'],
      [cashierPage, 'cashier'],
    ] as const) {
      await page.goto('/sign-in');
      await page
        .getByLabel('Email address', { exact: true })
        .fill(fixture.users[role].email);
      await page.getByLabel('Password', { exact: true }).fill(fixture.password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    }
    await expect(kitchenPage).toHaveURL(/\/kitchen$/);
    await expect(
      kitchenPage.getByRole('status').filter({ hasText: /^Live$/ }),
    ).toBeVisible();
    await expect(
      kitchenPage.getByRole('navigation').getByRole('link'),
    ).toHaveCount(1);
    await kitchenPage.goto('/pos');
    await expect(kitchenPage).toHaveURL(/\/kitchen$/);
    cashierPage.on('dialog', (dialog) => dialog.accept());
    await cashierPage.goto('/pos');
    await cashierPage.getByLabel('Search menu').fill(name);
    await cashierPage
      .getByRole('button', { name: `Add ${name} Serving`, exact: true })
      .click();
    await cashierPage
      .getByLabel('Order notes')
      .fill('Kitchen realtime acceptance');
    await cashierPage.getByLabel('Cash tendered (PHP)').fill('10');
    const committed = cashierPage.waitForResponse(
      (response) =>
        response.url().includes('/rpc/post_checkout') &&
        response.status() === 200,
    );
    await cashierPage
      .getByRole('button', { name: 'Confirm paid order', exact: true })
      .click();
    const response = await committed;
    const first = (await response.json()) as { id: string; orderNo: number };
    const card = kitchenPage.getByRole('article', {
      name: `Order ${first.orderNo}`,
      exact: true,
    });
    await expect(card).toContainText(name, { timeout: 3_000 });
    await expect(card).toContainText('Kitchen realtime acceptance');
    await expect(card).toHaveCount(1);
    await expect(card).not.toContainText('₱');
    for (const viewport of [
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
    ]) {
      await kitchenPage.setViewportSize(viewport);
      expect(
        await kitchenPage.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    expect(
      (
        await kitchen.rpc('post_checkout', {
          p_store_id: store,
          p_key: crypto.randomUUID(),
          p_input: {},
        })
      ).error?.code,
    ).toBe('42501');
    expect((await kitchen.from('payments').select('*')).data).toEqual([]);
    expect((await kitchen.from('order_costs').select('*')).data).toEqual([]);
    expect(
      (
        await kitchen.rpc('kitchen_orders', {
          p_store_id: crypto.randomUUID(),
          p_date: '2026-12-21',
        })
      ).error?.code,
    ).toBe('42501');
    await kitchenContext.setOffline(true);
    await expect(kitchenPage.getByText(/Updates interrupted/)).toBeVisible();
    // Outlast the membership refresh and its transient read retries.
    await kitchenPage.waitForTimeout(14_000);
    await expect(card).toBeVisible();
    const input = {
      shiftId,
      orderType: 'pickup',
      notes: 'Missed while disconnected',
      discount: '0',
      payment: {
        method: 'Cash',
        tendered: '10',
        reference: '',
        received: true,
      },
      lines: [
        { variantId: variant, recipeId: recipe, quantity: 1, priceMinor: 1000 },
      ],
    };
    const key = crypto.randomUUID();
    const second = await cashier.rpc('post_checkout', {
      p_store_id: store,
      p_key: key,
      p_input: input,
    });
    expect(second.error).toBeNull();
    const replay = await cashier.rpc('post_checkout', {
      p_store_id: store,
      p_key: key,
      p_input: input,
    });
    expect(replay.data).toEqual(second.data);
    const secondNo = (second.data as { orderNo: number }).orderNo;
    await kitchenContext.setOffline(false);
    await expect(
      kitchenPage.getByRole('article', {
        name: `Order ${secondNo}`,
        exact: true,
      }),
    ).toContainText('Missed while disconnected', { timeout: 15_000 });
    await expect(
      kitchenPage.getByRole('article', {
        name: `Order ${secondNo}`,
        exact: true,
      }),
    ).toHaveCount(1);
    expect(
      (
        await owner
          .from('inventory_balances')
          .select('qty')
          .eq('item_id', item)
          .single()
      ).data?.qty,
    ).toBe(8);
    await rpc('configure_kitchen', {
      p_store_id: store,
      p_user_id: fixture.users.kitchen.id,
      p_display_name: 'M0 Test Kitchen',
      p_active: false,
      p_reason: 'Verify live revocation',
    });
    await expect(
      kitchenPage.getByRole('heading', { name: 'Store access unavailable' }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(kitchenPage.getByRole('article')).toHaveCount(0);
  } finally {
    await rpc('configure_kitchen', {
      p_store_id: store,
      p_user_id: fixture.users.kitchen.id,
      p_display_name: 'M0 Test Kitchen',
      p_active: true,
      p_reason: 'Restore guarded fixture',
    });
    const balance = await cashier
      .from('register_summary')
      .select('*')
      .eq('id', shiftId)
      .single();
    if (balance.data?.status === 'open')
      expect(
        (
          await cashier.rpc('close_shift', {
            p_store_id: store,
            p_key: crypto.randomUUID(),
            p_shift_id: shiftId,
            p_counted: (balance.data.current_expected_minor / 100).toFixed(2),
            p_note: 'Kitchen test complete',
          })
        ).error,
      ).toBeNull();
    await kitchenContext.close();
    await cashierContext.close();
    await Promise.all(
      Object.values(clients).map((client) => client.auth.signOut()),
    );
  }
});
