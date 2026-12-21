import { z } from 'zod';
export const cashierSchema = z.object({
  userId: z.uuid('Enter the existing Auth user UUID.'),
  displayName: z.string().trim().min(1).max(120),
  active: z.boolean(),
  reason: z.string().trim().min(1, 'A reason is required.').max(1000),
});
export const staffSchema = cashierSchema.extend({
  role: z.enum(['cashier', 'kitchen']),
});
export const businessSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z
    .string()
    .max(254)
    .refine(
      (value) => value === '' || z.email().safeParse(value).success,
      'Enter a valid email address.',
    ),
  phone: z.string().trim().max(40),
  address: z.string().max(500),
  receiptHeader: z.string().max(500),
  receiptFooter: z.string().max(500),
  logoPath: z.string(),
  defaultPaymentMethod: z.enum(['Cash', 'GCash']),
});
export const receiptProfileSchema = z.object({
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  address: z.string(),
  header: z.string(),
  footer: z.string(),
  logoPath: z.string(),
});
