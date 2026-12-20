import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Database } from '../../src/types/database';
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
  throw new Error('Refusing non-local settings test.');
test('business profile, logo, defaults, category history and receipt snapshots persist securely', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const owner = createClient<Database>(fixture.url, fixture.key, {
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
  const original = await owner
    .from('stores')
    .select('*')
    .eq('id', fixture.storeId)
    .single();
  expect(original.error).toBeNull();
  expect(original.data?.name).toBe('Krunch M0 Test');
  const input = (record: NonNullable<typeof original.data>) => ({
    name: record.name,
    email: record.contact_email ?? '',
    phone: record.contact_phone ?? '',
    address: record.address ?? '',
    receiptHeader: record.receipt_header,
    receiptFooter: record.receipt_footer,
    logoPath: record.logo_path,
    defaultPaymentMethod: record.default_payment_method,
  });
  const suffix = crypto.randomUUID().slice(0, 8),
    header = `Local receipt ${suffix}`,
    footer = `Thank you ${suffix}`;
  let createdShift = '';
  try {
    await page.goto('/sign-in');
    await page
      .getByLabel('Email address', { exact: true })
      .fill(fixture.users.owner.email);
    await page.getByLabel('Password', { exact: true }).fill(fixture.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Settings', exact: true })
      .click();
    await page.getByLabel('Business name', { exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(
      page.getByLabel('Business email', { exact: true }),
    ).toBeFocused();
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await page.screenshot({ path: 'logs/settings-tablet.png', fullPage: true });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page
      .getByLabel('Business email', { exact: true })
      .fill('store@example.invalid');
    await page
      .getByLabel('Business phone', { exact: true })
      .fill('09123456789');
    await page
      .getByLabel('Business address', { exact: true })
      .fill('Disposable local fixture address');
    await page.getByLabel('Receipt header', { exact: true }).fill(header);
    await page.getByLabel('Receipt footer', { exact: true }).fill(footer);
    await page
      .getByLabel('Default payment method', { exact: true })
      .selectOption('GCash');
    await page
      .getByLabel('Store logo (JPEG, PNG or WebP, up to 5 MB)', { exact: true })
      .setInputFiles('docs/ui-references/04-menu.png');
    await expect(
      page.getByText('New logo uploaded. Save the profile to apply it.', {
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Save business settings', exact: true })
      .click();
    await expect(
      page.getByRole('img', { name: 'Current store logo', exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByLabel('Receipt header', { exact: true }),
    ).toHaveValue(header);
    await expect(
      page.getByLabel('Default payment method', { exact: true }),
    ).toHaveValue('GCash');
    await page.screenshot({
      path: 'logs/settings-desktop.png',
      fullPage: true,
    });
    await page
      .getByRole('link', { name: 'Expense categories', exact: true })
      .click();
    const categoryName = `Local equipment ${suffix}`;
    await page.getByLabel('Category name', { exact: true }).fill(categoryName);
    await page
      .getByLabel('Default classification', { exact: true })
      .selectOption('capital');
    await page
      .getByRole('button', { name: 'Save expense category', exact: true })
      .click();
    await expect(
      page.getByText(`${categoryName} · capital · Active`, { exact: true }),
    ).toBeVisible();
    const category = await owner
      .from('expense_categories')
      .select('id')
      .eq('store_id', fixture.storeId)
      .eq('name', categoryName)
      .single();
    expect(category.error).toBeNull();
    const expenseId = crypto.randomUUID();
    expect(
      (
        await owner.rpc('post_expense', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_expense_id: expenseId,
          p_input: {
            categoryId: category.data!.id,
            classification: 'capital',
            description: `Local fixture equipment ${suffix}`,
            amount: '1',
            method: 'GCash',
            paidAt: 'now',
            notes: '',
            receiptPath: '',
            confirmed: true,
            shiftId: null,
          },
        })
      ).error,
    ).toBeNull();
    await page
      .getByRole('button', {
        name: `Edit category ${categoryName}`,
        exact: true,
      })
      .click();
    await page
      .getByLabel('Category name', { exact: true })
      .fill(`Archived equipment ${suffix}`);
    await page.getByLabel('Active expense category', { exact: true }).uncheck();
    await page
      .getByRole('button', { name: 'Save expense category', exact: true })
      .click();
    await expect(
      page.getByText(`Archived equipment ${suffix} · capital · Archived`, {
        exact: true,
      }),
    ).toBeVisible();
    expect(
      (
        await owner
          .from('expenses')
          .select('category_name_snapshot')
          .eq('id', expenseId)
          .single()
      ).data?.category_name_snapshot,
    ).toBe(categoryName);
    const item = crypto.randomUUID(),
      menuCategory = crypto.randomUUID(),
      product = crypto.randomUUID(),
      variant = crypto.randomUUID(),
      recipe = crypto.randomUUID();
    expect(
      (
        await owner.rpc('save_inventory_item', {
          p_store_id: fixture.storeId,
          p_item_id: item,
          p_input: {
            name: `Local receipt packaging ${suffix}`,
            sku: `RCP-${suffix}`,
            type: 'packaging',
            baseUnit: 'pcs',
            reorderPoint: '0',
            active: true,
            conversions: [],
          },
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await owner.rpc('post_stock', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_input: {
            itemId: item,
            kind: 'opening',
            quantity: '10',
            value: '10',
            reason: 'Disposable receipt fixture',
          },
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await owner.rpc('save_category', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_id: menuCategory,
          p_version: 0,
          p_input: {
            name: `Receipt menu ${suffix}`,
            active: true,
            sortOrder: 0,
          },
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await owner.rpc('save_product', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_id: product,
          p_version: 0,
          p_input: {
            categoryId: menuCategory,
            name: `Receipt product ${suffix}`,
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
          p_id: variant,
          p_version: 0,
          p_input: {
            productId: product,
            name: 'One',
            sku: `RCPV-${suffix}`,
            flavor: '',
            portionSize: 'One',
            price: '2',
            active: true,
          },
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await owner.rpc('save_recipe', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_id: recipe,
          p_revision: 0,
          p_input: {
            kind: 'sale',
            targetId: variant,
            name: 'Receipt fixture',
            yield: '1',
            lines: [{ itemId: item, quantity: '1', unit: 'pcs' }],
          },
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await owner.rpc('activate_recipe', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_id: recipe,
          p_revision: 1,
        })
      ).error,
    ).toBeNull();
    const prior = await owner
      .from('register_summary')
      .select('id')
      .eq('store_id', fixture.storeId)
      .eq('cashier_id', fixture.users.owner.id)
      .eq('status', 'open')
      .maybeSingle();
    expect(prior.error).toBeNull();
    let shift = prior.data?.id;
    if (!shift) {
      const opened = await owner.rpc('open_shift', {
        p_store_id: fixture.storeId,
        p_key: crypto.randomUUID(),
        p_opening: '0',
      });
      expect(opened.error).toBeNull();
      createdShift = (opened.data as { id: string }).id;
      shift = createdShift;
    }
    await page.goto('/pos');
    await expect(
      page.getByLabel('Payment method', { exact: true }),
    ).toHaveValue('GCash');
    const sale = await owner.rpc('post_checkout', {
      p_store_id: fixture.storeId,
      p_key: crypto.randomUUID(),
      p_input: {
        shiftId: shift,
        orderType: 'pickup',
        notes: 'Local receipt fixture',
        discount: '0',
        payment: {
          method: 'GCash',
          tendered: '0',
          reference: 'Local fixture confirmation',
          received: true,
        },
        lines: [
          {
            variantId: variant,
            quantity: 1,
            priceMinor: 200,
            recipeId: recipe,
          },
        ],
      },
    });
    expect(sale.error).toBeNull();
    const orderId = (sale.data as { id: string }).id;
    await page.goto(`/orders/${orderId}`);
    await expect(
      page.locator('#operational-receipt').getByText(header, { exact: true }),
    ).toBeVisible();
    await expect(
      page.locator('#operational-receipt').getByText(footer, { exact: true }),
    ).toBeVisible();
    const latest = await owner
      .from('stores')
      .select('*')
      .eq('id', fixture.storeId)
      .single();
    expect(latest.error).toBeNull();
    expect(
      (
        await owner.rpc('save_business_settings', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_version: latest.data!.settings_version,
          p_input: {
            ...input(latest.data!),
            receiptHeader: 'Later store header',
          },
        })
      ).error,
    ).toBeNull();
    await page.reload();
    await expect(
      page.locator('#operational-receipt').getByText(header, { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Later store header', { exact: true }),
    ).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      )
      .toBe(true);
    await page.screenshot({
      path: 'logs/receipt-profile-mobile.png',
      fullPage: true,
    });
    const cashier = createClient<Database>(fixture.url, fixture.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    expect(
      (
        await cashier.auth.signInWithPassword({
          email: fixture.users.cashier.email,
          password: fixture.password,
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await cashier.storage
          .from('store-assets')
          .upload(
            `${fixture.storeId}/${crypto.randomUUID()}.png`,
            new Uint8Array([137, 80, 78, 71]),
            { contentType: 'image/png' },
          )
      ).error,
    ).toBeTruthy();
    await cashier.auth.signOut();
  } finally {
    const current = await owner
      .from('stores')
      .select('settings_version')
      .eq('id', fixture.storeId)
      .single();
    expect(current.error).toBeNull();
    expect(
      (
        await owner.rpc('save_business_settings', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_version: current.data!.settings_version,
          p_input: input(original.data!),
        })
      ).error,
    ).toBeNull();
    if (createdShift)
      expect(
        (
          await owner.rpc('close_shift', {
            p_store_id: fixture.storeId,
            p_key: crypto.randomUUID(),
            p_shift_id: createdShift,
            p_counted: '0',
            p_note: 'Disposable receipt fixture closing',
          })
        ).error,
      ).toBeNull();
    await owner.auth.signOut();
  }
});
