import { describe, expect, it } from 'vitest';
import { itemSchema, stockSchema } from './schemas';

const item = {
  name: 'Chicken',
  sku: 'CHICKEN',
  type: 'raw',
  baseUnit: 'g',
  reorderPoint: '500',
  active: true,
  conversions: [{ label: 'kg', factor: '1000' }],
};
describe('inventory trust boundaries', () => {
  it('accepts measured units and rejects non-finite or over-precision quantities', () => {
    expect(itemSchema.safeParse(item).success).toBe(true);
    for (const value of ['NaN', 'Infinity', '-1', '0.0000001', '1e3', '']) {
      expect(
        itemSchema.safeParse({ ...item, reorderPoint: value }).success,
      ).toBe(false);
    }
  });
  it('rejects ambiguous, incompatible and duplicate conversion labels', () => {
    for (const conversions of [
      [{ label: 'L', factor: '1000' }],
      [{ label: 'g', factor: '1' }],
      [{ label: 'pack', factor: '0' }],
      [
        { label: 'pack', factor: '20' },
        { label: 'PACK', factor: '10' },
      ],
    ]) {
      expect(itemSchema.safeParse({ ...item, conversions }).success).toBe(
        false,
      );
    }
    expect(
      itemSchema.safeParse({
        ...item,
        baseUnit: 'pcs',
        reorderPoint: '0.5',
        conversions: [],
      }).success,
    ).toBe(false);
  });
  it('requires explicit inbound value, zero-value acknowledgement and reasons', () => {
    const stock = {
      kind: 'opening',
      quantity: '1000',
      value: '200.00',
      reason: 'Measured opening stock',
      zeroAcknowledged: false,
    };
    expect(stockSchema.safeParse(stock).success).toBe(true);
    expect(stockSchema.safeParse({ ...stock, value: '0' }).success).toBe(false);
    expect(
      stockSchema.safeParse({ ...stock, value: '0', zeroAcknowledged: true })
        .success,
    ).toBe(true);
    expect(stockSchema.safeParse({ ...stock, value: '200.001' }).success).toBe(
      false,
    );
    expect(stockSchema.safeParse({ ...stock, quantity: '0' }).success).toBe(
      false,
    );
    expect(stockSchema.safeParse({ ...stock, reason: '' }).success).toBe(false);
    expect(
      stockSchema.safeParse({ ...stock, kind: 'wastage', value: '' }).success,
    ).toBe(true);
  });
});
