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
  users: Record<'owner' | 'cashier', { email: string }>;
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local report test.');
test('module download failure offers a working reload without misreporting credentials', async ({
  page,
}) => {
  await page.route('**/src/app/App.tsx', (route) => route.abort('failed'));
  await page.goto('/sign-in');
  await expect(
    page.getByRole('heading', { name: 'Unable to load Krunch', exact: true }),
  ).toBeVisible();
  await page.unroute('**/src/app/App.tsx');
  await page
    .getByRole('button', { name: 'Reload application', exact: true })
    .click();
  await expect(page.getByLabel('Email address', { exact: true })).toBeVisible();
  await page
    .getByLabel('Email address', { exact: true })
    .fill(fixture.users.owner.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.route('**/src/features/reports/page/ReportsPage.tsx', (route) =>
    route.abort('failed'),
  );
  await page
    .getByRole('navigation', { name: 'Store navigation' })
    .getByRole('link', { name: 'Reports', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Unable to open this page',
      exact: true,
    }),
  ).toBeVisible();
  await page.unroute('**/src/features/reports/page/ReportsPage.tsx');
  await page.getByRole('button', { name: 'Reload page', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Reports', exact: true }),
  ).toBeVisible();
});
test('owner reports use real totals, filtered full CSV and owner-only dashboard', async ({
  page,
}) => {
  test.setTimeout(90_000);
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
  await page.goto('/sign-in');
  await page
    .getByLabel('Email address', { exact: true })
    .fill(fixture.users.owner.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.route(
    '**/rest/v1/rpc/report_data',
    (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Temporary report outage',
          code: 'TEST_UNAVAILABLE',
        }),
      }),
    { times: 1 },
  );
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Reports', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Reports', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Retry report', exact: true }).click();
  await expect(page.getByText(/matching rows$/)).toBeVisible();
  const from = await page.getByLabel('From', { exact: true }).inputValue();
  const through = await page
    .getByLabel('Through (inclusive)', { exact: true })
    .inputValue();
  const direct = await owner.rpc('report_data', {
    p_store_id: fixture.storeId,
    p_kind: 'sales',
    p_from: from,
    p_through: through,
    p_export: true,
  });
  expect(direct.error).toBeNull();
  const summary = (direct.data as { summary: { net_sales: string } }).summary;
  await expect(
    page.getByRole('heading', { name: 'Net sales', exact: true }).locator('..'),
  ).toContainText(
    new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(Number(summary.net_sales)),
  );
  for (const name of [
    'Sales',
    'Products',
    'Inventory',
    'Purchasing',
    'Expenses',
    'Profit and loss',
    'Cash flow',
  ]) {
    await page
      .getByRole('navigation', { name: 'Report type' })
      .getByRole('button', { name, exact: true })
      .click();
    await expect(page.getByText(/matching rows$/)).toBeVisible();
    const downloading = page.waitForEvent('download');
    await page
      .getByRole('button', {
        name: 'Export filtered report (CSV)',
        exact: true,
      })
      .click();
    const file = await downloading;
    const path = await file.path();
    const text = readFileSync(path!, 'utf8');
    expect(text).toContain('Asia/Manila');
    expect(text).toContain(from);
    expect(text).toContain(through);
    if (name === 'Sales') {
      expect(text).toContain('Customer payment method');
      expect(text).toContain('"GCash"');
    }
  }
  await page
    .getByRole('navigation', { name: 'Report type' })
    .getByRole('button', { name: 'Purchasing', exact: true })
    .click();
  await page
    .getByLabel('Purchasing view', { exact: true })
    .selectOption('ingredient');
  await expect(
    page.getByRole('columnheader', {
      name: 'Received value (PHP)',
      exact: true,
    }),
  ).toBeVisible();
  const ingredientDownload = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Export filtered report (CSV)', exact: true })
    .click();
  expect(
    readFileSync((await (await ingredientDownload).path())!, 'utf8'),
  ).toContain('Received value (PHP)');
  await page
    .getByRole('navigation', { name: 'Store navigation' })
    .getByRole('link', { name: 'Overview', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Recorded customer payments',
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Stock alerts (current)', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: 'logs/overview-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.screenshot({ path: 'logs/overview-mobile.png', fullPage: true });
  await page.goto('/reports');
  await expect(
    page.getByRole('heading', { name: 'Reports', exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByLabel('From', { exact: true }).fill('2000-01-01');
  await page
    .getByLabel('Through (inclusive)', { exact: true })
    .fill('2000-01-01');
  await expect(
    page.getByText('No activity matches these dates.', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Open navigation', exact: true })
    .click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page
    .getByLabel('Email address', { exact: true })
    .fill(fixture.users.cashier.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByText('Signed in as cashier', { exact: true }),
  ).toBeVisible();
  await page.goto('/reports');
  await expect(
    page.getByRole('heading', { name: 'Owner access required', exact: true }),
  ).toBeVisible();
  await page.goto('/overview');
  await expect(
    page.getByRole('heading', { name: 'Owner access required', exact: true }),
  ).toBeVisible();
  await owner.auth.signOut();
});
