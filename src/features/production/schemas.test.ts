import { expect, it } from 'vitest';
import { batchSchema } from './schemas';
const input = {
  recipeId: '65000000-0000-4000-8000-000000000001',
  plannedQty: '600',
  actualYield: '580',
  status: 'posted',
  reason: 'Measured output',
  inputs: [{ itemId: '64000000-0000-4000-8000-000000000001', quantity: '500' }],
};
it('distinguishes usable output from full failure without accepting invalid quantities', () => {
  expect(batchSchema.safeParse(input).success).toBe(true);
  expect(batchSchema.safeParse({ ...input, actualYield: '0' }).success).toBe(
    false,
  );
  expect(
    batchSchema.safeParse({ ...input, status: 'failed', actualYield: '0' })
      .success,
  ).toBe(true);
  expect(batchSchema.safeParse({ ...input, status: 'failed' }).success).toBe(
    false,
  );
  expect(batchSchema.safeParse({ ...input, plannedQty: 'NaN' }).success).toBe(
    false,
  );
  expect(
    batchSchema.safeParse({
      ...input,
      inputs: [{ ...input.inputs[0], quantity: '1.0000001' }],
    }).success,
  ).toBe(false);
});
