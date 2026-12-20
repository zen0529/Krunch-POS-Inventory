import { z } from 'zod';
import { moneyText } from '@/lib/validation';
import { CommandError } from '@/lib/command';

export function canReleasePending(error: unknown) {
  // Only failures after the replay lookup establish that the original checkout did not commit.
  return (
    error instanceof CommandError &&
    !error.uncertain &&
    [
      'STALE_QUOTE',
      'INSUFFICIENT_STOCK',
      'SHIFT_CLOSED',
      'INVALID_CHECKOUT',
    ].includes(error.code)
  );
}

export function moneyMinor(value: string) {
  const [whole, fraction = ''] = moneyText.parse(value).split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
export const paymentSchema = z
  .object({
    orderType: z.enum(['pickup', 'delivery', 'dine-in']),
    notes: z.string().max(1000),
    discount: moneyText,
    method: z.enum(['Cash', 'GCash']),
    tendered: moneyText,
    reference: z.string().max(120),
    received: z.boolean(),
  })
  .refine((input) => input.method !== 'GCash' || input.received, {
    path: ['received'],
    message: 'Confirm actual receipt in your GCash account first.',
  });
export const cartLineSchema = z.object({
  variantId: z.uuid(),
  recipeId: z.uuid(),
  quantity: z.number().int().min(1).max(9999),
  priceMinor: z.number().int().min(0).max(99999999999999),
  name: z.string().max(500),
});
export type CartLine = z.infer<typeof cartLineSchema>;
export const checkoutInputSchema = z.object({
  shiftId: z.uuid(),
  orderType: z.enum(['pickup', 'delivery', 'dine-in']),
  notes: z.string().max(1000),
  discount: moneyText,
  payment: z.object({
    method: z.enum(['Cash', 'GCash']),
    tendered: moneyText,
    reference: z.string().max(120),
    received: z.boolean(),
  }),
  lines: z
    .array(cartLineSchema.omit({ name: true }))
    .min(1)
    .max(100),
});
export const pendingCheckoutSchema = z.object({
  key: z.uuid(),
  storeId: z.uuid(),
  userId: z.uuid(),
  input: checkoutInputSchema,
  cart: z.array(cartLineSchema).min(1).max(100),
});
export type PendingCheckout = z.infer<typeof pendingCheckoutSchema>;
export const pendingKey = (storeId: string, userId: string) =>
  `krunch.pending-checkout.${storeId}.${userId}`;
export function savePending(
  storage: Pick<Storage, 'setItem'>,
  key: string,
  pending: PendingCheckout,
) {
  storage.setItem(key, JSON.stringify(pending));
}
