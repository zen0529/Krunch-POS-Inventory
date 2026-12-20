import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright's ESM loader on Node 22.17 cannot load auth-js's circular WebAuthn modules.
const { createClient } = createRequire(import.meta.url)(
  '@supabase/supabase-js',
) as typeof import('@supabase/supabase-js');

const fixture = JSON.parse(readFileSync('.local-test.json', 'utf8')) as {
  url: string;
  key: string;
  storeId: string;
  password: string;
  users: Record<
    'owner' | 'cashier' | 'outsider',
    { id: string; email: string }
  >;
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local E2E target.');
async function login(page: Page, role: keyof typeof fixture.users) {
  await page.goto('/sign-in');
  await page
    .getByLabel('Email address', { exact: true })
    .fill(fixture.users[role].email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByRole('heading', {
      name:
        role === 'outsider'
          ? 'Store access unavailable'
          : 'Krunch M0 Test workspace',
    }),
  ).toBeVisible();
}

test('owner login, restoration, team access and logout; cashier cannot reach owner page', async ({
  page,
}) => {
  await page.goto('/settings/team');
  await expect(page).toHaveURL(/sign-in/);
  await login(page, 'owner');
  await expect(
    page.getByRole('heading', { name: 'Krunch M0 Test workspace' }),
  ).toBeVisible();
  await page.screenshot({
    path: 'logs/m0-workspace-desktop.png',
    fullPage: true,
  });
  await page.reload();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Settings', exact: true })
    .click();
  await page.getByRole('link', { name: 'Team access', exact: true }).click();
  await expect(
    page.getByText('M0 Test Cashier', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/sign-in/);
  await login(page, 'cashier');
  await expect(page.getByText('Signed in as cashier')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Team access', exact: true }),
  ).toHaveCount(0);
  await page.goto('/settings/team');
  await expect(
    page.getByRole('heading', { name: 'Owner access required' }),
  ).toBeVisible();
  await expect(page.getByText('M0 Test Owner', { exact: true })).toHaveCount(0);
});

test('outsider has no store access and can sign out', async ({ page }) => {
  await login(page, 'outsider');
  await expect(
    page.getByRole('heading', { name: 'Store access unavailable' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/sign-in/);
});

test('owner access change persists, is audited and rejects a cashier with an existing session', async ({
  page,
  browser,
}) => {
  const cashierContext = await browser.newContext();
  const cashierPage = await cashierContext.newPage();
  await login(cashierPage, 'cashier');
  await expect(cashierPage.getByText('Signed in as cashier')).toBeVisible();
  await login(page, 'owner');
  await page.goto('/settings/team');
  await page
    .getByRole('button', { name: 'Deactivate M0 Test Cashier' })
    .click();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('M0 E2E deactivation check');
  await page.getByRole('button', { name: 'Save cashier access' }).click();
  await expect(
    page.getByRole('button', { name: 'Reactivate M0 Test Cashier' }),
  ).toBeVisible();
  await expect(
    cashierPage.getByRole('heading', { name: 'Store access unavailable' }),
  ).toBeVisible({ timeout: 15_000 });
  await page
    .getByRole('button', { name: 'Reactivate M0 Test Cashier' })
    .click();
  await page
    .getByLabel('Reason', { exact: true })
    .fill('M0 E2E restore fixture');
  await page.getByRole('button', { name: 'Save cashier access' }).click();
  await expect(
    page.getByRole('button', { name: 'Deactivate M0 Test Cashier' }),
  ).toBeVisible();
  await cashierContext.close();
});

test('direct API rejects cashier writes and audit reads while owner audit records real changes', async () => {
  const cashier = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false },
  });
  const owner = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false },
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
      await owner.auth.signInWithPassword({
        email: fixture.users.owner.email,
        password: fixture.password,
      })
    ).error,
  ).toBeNull();
  expect((await cashier.from('audit_logs').select('*')).data).toEqual([]);
  expect(
    (
      await cashier
        .from('store_memberships')
        .update({ role: 'owner' })
        .eq('user_id', fixture.users.cashier.id)
    ).error,
  ).not.toBeNull();
  expect(
    (
      await owner
        .from('audit_logs')
        .select('action')
        .eq('action', 'configure_cashier')
    ).data?.length,
  ).toBeGreaterThan(0);
  await Promise.all([owner.auth.signOut(), cashier.auth.signOut()]);
});

test('public signup cannot create an owner or an Auth account', async () => {
  const anon = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false },
  });
  const result = await anon.auth.signUp({
    email: 'public-signup-m0@example.invalid',
    password: fixture.password,
    options: { data: { role: 'owner' } },
  });
  expect(result.error?.code).toBe('signup_disabled');
});

test('mobile sign-in has usable controls and no horizontal overflow', async ({
  page,
}) => {
  await page.goto('/sign-in');
  await expect(
    page.getByRole('heading', { name: 'Sign in to Krunch' }),
  ).toBeVisible();
  await page.screenshot({
    path: 'logs/m0-sign-in-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/sign-in');
  await expect(
    page.getByRole('button', { name: 'Sign in', exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute(
    'type',
    'text',
  );
  await page.screenshot({ path: 'logs/m0-sign-in-mobile.png', fullPage: true });
});

test('reset request reaches local email and reset callback updates the password', async ({
  page,
  request,
}) => {
  await page.goto('/auth/forgot-password');
  await page
    .getByLabel('Email address', { exact: true })
    .fill(fixture.users.owner.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(
    page.getByText('Check your email for a reset link.'),
  ).toBeVisible();
  let messageId = '';
  await expect
    .poll(async () => {
      const response = await request.get(
        'http://127.0.0.1:55324/api/v1/messages',
      );
      const body = await response.json();
      const message = body.messages?.find(
        (item: { To?: { Address: string }[]; Subject?: string }) =>
          item.To?.some((to) => to.Address === fixture.users.owner.email) &&
          item.Subject?.toLowerCase().includes('reset'),
      );
      messageId = message?.ID ?? '';
      return messageId;
    })
    .not.toBe('');
  const message = await (
    await request.get(`http://127.0.0.1:55324/api/v1/message/${messageId}`)
  ).json();
  const link = (message.HTML as string)
    .match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/)?.[1]
    ?.replaceAll('&amp;', '&');
  expect(link).toBeTruthy();
  await page.goto(link!);
  await expect(
    page.getByRole('heading', { name: 'Choose a new password' }),
  ).toBeVisible();
  await page
    .getByLabel('New password', { exact: true })
    .fill(`${fixture.password}-changed`);
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Password updated.' }).first(),
  ).toBeVisible();
  const recovered = createClient(fixture.url, fixture.key, {
    auth: { persistSession: false },
  });
  expect(
    (
      await recovered.auth.signInWithPassword({
        email: fixture.users.owner.email,
        password: `${fixture.password}-changed`,
      })
    ).error,
  ).toBeNull();
  const restored = await recovered.auth.updateUser({
    password: fixture.password,
  });
  expect(restored.error).toBeNull();
  await recovered.auth.signOut();
});
