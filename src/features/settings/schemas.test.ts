import { expect, it } from 'vitest';
import { businessSchema, receiptProfileSchema, staffSchema } from './schemas';
it('limits staff configuration to cashier/kitchen and requires an audit reason', () => {
  const staff = {
    userId: 'a1000000-0000-4000-8000-000000000001',
    displayName: 'Kitchen',
    active: true,
    reason: 'New kitchen account',
    role: 'kitchen',
  };
  expect(staffSchema.safeParse(staff).success).toBe(true);
  expect(staffSchema.safeParse({ ...staff, role: 'owner' }).success).toBe(
    false,
  );
  expect(staffSchema.safeParse({ ...staff, reason: ' ' }).success).toBe(false);
});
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
