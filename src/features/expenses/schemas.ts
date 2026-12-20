import { z } from 'zod';
import { moneyText } from '@/lib/validation';
export const expenseCategorySchema = z.object({
  name: z.string().trim().min(1).max(120),
  classification: z.enum(['operating', 'capital']),
  active: z.boolean(),
});
export const expenseSchema = z.object({
  categoryId: z.uuid('Choose a category.'),
  classification: z.enum(['operating', 'capital']),
  description: z.string().trim().min(1).max(500),
  amount: moneyText,
  method: z.enum(['Cash', 'GCash', 'Other']),
  paidAt: z
    .string()
    .regex(
      /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})?$/,
      'Choose the actual date and time.',
    ),
  notes: z.string().max(1000),
  receiptPath: z.string().max(300),
  shiftId: z.string(),
  confirmed: z.boolean().refine(Boolean, 'Confirm the actual expense payment.'),
});
export const expenseRequestSchema = z.object({
  storeId: z.uuid(),
  key: z.uuid(),
  id: z.uuid(),
  input: expenseSchema.extend({
    paidAt: z.union([z.literal('now'), z.iso.datetime({ offset: true })]),
    shiftId: z.uuid().nullable(),
  }),
});
export const expenseReversalSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
  confirmed: z
    .boolean()
    .refine(Boolean, 'Confirm the actual correction and any returned cash.'),
  shiftId: z.string(),
});
export const reversalRequestSchema = expenseReversalSchema.extend({
  storeId: z.uuid(),
  key: z.uuid(),
  expenseId: z.uuid(),
  shiftId: z.uuid().nullable(),
});
