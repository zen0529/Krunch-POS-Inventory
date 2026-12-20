import { expect, it } from 'vitest';
import { recipeSchema } from './schemas';
const itemId = '64000000-0000-4000-8000-000000000001';
const input = {
  kind: 'sale',
  targetId: '65000000-0000-4000-8000-000000000001',
  name: 'Measured meal',
  yield: '1',
  lines: [{ itemId, quantity: '60', unit: 'g' }],
};
it('requires whole standard servings and unambiguous measured inputs', () => {
  expect(recipeSchema.safeParse(input).success).toBe(true);
  expect(recipeSchema.safeParse({ ...input, yield: '1.5' }).success).toBe(
    false,
  );
  expect(
    recipeSchema.safeParse({
      ...input,
      lines: [...input.lines, ...input.lines],
    }).success,
  ).toBe(false);
  expect(
    recipeSchema.safeParse({
      ...input,
      lines: [{ itemId, quantity: '0', unit: 'g' }],
    }).success,
  ).toBe(false);
  expect(
    recipeSchema.safeParse({ ...input, kind: 'production', yield: '1.5' })
      .success,
  ).toBe(true);
});
