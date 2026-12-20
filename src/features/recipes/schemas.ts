import { z } from 'zod';
import { quantityText } from '@/lib/validation';

export const recipeSchema = z
  .object({
    kind: z.enum(['sale', 'production']),
    targetId: z.uuid(),
    name: z.string().trim().min(1).max(120),
    yield: quantityText.refine(
      (value) => Number(value) > 0,
      'Yield must be positive.',
    ),
    lines: z
      .array(
        z.object({
          itemId: z.uuid(),
          quantity: quantityText.refine(
            (value) => Number(value) > 0,
            'Quantity must be positive.',
          ),
          unit: z.string().min(1),
        }),
      )
      .min(1)
      .max(100),
  })
  .refine(
    (value) =>
      new Set(value.lines.map((line) => line.itemId)).size ===
      value.lines.length,
    { message: 'Include each ingredient only once.', path: ['lines'] },
  )
  .refine(
    (value) => value.kind !== 'sale' || Number.isInteger(Number(value.yield)),
    {
      message: 'Sale recipes require a whole number of standard servings.',
      path: ['yield'],
    },
  );
export type RecipeInput = z.infer<typeof recipeSchema>;
