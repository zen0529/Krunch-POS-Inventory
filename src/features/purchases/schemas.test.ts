import { expect, it } from 'vitest';
import { purchaseSchema, paymentSchema } from './schemas';

it('validates purchase line precision, duplicate items and explicit zero valuation', () => {
  const line = {
    itemId: '44000000-0000-4000-8000-000000000001',
    quantity: '2',
    unit: 'kg',
    cost: '440.00',
    zeroAcknowledged: false,
  };
  const purchase = {
    supplierId: '43000000-0000-4000-8000-000000000001',
    reference: '',
    receiptDate: '2026-12-19',
    notes: '',
    lines: [line],
  };
  expect(purchaseSchema.safeParse(purchase).success).toBe(true);
  expect(
    purchaseSchema.safeParse({ ...purchase, lines: [line, line] }).success,
  ).toBe(false);
  expect(
    purchaseSchema.safeParse({
      ...purchase,
      lines: [{ ...line, quantity: '0' }],
    }).success,
  ).toBe(false);
  expect(
    purchaseSchema.safeParse({
      ...purchase,
      lines: [{ ...line, cost: '440.001' }],
    }).success,
  ).toBe(false);
  expect(
    purchaseSchema.safeParse({ ...purchase, lines: [{ ...line, cost: '0' }] })
      .success,
  ).toBe(false);
  expect(
    purchaseSchema.safeParse({ ...purchase, receiptDate: '2026-02-30' })
      .success,
  ).toBe(false);
});
it('requires payment reason and a positive amount without simulating transfer confirmation', () => {
  expect(
    paymentSchema.safeParse({
      amount: '10.50',
      method: 'GCash',
      kind: 'refund',
      reference: '',
      reason: 'Actual refund received',
    }).success,
  ).toBe(true);
  expect(
    paymentSchema.safeParse({
      amount: '0',
      method: 'Cash',
      kind: 'payment',
      reference: '',
      reason: '',
    }).success,
  ).toBe(false);
});
