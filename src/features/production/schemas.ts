import { z } from 'zod';
import { quantityText } from '@/lib/validation';
export const batchSchema = z
  .object({
    recipeId: z.uuid(),
    plannedQty: quantityText.refine(
      (value) => Number(value) > 0,
      'Planned yield must be positive.',
    ),
    actualYield: quantityText,
    status: z.enum(['posted', 'failed']),
    reason: z.string().trim().min(1).max(1000),
    inputs: z
      .array(
        z.object({
          itemId: z.uuid(),
          quantity: quantityText.refine(
            (value) => Number(value) > 0,
            'Actual input must be positive.',
          ),
        }),
      )
      .min(1)
      .max(100),
  })
  .refine(
    (value) =>
      value.status === 'failed'
        ? Number(value.actualYield) === 0
        : Number(value.actualYield) > 0,
    {
      message:
        'Normal batches require positive output; failed batches require zero output.',
      path: ['actualYield'],
    },
  );
export type BatchInput = z.infer<typeof batchSchema>;

export const batchRequestSchema = z.object({
  storeId: z.uuid(),
  key: z.uuid(),
  input: batchSchema,
});
