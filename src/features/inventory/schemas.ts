import { z } from 'zod';
import { quantityText as quantity, moneyText as money } from '@/lib/validation';
export const itemSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    sku: z.string().trim().min(1).max(60),
    type: z.enum(['raw', 'prepared', 'packaging']),
    baseUnit: z.enum(['g', 'mL', 'pcs']),
    reorderPoint: quantity,
    active: z.boolean(),
    conversions: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(40),
          factor: quantity.refine(
            (v) => Number(v) > 0,
            'Factor must be positive.',
          ),
        }),
      )
      .max(30),
  })
  .superRefine((item, ctx) => {
    if (item.baseUnit === 'pcs' && !Number.isInteger(Number(item.reorderPoint)))
      ctx.addIssue({
        code: 'custom',
        path: ['reorderPoint'],
        message: 'Pieces must be whole numbers.',
      });
    const labels = new Set<string>();
    item.conversions.forEach((conversion, index) => {
      const label = conversion.label.toLowerCase();
      const factor = Number(conversion.factor);
      if (
        labels.has(label) ||
        ['g', 'ml', 'pcs'].includes(label) ||
        (label === 'kg' && (item.baseUnit !== 'g' || factor !== 1000)) ||
        (label === 'l' && (item.baseUnit !== 'mL' || factor !== 1000)) ||
        (item.baseUnit === 'pcs' && !Number.isInteger(factor))
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['conversions', index, 'label'],
          message:
            'Use a unique compatible unit; kg/L must equal 1000 base units.',
        });
      }
      labels.add(label);
    });
  });
export const stockSchema = z
  .object({
    kind: z.enum(['opening', 'adjustment_in', 'adjustment_out', 'wastage']),
    quantity: quantity.refine(
      (v) => Number(v) > 0,
      'Quantity must be positive.',
    ),
    value: z.string(),
    zeroAcknowledged: z.boolean(),
    reason: z.string().trim().min(1, 'A reason is required.').max(1000),
  })
  .superRefine((stock, ctx) => {
    if (stock.kind === 'opening' || stock.kind === 'adjustment_in') {
      if (!money.safeParse(stock.value).success)
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Enter total PHP value with at most 2 decimals.',
        });
      else if (Number(stock.value) === 0 && !stock.zeroAcknowledged)
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Acknowledge the zero valuation.',
        });
    }
  });
export type ItemInput = z.infer<typeof itemSchema>;
export type StockInput = z.infer<typeof stockSchema>;
export const countSchema = z.object({
  quantity,
  value: money,
  zeroAcknowledged: z.boolean(),
});

const commandSchema = z.object({
  storeId: z.uuid(),
  key: z.uuid(),
  itemId: z.uuid(),
});
export const stockRequestSchema = commandSchema.extend({ stock: stockSchema });
export const countRequestSchema = commandSchema.extend({
  countId: z.uuid(),
  ...countSchema.shape,
});
