import { describe, expect, it } from 'vitest';
import {
  moneyMinor,
  pendingCheckoutSchema,
  pendingKey,
  savePending,
  canReleasePending,
} from './checkout';
import { CommandError } from '@/lib/command';

describe('checkout recovery and money preview', () => {
  it('preserves an earlier ambiguous sale when replay loses authorization or conflicts', () => {
    expect(
      canReleasePending(new CommandError('Access revoked', false, '42501')),
    ).toBe(false);
    expect(
      canReleasePending(
        new CommandError('Conflict', false, 'IDEMPOTENCY_CONFLICT'),
      ),
    ).toBe(false);
    expect(
      canReleasePending(new CommandError('Review quote', false, 'STALE_QUOTE')),
    ).toBe(true);
    expect(
      canReleasePending(new CommandError('Interrupted', true, 'STALE_QUOTE')),
    ).toBe(false);
  });
  it('parses decimal money exactly and rejects unsafe or malformed input', () => {
    expect(moneyMinor('0.29')).toBe(29);
    expect(moneyMinor('12.3')).toBe(1230);
    expect(moneyMinor('999999999999.99')).toBe(99999999999999);
    expect(() => moneyMinor('1.001')).toThrow();
    expect(() => moneyMinor('-1')).toThrow();
  });
  it('separates recovery by store and operator and rejects incomplete records', () => {
    expect(pendingKey('store', 'a')).not.toBe(pendingKey('store', 'b'));
    expect(
      pendingCheckoutSchema.safeParse({ key: crypto.randomUUID() }).success,
    ).toBe(false);
  });
  it('does not allow checkout to proceed when durable request storage fails', () => {
    expect(() =>
      savePending(
        {
          setItem() {
            throw new Error('Full');
          },
        },
        'key',
        {} as never,
      ),
    ).toThrow('Full');
  });
});
