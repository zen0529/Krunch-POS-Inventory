import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fixture = JSON.parse(readFileSync('.local-test.json', 'utf8')) as {
  url: string;
  password: string;
  users: { owner: { email: string }; cashier: { email: string } };
};
if (fixture.url !== 'http://127.0.0.1:55321')
  throw new Error('Refusing non-local catalog E2E target.');

test('owner configures categories, products and exact priced variants with persistent archive', async ({
  page,
}) => {
  const suffix = Date.now().toString();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(fixture.users.owner.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Menu', exact: true })
    .click();
  await page.getByRole('button', { name: 'Categories', exact: true }).click();
  await page.getByRole('button', { name: 'Add category', exact: true }).click();
  await page
    .getByLabel('Category name', { exact: true })
    .fill(`Meals ${suffix}`);
  await page.getByLabel('Category display order', { exact: true }).fill('10');
  await page
    .getByRole('button', { name: 'Save category', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: `Meals ${suffix}`, exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Products', exact: true }).click();
  await page.getByRole('button', { name: 'Add product', exact: true }).click();
  await page
    .getByLabel('Product name', { exact: true })
    .fill(`Chicken ${suffix}`);
  await page
    .getByLabel('Category', { exact: true })
    .selectOption({ label: `Meals ${suffix}` });
  await page
    .getByLabel('Description', { exact: true })
    .fill('Measured portions');
  await page
    .getByLabel('Product photo (public)', { exact: true })
    .setInputFiles({
      name: 'product.png',
      mimeType: 'image/png',
      buffer: readFileSync('docs/ui-references/04-menu.png'),
    });
  await expect(
    page.getByRole('img', { name: 'Product preview' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Save product', exact: true }).click();
  await page
    .getByRole('button', { name: `Edit Chicken ${suffix}`, exact: true })
    .click();
  await page.getByRole('button', { name: 'Add variant', exact: true }).click();
  await page.getByLabel('Variant name', { exact: true }).fill('2 pieces');
  await page.getByLabel('SKU', { exact: true }).fill(`MEAL-${suffix}`);
  await page.getByLabel('Flavor', { exact: true }).fill('Soy garlic');
  await page
    .getByLabel('Portion size', { exact: true })
    .fill('Measured portion');
  await page.getByLabel('Price (PHP)', { exact: true }).fill('100.25');
  await page.getByRole('button', { name: 'Save variant', exact: true }).click();
  await expect(
    page.getByText('₱100.25', { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Close editor', exact: true }).click();
  await page.reload();
  await page
    .getByLabel('Search products', { exact: true })
    .fill(`Chicken ${suffix}`);
  await expect(
    page.getByRole('heading', { name: `Chicken ${suffix}`, exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: `Edit Chicken ${suffix}`, exact: true })
    .click();
  await page.getByLabel('Active product', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'Save product', exact: true }).click();
  await page
    .getByLabel('Product status', { exact: true })
    .selectOption('archived');
  await expect(
    page.getByRole('heading', { name: `Chicken ${suffix}`, exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});
