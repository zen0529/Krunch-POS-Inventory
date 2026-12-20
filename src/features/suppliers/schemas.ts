import { z } from 'zod';

export const supplierSchema = z.object({
  name: z.string().trim().min(1).max(120),
  contact: z.string().max(120),
  phone: z.string().max(40),
  email: z.union([z.literal(''), z.email().max(254)]),
  address: z.string().max(500),
  notes: z.string().max(1000),
  active: z.boolean(),
});
export type SupplierInput = z.infer<typeof supplierSchema>;
export const supplierRecordSchema = supplierSchema.extend({
  id: z.uuid(),
  store_id: z.uuid(),
  updated_at: z.string(),
  outstanding_minor: z.number().int().safe(),
  supplier_credit_minor: z.number().int().safe(),
});
