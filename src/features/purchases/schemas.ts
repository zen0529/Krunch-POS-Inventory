import { z } from 'zod';
import { moneyText, quantityText } from '@/lib/validation';

export const purchaseSchema = z
  .object({
    supplierId: z.uuid(),
    reference: z.string().trim().max(120),
    receiptDate: z.iso.date(),
    notes: z.string().max(1000),
    lines: z
      .array(
        z.object({
          itemId: z.uuid(),
          quantity: quantityText.refine(
            (value) => Number(value) > 0,
            'Quantity must be positive.',
          ),
          unit: z.string().min(1).max(40),
          cost: moneyText,
          zeroAcknowledged: z.boolean(),
        }),
      )
      .min(1, 'Add an item.')
      .max(100),
  })
  .superRefine((purchase, ctx) => {
    const items = new Set<string>();
    purchase.lines.forEach((line, index) => {
      if (items.has(line.itemId))
        ctx.addIssue({
          code: 'custom',
          path: ['lines', index, 'itemId'],
          message: 'Combine duplicate items into one line.',
        });
      items.add(line.itemId);
      if (Number(line.cost) === 0 && !line.zeroAcknowledged)
        ctx.addIssue({
          code: 'custom',
          path: ['lines', index, 'cost'],
          message: 'Acknowledge zero valuation.',
        });
    });
  });
export const paymentSchema = z.object({
  amount: moneyText.refine(
    (value) => Number(value) > 0,
    'Amount must be positive.',
  ),
  kind: z.enum(['payment', 'refund']),
  method: z.enum(['Cash', 'GCash', 'Other']),
  reference: z.string().max(120),
  reason: z.string().trim().min(1, 'A reason is required.').max(1000),
});
export const postingSchema = z.object({
  amount: moneyText,
  method: z.enum(['Cash', 'GCash', 'Other']),
});
export const returnSchema = z.object({
  itemId: z.uuid(),
  quantity: quantityText.refine(
    (value) => Number(value) > 0,
    'Quantity must be positive.',
  ),
  reason: z.string().trim().min(1).max(1000),
});
export type PurchaseInput = z.infer<typeof purchaseSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;

const commandSchema = z.object({
  storeId: z.uuid(),
  key: z.uuid(),
  purchaseId: z.uuid(),
});
export const postPurchaseRequestSchema = commandSchema.extend({
  version: z.number().int().positive(),
  ...postingSchema.shape,
});
export const paymentRequestSchema = commandSchema.extend({
  payment: paymentSchema,
});
export const returnRequestSchema = commandSchema.extend(returnSchema.shape);
export const reverseRequestSchema = commandSchema.extend({
  reason: z.string().trim().min(1).max(1000),
});
