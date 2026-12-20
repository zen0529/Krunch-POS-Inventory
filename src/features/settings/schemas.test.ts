import { expect, it } from 'vitest';
import { businessSchema, receiptProfileSchema } from './schemas';
const profile = {
  name: 'Krunch',
  email: 'store@example.invalid',
  phone: '',
  address: 'Actual address',
  receiptHeader: 'Fresh',
  receiptFooter: 'Thank you',
  logoPath: '',
  defaultPaymentMethod: 'Cash',
};
it('validates business profile boundaries and limits operational methods', () => {
  expect(businessSchema.safeParse(profile).success).toBe(true);
  for (const patch of [
    { name: ' ' },
    { email: 'bad' },
    { phone: 'x'.repeat(41) },
    { receiptFooter: 'x'.repeat(501) },
    { defaultPaymentMethod: 'Card' },
  ])
    expect(businessSchema.safeParse({ ...profile, ...patch }).success).toBe(
      false,
    );
});
it('recognizes legacy receipts without inventing old business details', () => {
  expect(receiptProfileSchema.safeParse({}).success).toBe(false);
  expect(
    receiptProfileSchema.safeParse({
      name: 'Old store',
      email: '',
      phone: '',
      address: 'Old address',
      header: 'Old header',
      footer: 'Old footer',
      logoPath: '',
    }).success,
  ).toBe(true);
});
