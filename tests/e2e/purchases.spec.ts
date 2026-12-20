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
  users: { owner: { email: string } };
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local purchase E2E target.');

test('owner creates supplier, posts partial purchase, settles debt and records return/refund', async ({
  page,
}) => {
  test.setTimeout(120_000);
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
  const id = crypto.randomUUID();
  const suffix = id.slice(0, 8);
  const itemName = `Purchase chicken ${suffix}`;
  const supplierName = `Supplier ${suffix}`;
  expect(
    (
      await owner.rpc('save_inventory_item', {
        p_store_id: fixture.storeId,
        p_item_id: id,
        p_input: {
          name: itemName,
          sku: `PUR-${suffix}`,
          type: 'raw',
          baseUnit: 'g',
          reorderPoint: '500',
          active: true,
          conversions: [{ label: 'kg', factor: '1000' }],
        },
      })
    ).error,
  ).toBeNull();
  await owner.auth.signOut();
  await page.goto('/sign-in');
  await page
    .getByLabel('Email address', { exact: true })
    .fill(fixture.users.owner.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Purchases', exact: true }).click();
  await page.getByRole('link', { name: 'Suppliers', exact: true }).click();
  await page.getByRole('button', { name: 'Add supplier', exact: true }).click();
  await page.getByLabel('name', { exact: true }).fill(supplierName);
  await page
    .getByRole('button', { name: 'Save supplier', exact: true })
    .click();
  await page
    .getByRole('link', { name: 'Back to purchases', exact: true })
    .click();
  await page.getByRole('button', { name: 'New purchase', exact: true }).click();
  await page.getByLabel('Find supplier', { exact: true }).fill(supplierName);
  await expect(
    page.getByRole('option', { name: supplierName, exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole('combobox', { name: 'Supplier', exact: true })
    .selectOption({ label: supplierName });
  await page
    .getByLabel('Invoice / reference', { exact: true })
    .fill(`E2E-${suffix}`);
  await page.getByLabel('Find ingredient', { exact: true }).fill(itemName);
  await expect(
    page.getByRole('option', { name: itemName, exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole('combobox', { name: 'Add ingredient', exact: true })
    .selectOption(id);
  await page.getByLabel('Quantity', { exact: true }).fill('1');
  await page
    .getByRole('combobox', { name: 'Unit', exact: true })
    .selectOption('kg');
  await page.getByLabel('Line cost (PHP)', { exact: true }).fill('200');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^PO-/ })).toBeVisible();
  await page.getByLabel('Initial payment (PHP)', { exact: true }).fill('50');
  await page
    .getByRole('button', { name: 'Confirm purchase posting', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Supplier payment / refund',
      exact: true,
    }),
  ).toBeVisible();
  const amount = page.getByLabel('Amount (PHP)', { exact: true });
  const reason = page.getByLabel('Payment reason', { exact: true });
  await amount.fill('150');
  await reason.fill('Actual remaining balance paid');
  await page.route(
    '**/rest/v1/rpc/record_supplier_payment',
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page
    .getByRole('button', { name: 'Record supplier payment', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Retry same request', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(amount).toBeDisabled();
  await page
    .getByRole('button', { name: 'Retry same request', exact: true })
    .click();
  await expect(
    page.getByText('Actual remaining balance paid', { exact: false }),
  ).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Returned item', exact: true })
    .selectOption(id);
  await page
    .getByLabel('Returned quantity (base units)', { exact: true })
    .fill('500');
  await page
    .getByLabel('Return reason', { exact: true })
    .fill('Unused unopened stock returned');
  await page
    .getByRole('button', { name: 'Confirm supplier return', exact: true })
    .click();
  await expect(
    page.getByText('Unused unopened stock returned', { exact: false }),
  ).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Money movement', exact: true })
    .selectOption('refund');
  await amount.fill('100');
  await reason.fill('Supplier refund actually received');
  await page
    .getByRole('button', { name: 'Record supplier payment', exact: true })
    .click();
  await expect(
    page.getByText('Supplier refund actually received', { exact: false }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText('Supplier refund actually received', { exact: false }),
  ).toBeVisible();
  await page.screenshot({
    path: 'logs/m1-purchase-desktop.png',
    fullPage: true,
  });
  await page
    .getByRole('link', { name: 'Back to purchases', exact: true })
    .click();
  await page.getByRole('button', { name: 'New purchase', exact: true }).click();
  await page.getByLabel('Find supplier', { exact: true }).fill(supplierName);
  await expect(
    page.getByRole('option', { name: supplierName, exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole('combobox', { name: 'Supplier', exact: true })
    .selectOption({ label: supplierName });
  await page.getByLabel('Find ingredient', { exact: true }).fill(itemName);
  await expect(
    page.getByRole('option', { name: itemName, exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole('combobox', { name: 'Add ingredient', exact: true })
    .selectOption(id);
  await page.getByLabel('Quantity', { exact: true }).fill('100');
  await page.getByLabel('Line cost (PHP)', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await page
    .getByRole('button', { name: 'Confirm purchase posting', exact: true })
    .click();
  await page
    .getByLabel('Reversal reason', { exact: true })
    .fill('Erroneous unpaid receipt');
  await page
    .getByRole('button', { name: 'Reverse unpaid receipt', exact: true })
    .click();
  await expect(page.locator('main header p')).toContainText('reversed');
});
