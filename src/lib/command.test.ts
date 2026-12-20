import { expect, it } from 'vitest';
import { commandResult, CommandError } from './command';

it('distinguishes confirmed rejection from ambiguous outcomes for safe financial retries', async () => {
  await expect(
    commandResult(Promise.resolve({ data: { id: 'posted' }, error: null })),
  ).resolves.toEqual({ id: 'posted' });
  await expect(
    commandResult(
      Promise.resolve({
        data: null,
        error: { code: 'P0001', message: 'INSUFFICIENT_STOCK' },
      }),
    ),
  ).rejects.toMatchObject({
    uncertain: false,
    code: 'INSUFFICIENT_STOCK',
    message:
      'There is not enough stock. Refresh the item and review the quantity.',
  });
  await expect(
    commandResult(
      Promise.resolve({
        data: null,
        error: { code: '', message: 'Failed to fetch' },
      }),
    ),
  ).rejects.toMatchObject({ uncertain: true });
  await expect(
    commandResult(Promise.reject(new TypeError('Network interrupted'))),
  ).rejects.toBeInstanceOf(CommandError);
  await expect(
    commandResult(Promise.resolve({ data: null, error: null })),
  ).rejects.toMatchObject({ uncertain: true });
});
