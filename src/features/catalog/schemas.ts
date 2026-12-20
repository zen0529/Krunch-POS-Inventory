import { z } from 'zod';
import { moneyText } from '@/lib/validation';

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(9999),
});
export const productSchema = z.object({
  categoryId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000),
  imagePath: z.string(),
  active: z.boolean(),
});
export const variantSchema = z.object({
  productId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().min(1).max(60),
  flavor: z.string().max(120),
  portionSize: z.string().max(120),
  price: moneyText,
  active: z.boolean(),
});
export type CategoryInput = z.infer<typeof categorySchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type VariantInput = z.infer<typeof variantSchema>;
