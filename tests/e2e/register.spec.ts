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
  throw new Error('Refusing non-local register test.');

test('cashier drawer reconciles actual owner-approved cash movements and immutable closing count', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  page.on('dialog', (dialog) => dialog.accept());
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
  expect(
    (
      await cashier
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
          p_note: 'Close prior disposable test drawer',
        })
      ).error,
    ).toBeNull();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(fixture.users.cashier.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Register', exact: true })
    .click();
  await page
    .getByLabel('Counted starting cash (PHP)', { exact: true })
    .fill('500');
  await page.getByRole('button', { name: 'Open shift', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Close your shift', exact: true }),
  ).toBeVisible();
  const current = await cashier
    .from('register_summary')
    .select('id,document_no')
    .eq('store_id', fixture.storeId)
    .eq('status', 'open')
    .single();
  expect(current.error).toBeNull();
  await expect(
    page.getByRole('heading', {
      name: 'Owner-authorized cash movement',
      exact: true,
    }),
  ).toHaveCount(0);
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
    await ownerPage
      .getByRole('navigation')
      .getByRole('link', { name: 'Register', exact: true })
      .click();
    await ownerPage
      .getByRole('button', {
        name: `View shift ${current.data!.document_no}`,
        exact: true,
      })
      .click();
    await ownerPage
      .getByLabel('Cash amount (PHP)', { exact: true })
      .fill('100');
    await ownerPage
      .getByLabel('Movement reason', { exact: true })
      .fill('Actual test pay-in');
    await ownerPage.route(
      '**/rest/v1/rpc/post_register_movement',
      async (route) => {
        await route.fetch();
        await route.abort('failed');
      },
      { times: 1 },
    );
    await ownerPage
      .getByRole('button', { name: 'Record cash movement', exact: true })
      .click();
    await expect(
      ownerPage.getByRole('button', {
        name: 'Retry same request',
        exact: true,
      }),
    ).toBeVisible();
    await ownerPage.reload();
    await ownerPage
      .getByRole('button', { name: 'Retry same request', exact: true })
      .click();
    await expect(
      ownerPage.getByText('Actual test pay-in', { exact: true }),
    ).toBeVisible();
    await ownerPage
      .getByLabel('Movement type', { exact: true })
      .selectOption('pay_out');
    await ownerPage.getByLabel('Cash amount (PHP)', { exact: true }).fill('50');
    await ownerPage
      .getByLabel('Movement reason', { exact: true })
      .fill('Actual test payout');
    await ownerPage
      .getByRole('button', { name: 'Record cash movement', exact: true })
      .click();
    await expect(
      ownerPage.getByText('Actual test payout', { exact: true }),
    ).toBeVisible();
  } finally {
    await ownerContext.close();
  }
  await page.reload();
  await expect(
    page.getByText('₱550.00', { exact: true }).first(),
  ).toBeVisible();
  await page
    .getByLabel('Counted closing cash (PHP)', { exact: true })
    .fill('545');
  await page.getByRole('button', { name: 'Close shift', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'note' }),
  ).toBeVisible();
  await page
    .getByLabel('Discrepancy note', { exact: true })
    .fill('Five pesos short after recount');
  await page.getByRole('button', { name: 'Close shift', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Immutable closing count', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Difference: -₱5.00', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Close shift', exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await page
    .getByRole('button', {
      name: `View shift ${current.data!.document_no}`,
      exact: true,
    })
    .click();
  await expect(
    page.getByText('Five pesos short after recount', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: 'logs/register-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await cashier.auth.signOut();
});
