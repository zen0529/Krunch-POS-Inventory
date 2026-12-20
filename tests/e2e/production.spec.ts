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
  users: { owner: { email: string }; cashier: { email: string } };
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local production test.');

test('measured production, active sale recipe costing and failed batch preserve real inventory', async ({
  page,
}) => {
  test.setTimeout(90_000);
  page.on('dialog', (dialog) => dialog.accept());
  const owner = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  expect(
    (
      await owner.auth.signInWithPassword({
        email: fixture.users.owner.email,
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
  const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  const suffix = ids[0].slice(0, 8);
  const names = [`A ${suffix}`, `B ${suffix}`, `Sauce ${suffix}`];
  for (let index = 0; index < ids.length; index++) {
    expect(
      (
        await owner.rpc('save_inventory_item', {
          p_store_id: fixture.storeId,
          p_item_id: ids[index],
          p_input: {
            name: names[index],
            sku: `BATCH-${index}-${suffix}`,
            type: index === 2 ? 'prepared' : 'raw',
            baseUnit: 'g',
            reorderPoint: '0',
            active: true,
            conversions: [],
          },
        })
      ).error,
    ).toBeNull();
    if (index < 2)
      expect(
        (
          await owner.rpc('post_stock', {
            p_store_id: fixture.storeId,
            p_key: crypto.randomUUID(),
            p_input: {
              itemId: ids[index],
              kind: 'opening',
              quantity: index === 0 ? '1000' : '500',
              value: '100',
              reason: 'Isolated batch fixture',
            },
          })
        ).error,
      ).toBeNull();
  }
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(fixture.users.owner.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Recipes', exact: true })
    .click();
  await page.getByRole('button', { name: 'New recipe', exact: true }).click();
  await page
    .getByLabel('Recipe name', { exact: true })
    .fill(`Sauce recipe ${suffix}`);
  await page
    .getByLabel('Recipe kind', { exact: true })
    .selectOption('production');
  await page.getByLabel('Recipe target', { exact: true }).selectOption(ids[2]);
  await page.getByLabel('Standard yield', { exact: true }).fill('600');
  await page.getByLabel('Ingredient 1', { exact: true }).selectOption(ids[0]);
  await page.getByLabel('Ingredient quantity 1', { exact: true }).fill('500');
  await page
    .getByRole('button', { name: 'Add ingredient', exact: true })
    .click();
  await page.getByLabel('Ingredient 2', { exact: true }).selectOption(ids[1]);
  await page.getByLabel('Ingredient quantity 2', { exact: true }).fill('250');
  await page
    .getByRole('button', { name: 'Save recipe draft', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: `View recipe Sauce recipe ${suffix}`,
      exact: true,
    })
    .click();
  await expect(page.getByText('₱100.00', { exact: true }).last()).toBeVisible();
  await page
    .getByRole('button', { name: 'Activate recipe', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Retire recipe', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Production', exact: true })
    .click();
  const recipe = (
    await owner
      .from('recipes')
      .select('id')
      .eq('store_id', fixture.storeId)
      .eq('name', `Sauce recipe ${suffix}`)
      .single()
  ).data;
  expect(recipe).toBeTruthy();
  await page
    .getByLabel('Active production recipe', { exact: true })
    .selectOption(recipe!.id);
  await page
    .getByLabel('Batch notes / reason', { exact: true })
    .fill('Measured 600 g sauce');
  await page.route(
    '**/rest/v1/rpc/post_production_batch',
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Post batch', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Retry same request', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel('Active production recipe', { exact: true }),
  ).toBeDisabled();
  await page.reload();
  await page
    .getByRole('button', { name: 'Retry same request', exact: true })
    .click();
  await expect(
    page.getByLabel('Active production recipe', { exact: true }),
  ).toHaveValue('');
  const balances = await owner
    .from('inventory_balances')
    .select('item_id,qty,inventory_value')
    .eq('store_id', fixture.storeId)
    .in('item_id', ids);
  expect(balances.error).toBeNull();
  expect(balances.data?.find((row) => row.item_id === ids[0])).toMatchObject({
    qty: 500,
    inventory_value: 50,
  });
  expect(balances.data?.find((row) => row.item_id === ids[1])).toMatchObject({
    qty: 250,
    inventory_value: 50,
  });
  expect(balances.data?.find((row) => row.item_id === ids[2])).toMatchObject({
    qty: 600,
    inventory_value: 100,
  });
  await page
    .getByLabel('Active production recipe', { exact: true })
    .selectOption(recipe!.id);
  await page.getByLabel('Planned yield', { exact: true }).fill('60');
  await page
    .getByRole('button', { name: 'Use expected inputs', exact: true })
    .click();
  await page.getByLabel('Batch result', { exact: true }).selectOption('failed');
  await page
    .getByLabel('Batch notes / reason', { exact: true })
    .fill('Burnt test batch');
  await page.getByRole('button', { name: 'Post batch', exact: true }).click();
  await expect(
    page.getByLabel('Active production recipe', { exact: true }),
  ).toHaveValue('');
  await page.reload();
  await expect(
    page
      .getByRole('row')
      .filter({ hasText: names[2] })
      .filter({ hasText: 'failed' }),
  ).toBeVisible();
  const sauce = await owner
    .from('inventory_balances')
    .select('qty,inventory_value')
    .eq('store_id', fixture.storeId)
    .eq('item_id', ids[2])
    .single();
  expect(sauce.data).toMatchObject({ qty: 600, inventory_value: 100 });
  await page.screenshot({
    path: 'logs/production-desktop.png',
    fullPage: true,
  });
  const categoryId = crypto.randomUUID();
  const productId = crypto.randomUUID();
  const variantId = crypto.randomUUID();
  expect(
    (
      await owner.rpc('save_category', {
        p_store_id: fixture.storeId,
        p_key: crypto.randomUUID(),
        p_id: categoryId,
        p_version: 0,
        p_input: { name: `Sauce servings ${suffix}`, active: true },
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.rpc('save_product', {
        p_store_id: fixture.storeId,
        p_key: crypto.randomUUID(),
        p_id: productId,
        p_version: 0,
        p_input: {
          categoryId,
          name: `Meal ${suffix}`,
          description: '',
          imagePath: '',
          active: true,
        },
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.rpc('save_variant', {
        p_store_id: fixture.storeId,
        p_key: crypto.randomUUID(),
        p_id: variantId,
        p_version: 0,
        p_input: {
          productId,
          name: 'Measured serving',
          flavor: '',
          portionSize: '60 g sauce',
          sku: `SAUCE-MEAL-${suffix}`,
          price: '100',
          active: true,
        },
      })
    ).error,
  ).toBeNull();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Recipes', exact: true })
    .click();
  await page.getByRole('button', { name: 'New recipe', exact: true }).click();
  await page
    .getByLabel('Recipe name', { exact: true })
    .fill(`Meal recipe ${suffix}`);
  await page
    .getByLabel('Recipe target', { exact: true })
    .selectOption(variantId);
  await page.getByLabel('Ingredient 1', { exact: true }).selectOption(ids[2]);
  await page.getByLabel('Ingredient quantity 1', { exact: true }).fill('60');
  await page
    .getByRole('button', { name: 'Save recipe draft', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: `View recipe Meal recipe ${suffix}`,
      exact: true,
    })
    .click();
  await expect(page.getByText('₱10.00', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('90.00%', { exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: 'Activate recipe', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Retire recipe', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: 'logs/recipes-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.screenshot({ path: 'logs/recipes-mobile.png', fullPage: true });
  await owner.auth.signOut();
});
