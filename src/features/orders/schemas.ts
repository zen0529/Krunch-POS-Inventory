import { z } from 'zod';
import { moneyText, quantityText } from '@/lib/validation';
export const refundSchema = z.object({
  amount: moneyText,
  reason: z.string().trim().min(1).max(1000),
  shiftId: z.string(),
  confirmed: z.boolean().refine(Boolean, 'Confirm the actual refund first.'),
});
export const stockReturnSchema = z.object({
  source: z.string().min(1, 'Choose an original consumption.'),
  quantity: quantityText,
  reason: z.string().trim().min(1).max(1000),
  safeUnopened: z
    .boolean()
    .refine(Boolean, 'Confirm an actual safe unused unopened return.'),
});
export const refundRequestSchema = refundSchema.extend({
  key: z.uuid(),
  storeId: z.uuid(),
  orderId: z.uuid(),
  shiftId: z.uuid().nullable(),
});
export const returnRequestSchema = stockReturnSchema
  .omit({ source: true })
  .extend({
    key: z.uuid(),
    storeId: z.uuid(),
    orderItemId: z.uuid(),
    itemId: z.uuid(),
  });
