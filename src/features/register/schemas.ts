import { z } from 'zod';
import { moneyText } from '@/lib/validation';
export const openingSchema = z.object({ opening: moneyText });
export const closingSchema = z.object({
  counted: moneyText,
  note: z.string().max(1000),
});
export const movementSchema = z.object({
  kind: z.enum(['pay_in', 'pay_out']),
  amount: moneyText.refine(
    (value) => Number(value) > 0,
    'Enter a positive amount.',
  ),
  reason: z.string().trim().min(1).max(1000),
});

const commandSchema = z.object({ storeId: z.uuid(), key: z.uuid() });
export const openingRequestSchema = commandSchema.extend(openingSchema.shape);
export const closingRequestSchema = commandSchema.extend({
  shiftId: z.uuid(),
  ...closingSchema.shape,
});
export const movementRequestSchema = commandSchema.extend({
  shiftId: z.uuid(),
  ...movementSchema.shape,
});
