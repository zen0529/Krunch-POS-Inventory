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
  throw new Error('Refusing non-local expense test.');
test('private expense receipt, outside/drawer cash and reversal recover across reload', async ({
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
  const prior = await owner
    .from('register_summary')
    .select('*')
    .eq('store_id', fixture.storeId)
    .eq('cashier_id', fixture.users.owner.id)
    .eq('status', 'open')
    .maybeSingle();
  expect(prior.error).toBeNull();
  if (prior.data)
    expect(
      (
        await owner.rpc('close_shift', {
          p_store_id: fixture.storeId,
          p_key: crypto.randomUUID(),
          p_shift_id: prior.data.id,
          p_counted: (prior.data.current_expected_minor / 100).toFixed(2),
          p_note: 'Close prior disposable drawer',
        })
      ).error,
    ).toBeNull();
  const opened = await owner.rpc('open_shift', {
    p_store_id: fixture.storeId,
    p_key: crypto.randomUUID(),
    p_opening: '500',
  });
  expect(opened.error).toBeNull();
  const shiftId = (opened.data as { id: string }).id;
  const description = `Actual allocated electricity ${crypto.randomUUID().slice(0, 8)}`;
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(fixture.users.owner.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Expenses', exact: true })
    .click();
  await page.getByRole('button', { name: 'Add expense', exact: true }).click();
  await page
    .getByLabel('Expense description', { exact: true })
    .fill(description);
  await page
    .getByLabel('Expense category', { exact: true })
    .selectOption({ label: 'Electricity' });
  await page.getByLabel('Paid amount (PHP)', { exact: true }).fill('20');
  await page
    .getByLabel('Receipt (JPEG, PNG, WebP or PDF, up to 5 MB)', { exact: true })
    .setInputFiles('docs/ui-references/06-expenses.png');
  await expect(
    page.getByText('Private receipt attached.', { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel('I confirm this actual business payment', { exact: true })
    .check();
  await page.route(
    '**/rest/v1/rpc/post_expense',
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Post expense', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Retry saved expense', exact: true }),
  ).toBeEnabled();
  await page.reload();
  await page.getByRole('button', { name: 'Add expense', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Post expense', exact: true }),
  ).toBeDisabled();
  await page
    .getByRole('button', { name: 'Retry saved expense', exact: true })
    .click();
  await expect(page).toHaveURL(/\/expenses\/[0-9a-f-]+$/);
  await expect(
    page.getByText('Paid outside the drawer', { exact: true }),
  ).toBeVisible();
  const recorded = await owner
    .from('expenses')
    .select('id,receipt_path')
    .eq('store_id', fixture.storeId)
    .eq('description', description)
    .single();
  expect(recorded.error).toBeNull();
  await page
    .getByRole('button', {
      name: 'Prepare private receipt download',
      exact: true,
    })
    .click();
  const downloadEvent = page.waitForEvent('download');
  await page
    .getByRole('link', {
      name: 'Download private receipt (link expires after one minute)',
      exact: true,
    })
    .click();
  expect((await downloadEvent).suggestedFilename()).toMatch(/\.png$/);
  const drawer = async () => {
    const result = await owner
      .from('register_summary')
      .select('current_expected_minor')
      .eq('store_id', fixture.storeId)
      .eq('id', shiftId)
      .single();
    expect(result.error).toBeNull();
    return result.data!.current_expected_minor;
  };
  expect(await drawer()).toBe(50000);
  const cashier = createClient(fixture.url, fixture.key, {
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
  const denied = await cashier.storage
    .from('expense-receipts')
    .createSignedUrl(recorded.data!.receipt_path, 60);
  expect(denied.error).toBeTruthy();
  expect(
    (
      await cashier
        .from('expenses')
        .select('id')
        .eq('store_id', fixture.storeId)
    ).data,
  ).toEqual([]);
  await page
    .getByRole('link', { name: 'Expense history', exact: true })
    .click();
  await page.getByRole('button', { name: 'Add expense', exact: true }).click();
  await page
    .getByLabel('Expense description', { exact: true })
    .fill(`Actual drawer transport ${description}`);
  await page
    .getByLabel('Expense category', { exact: true })
    .selectOption({ label: 'Transport' });
  await page.getByLabel('Paid amount (PHP)', { exact: true }).fill('30');
  await page
    .getByLabel('Actual cash source', { exact: true })
    .selectOption(shiftId);
  await page
    .getByLabel('I confirm this actual business payment', { exact: true })
    .check();
  await page.getByRole('button', { name: 'Post expense', exact: true }).click();
  await expect(page).toHaveURL(/\/expenses\/[0-9a-f-]+$/);
  expect(await drawer()).toBe(47000);
  await page
    .getByLabel('Expense reversal reason', { exact: true })
    .fill('Actual returned transport cash');
  await page
    .getByLabel('Actual drawer receiving restored cash', { exact: true })
    .selectOption(shiftId);
  await page
    .getByLabel('I confirm the actual correction and cash restoration', {
      exact: true,
    })
    .check();
  await page.route(
    '**/rest/v1/rpc/reverse_expense',
    async (route) => {
      await route.fetch();
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page
    .getByRole('button', { name: 'Confirm expense reversal', exact: true })
    .click();
  await expect(
    page.getByRole('button', {
      name: 'Retry saved expense reversal',
      exact: true,
    }),
  ).toBeEnabled();
  await page.reload();
  await page
    .getByRole('button', { name: 'Retry saved expense reversal', exact: true })
    .click();
  await expect(
    page.getByRole('button', {
      name: 'Retry saved expense reversal',
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Status: reversed', { exact: true }),
  ).toBeVisible();
  expect(await drawer()).toBe(50000);
  await page.screenshot({ path: 'logs/expense-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  expect(
    (
      await owner.rpc('close_shift', {
        p_store_id: fixture.storeId,
        p_key: crypto.randomUUID(),
        p_shift_id: shiftId,
        p_counted: '500',
        p_note: '',
      })
    ).error,
  ).toBeNull();
  await cashier.auth.signOut();
  await owner.auth.signOut();
});
