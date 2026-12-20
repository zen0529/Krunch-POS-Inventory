import { expect, it } from 'vitest';
import { manilaDateRange } from './business-date';

it('uses inclusive Manila midnight and exclusive next-day boundary across months/leap days', () => {
  expect(manilaDateRange('2024-02-29', '2024-02-29')).toEqual({
    from: '2024-02-29T00:00:00+08:00',
    to: '2024-02-29T16:00:00.000Z',
  });
  expect(manilaDateRange('', '2026-12-31')).toEqual({
    from: undefined,
    to: '2026-12-31T16:00:00.000Z',
  });
  expect(() => manilaDateRange('2026-02-30', '')).toThrow();
  expect(() => manilaDateRange('2026-12-31', '2026-12-01')).toThrow(
    'End date must not precede start date.',
  );
});
